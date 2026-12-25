import "server-only";

import { createHash } from "node:crypto";
import { audit } from "@/lib/security/audit";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/security/encryption";
import { verifyMFACodeWithStep } from "@/lib/security/mfa";
import {
  consumeRateLimit,
  resetRateLimit,
} from "@/lib/security/login-rate-limit";

const MFA_RATE_LIMIT_SCOPE = "mfa-login";

export class MFALoginError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MFALoginError";
  }
}

export async function verifyLoginMFA(
  userId: string,
  sessionId: string,
  submittedCode: string,
): Promise<{ verified: boolean; expiresAt: Date }> {
  const rateLimit = await consumeRateLimit(MFA_RATE_LIMIT_SCOPE, userId);

  if (!rateLimit.allowed) {
    throw new MFALoginError(
      "Too many unsuccessful authenticator attempts. Please try again later.",
    );
  }

  const recovery = submittedCode.replace(/-/g, "").toUpperCase();

  if (/^[A-F0-9]{16}$/.test(recovery)) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Use up the code and verify the session together: each code works once.
    await prisma.$transaction(async (tx) => {
      const used = await tx.recoveryCode.updateMany({
        where: {
          userId,
          codeHash: createHash("sha256").update(recovery).digest("hex"),
          usedAt: null,
          user: { mfaEnabled: true, accountStatus: "ACTIVE" },
        },
        data: { usedAt: now },
      });

      if (used.count !== 1) {
        throw new MFALoginError("Invalid or already used recovery code.");
      }

      const updated = await tx.session.updateMany({
        where: {
          id: sessionId,
          userId,
          revokedAt: null,
          expiresAt: { gt: now },
          mfaVerifiedAt: null,
        },
        data: { mfaVerifiedAt: now, expiresAt },
      });

      if (updated.count !== 1) {
        throw new MFALoginError(
          "Your login session has expired. Please log in again.",
        );
      }
    });

    await audit("RECOVERY_CODE_USED", userId);
    await resetRateLimit(MFA_RATE_LIMIT_SCOPE, userId);
    return { verified: true, expiresAt };
  }

  if (!/^\d{6}$/.test(submittedCode)) {
    throw new MFALoginError("Enter a valid six-digit authenticator code.");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      emailVerifiedAt: true,
      mfaEnabled: true,
      accountStatus: true,
      mfaSetting: {
        select: {
          id: true,
          encryptedSecret: true,
          confirmedAt: true,
        },
      },
    },
  });

  if (
    !user ||
    !user.emailVerifiedAt ||
    !user.mfaEnabled ||
    user.accountStatus !== "ACTIVE" ||
    !user.mfaSetting?.confirmedAt
  ) {
    throw new MFALoginError("Your account is not ready for authentication.");
  }

  const secret = decryptSecret(user.mfaSetting.encryptedSecret);

  const verification = await verifyMFACodeWithStep(secret, submittedCode);

  if (!verification.valid || verification.timeStep === undefined) {
    throw new MFALoginError(
      rateLimit.remainingAttempts
        ? `Invalid authentication code. ${rateLimit.remainingAttempts} attempt${rateLimit.remainingAttempts === 1 ? "" : "s"} remaining.`
        : "Too many failed attempts. Please try again later.",
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  // Atomically accept a TOTP step only once.
  const acceptedStep = await prisma.mFASetting.updateMany({
    where: {
      id: user.mfaSetting.id,
      confirmedAt: { not: null },
      OR: [
        { lastUsedTotpStep: null },
        { lastUsedTotpStep: { lt: BigInt(verification.timeStep) } },
      ],
    },
    data: {
      lastUsedTotpStep: BigInt(verification.timeStep),
    },
  });

  if (acceptedStep.count !== 1) {
    throw new MFALoginError(
      "This authenticator code has already been used. Please wait for a new code.",
    );
  }

  const updatedSession = await prisma.session.updateMany({
    where: {
      id: sessionId,
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
      mfaVerifiedAt: null,
    },
    data: {
      mfaVerifiedAt: now,
      expiresAt,
    },
  });

  if (updatedSession.count !== 1) {
    throw new MFALoginError(
      "Your login session has expired. Please log in again.",
    );
  }

  await resetRateLimit(MFA_RATE_LIMIT_SCOPE, userId);

  return {
    verified: true,
    expiresAt,
  };
}
