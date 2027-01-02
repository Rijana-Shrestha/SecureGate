import "server-only";

import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/security/password";
import { BREACHED_MESSAGE, isBreached } from "@/lib/security/breach";
import { verifyCaptchaChallenge } from "@/lib/security/captcha";
import {
  createEmailOTP,
  activateEmailOTP,
  discardEmailOTP,
} from "@/lib/security/email-otp";
import { sendRegistrationEmail } from "@/lib/security/registration-mail";
import { createPendingRegistrationToken } from "@/lib/security/pending-registration-token";
import type { RegistrationInput } from "@/lib/security/validation";

type CaptchaSubmission = {
  token: string;
  selectedImageIds: string[];
};

const PENDING_REGISTRATION_DURATION_MS = 24 * 60 * 60 * 1000;

export class RegistrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RegistrationError";
  }
}

export async function registerUser(
  input: RegistrationInput,
  captcha: CaptchaSubmission,
) {
  // 1. Verify CAPTCHA before processing registration.
  const captchaVerified = await verifyCaptchaChallenge(
    captcha.token,
    captcha.selectedImageIds,
  );

  if (!captchaVerified) {
    throw new RegistrationError(
      "CAPTCHA verification failed. Please try again.",
    );
  }

  const now = new Date();

  // 2. Remove expired unfinished registrations.
  await prisma.pendingRegistration.deleteMany({
    where: {
      expiresAt: { lte: now },
    },
  });

  // 3. Usernames must be unique, so a taken one has to be reported. The message
  // never depends on whether the email address is registered.
  const sameName = { equals: input.username, mode: "insensitive" as const };
  const nameTaken =
    (await prisma.user.findFirst({ where: { username: sameName }, select: { id: true } })) ??
    (await prisma.pendingRegistration.findFirst({
      where: {
        username: sameName,
        NOT: { email: input.email, emailVerifiedAt: null },
      },
      select: { id: true },
    }));

  if (nameTaken) {
    throw new RegistrationError("That username is not available. Please choose another one.");
  }

  // Refuse passwords already exposed in a known breach.
  if (await isBreached(input.password)) {
    throw new RegistrationError(BREACHED_MESSAGE);
  }

  // 5. Hash the password using Argon2id.
  const passwordHash = await hashPassword(input.password);

  // 6. Generate a secure registration token.
  const { token, tokenHash } = createPendingRegistrationToken();

  const expiresAt = new Date(now.getTime() + PENDING_REGISTRATION_DURATION_MS);

  // A newer attempt replaces an unverified one for the same email address.
  await prisma.pendingRegistration.deleteMany({
    where: { email: input.email, emailVerifiedAt: null },
  });

  // A verified, unfinished registration is kept. Answer as usual.
  const verified = await prisma.pendingRegistration.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (verified) {
    return {
      pendingRegistration: { username: input.username, email: input.email, expiresAt },
      emailSent: true,
      token,
    };
  }

  // 7. Create an unfinished registration, not an active User.
  const pendingRegistration = await prisma.pendingRegistration.create({
    data: {
      username: input.username,
      email: input.email,
      passwordHash,
      registrationTokenHash: tokenHash,
      expiresAt,
    },
    select: {
      id: true,
      username: true,
      email: true,
      expiresAt: true,
    },
  });

  // 8. Create an inactive OTP for this pending registration.
  let otpRecord: Awaited<ReturnType<typeof createEmailOTP>>;

  try {
    otpRecord = await createEmailOTP({
      pendingRegistrationId: pendingRegistration.id,
    });
  } catch (error) {
    await prisma.pendingRegistration.delete({
      where: { id: pendingRegistration.id },
    });

    throw error;
  }

  let emailSent = false;

  try {
    // 9. Send the verification email.
    await sendRegistrationEmail(pendingRegistration.email, otpRecord.otp);

    // 10. Activate the OTP only after successful delivery.
    emailSent = await activateEmailOTP(
      { pendingRegistrationId: pendingRegistration.id },
      otpRecord.id,
    );

    if (!emailSent) {
      await discardEmailOTP(
        { pendingRegistrationId: pendingRegistration.id },
        otpRecord.id,
      );

      console.error(
        "Verification OTP was delivered but could not be activated.",
      );
    }
  } catch (error) {
    await discardEmailOTP(
      { pendingRegistrationId: pendingRegistration.id },
      otpRecord.id,
    );

    console.error("Verification email could not be sent:", error);
  }

  return {
    pendingRegistration,
    emailSent,
    token,
  };
}
