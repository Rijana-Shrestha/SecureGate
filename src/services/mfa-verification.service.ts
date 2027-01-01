import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { audit, auditRateLimited, clientIp } from "@/lib/security/audit";
import { consumeRateLimit } from "@/lib/security/login-rate-limit";
import { createRecoveryCodes } from "@/lib/security/recovery-codes";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/security/encryption";
import { verifyMFACodeWithStep } from "@/lib/security/mfa";

const SESSION_DURATION_DAYS = 1;

export class MFAVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MFAVerificationError";
  }
}

export async function confirmMFASetup(
  pendingRegistrationId: string,
  submittedCode: string | null,
  userAgent?: string,
): Promise<{
  confirmed: boolean;
  recoveryCodes: string[];
  sessionToken: string;
  expiresAt: Date;
}> {
  const skip = submittedCode === null;
  if (!skip && !/^\d{6}$/.test(submittedCode)) {
    throw new MFAVerificationError(
      "Please enter a valid six-digit authenticator code.",
    );
  }

  const pendingRegistration = await prisma.pendingRegistration.findFirst({
    where: {
      id: pendingRegistrationId,
      expiresAt: { gt: new Date() },
      emailVerifiedAt: { not: null },
    },
  });

  if (!pendingRegistration) {
    throw new MFAVerificationError(
      "Your registration session has expired. Please register again.",
    );
  }

  if (!skip && !pendingRegistration.encryptedMfaSecret) {
    throw new MFAVerificationError(
      "Please generate your authenticator QR code first.",
    );
  }

  const rateLimit = await consumeRateLimit("mfa-setup", pendingRegistration.id);
  if (!rateLimit.allowed) {
    await auditRateLimited(
      "MFA_SETUP_ATTEMPTS_LIMITED",
      undefined,
      30 * 60,
      { method: "Authenticator setup" },
    );
    throw new MFAVerificationError("Too many failed attempts. Please try again later.");
  }

  const verification = skip ? { valid: true, timeStep: 0 } : await verifyMFACodeWithStep(decryptSecret(pendingRegistration.encryptedMfaSecret!), submittedCode);

  if (!verification.valid || verification.timeStep === undefined) {
    if (rateLimit.remainingAttempts === 0) {
      await auditRateLimited(
        "MFA_SETUP_ATTEMPTS_LIMITED",
        undefined,
        30 * 60,
        { method: "Authenticator setup" },
      );
    }
    throw new MFAVerificationError(
      rateLimit.remainingAttempts
        ? `Invalid authentication code. ${rateLimit.remainingAttempts} attempt${rateLimit.remainingAttempts === 1 ? "" : "s"} remaining.`
        : "Too many failed attempts. Please try again later.",
    );
  }

  // Generate a new authenticated session token.
  const sessionToken = randomBytes(32).toString("hex");

  const sessionTokenHash = createHash("sha256")
    .update(sessionToken)
    .digest("hex");

  const now = new Date();

  const expiresAt = new Date(
    now.getTime() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000,
  );

  let recoveryCodes: string[] = [];

  const userId = await prisma.$transaction(async (tx) => {
    // Atomically claim the pending registration and prevent
    // the same setup code from being used more than once.
    const registrationUpdate = await tx.pendingRegistration.updateMany({
      where: {
        id: pendingRegistration.id,
        expiresAt: { gt: now },
        emailVerifiedAt: { not: null },
        lastUsedTotpStep: null,
      },
      data: {
        lastUsedTotpStep: BigInt(verification.timeStep!),
      },
    });

    if (registrationUpdate.count !== 1) {
      throw new MFAVerificationError(
        "MFA setup has already been completed or this code has already been used.",
      );
    }

    // Create the real user account only after MFA succeeds.
    const user = await tx.user.create({
      data: {
        username: pendingRegistration.username,
        email: pendingRegistration.email,
        passwordHash: pendingRegistration.passwordHash,
        emailVerifiedAt: pendingRegistration.emailVerifiedAt,
        mfaEnabled: !skip,
        accountStatus: "ACTIVE",
      },
      select: {
        id: true,
      },
    });

    // Save the encrypted authenticator secret.
    if (!skip) await tx.mFASetting.create({
      data: {
        userId: user.id,
        encryptedSecret: pendingRegistration.encryptedMfaSecret!,
        encryptionVersion: pendingRegistration.mfaEncryptionVersion,
        confirmedAt: now,
        lastUsedTotpStep: BigInt(verification.timeStep!),
      },
    });

    // Store only hashes of the recovery codes.
    const recovery = await createRecoveryCodes(user.id);
    recoveryCodes = skip ? [] : recovery.codes;
    if (!skip) await tx.recoveryCode.createMany({ data: recovery.rows });

    // Create the fully authenticated session.
    await tx.session.create({
      data: {
        userId: user.id,
        tokenHash: sessionTokenHash,
        expiresAt,
        userAgent,
        ipAddress: await clientIp(),
        mfaVerifiedAt: now,
      },
    });

    // Remove the temporary registration record.
    await tx.pendingRegistration.delete({
      where: {
        id: pendingRegistration.id,
      },
    });

    return user.id;
  });

  await audit("ACCOUNT_CREATED", userId);

  return {
    confirmed: true,
    recoveryCodes,
    sessionToken,
    expiresAt,
  };
}
