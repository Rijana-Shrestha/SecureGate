import "server-only";

import { prisma } from "@/lib/prisma";
import { auditRateLimited } from "@/lib/security/audit";
import { hashOTP } from "@/lib/security/email-otp";

const MAX_OTP_ATTEMPTS = 5;

export class EmailVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailVerificationError";
  }
}

export async function verifyPendingRegistrationEmail(
  pendingRegistrationId: string,
  email: string,
  submittedOTP: string,
) {
  if (!/^\d{6}$/.test(submittedOTP)) {
    throw new EmailVerificationError(
      "Please enter a valid six-digit verification code.",
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const tokenHash = hashOTP(submittedOTP);
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    const pendingRegistration = await tx.pendingRegistration.findFirst({
      where: {
        id: pendingRegistrationId,
        email: normalizedEmail,
        expiresAt: { gt: now },
      },
      select: {
        id: true,
        emailVerifiedAt: true,
      },
    });

    if (!pendingRegistration) {
      return { success: false as const, reason: "INVALID" as const };
    }

    if (pendingRegistration.emailVerifiedAt) {
      return {
        success: false as const,
        reason: "ALREADY_VERIFIED" as const,
      };
    }

    // Only successfully delivered and activated OTPs are eligible.
    const verification = await tx.emailVerification.findFirst({
      where: {
        pendingRegistrationId: pendingRegistration.id,
        activatedAt: { not: null },
        usedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: MAX_OTP_ATTEMPTS },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!verification) {
      const exhaustedVerification = await tx.emailVerification.findFirst({
        where: {
          pendingRegistrationId: pendingRegistration.id,
          activatedAt: { not: null },
          usedAt: null,
          expiresAt: { gt: now },
          attempts: { gte: MAX_OTP_ATTEMPTS },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });

      if (exhaustedVerification) {
        return { success: false as const, reason: "ATTEMPTS_EXHAUSTED" as const };
      }

      return { success: false as const, reason: "EXPIRED" as const };
    }

    // An address that already has an account can never be verified again.
    const account = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (account || verification.tokenHash !== tokenHash) {
      const attemptUpdate = await tx.emailVerification.updateMany({
        where: {
          id: verification.id,
          pendingRegistrationId: pendingRegistration.id,
          activatedAt: { not: null },
          usedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: MAX_OTP_ATTEMPTS },
        },
        data: {
          attempts: { increment: 1 },
        },
      });

      if (attemptUpdate.count !== 1) {
        return { success: false as const, reason: "EXPIRED" as const };
      }

      return { success: false as const, reason: "INCORRECT" as const, left: MAX_OTP_ATTEMPTS - verification.attempts - 1 };
    }

    // Consume the OTP exactly once.
    const consumed = await tx.emailVerification.updateMany({
      where: {
        id: verification.id,
        pendingRegistrationId: pendingRegistration.id,
        tokenHash,
        activatedAt: { not: null },
        usedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: MAX_OTP_ATTEMPTS },
      },
      data: {
        usedAt: now,
      },
    });

    if (consumed.count !== 1) {
      return { success: false as const, reason: "EXPIRED" as const };
    }

    // Verify the pending registration's email.
    await tx.pendingRegistration.update({
      where: { id: pendingRegistration.id },
      data: {
        emailVerifiedAt: now,
      },
    });

    return { success: true as const };
  });

  if (!result.success) {
    switch (result.reason) {
      case "INVALID":
        throw new EmailVerificationError(
          "Invalid registration or verification code.",
        );

      case "ALREADY_VERIFIED":
        throw new EmailVerificationError(
          "This email address has already been verified.",
        );

      case "INCORRECT":
        if (!result.left) {
          await auditRateLimited(
            "EMAIL_OTP_ATTEMPTS_LIMITED",
            undefined,
            5 * 60,
            { method: "Registration email OTP" },
          );
        }
        throw new EmailVerificationError(
          result.left
            ? `Incorrect verification code. ${result.left} attempt${result.left === 1 ? "" : "s"} remaining.`
            : "Too many failed attempts. Please request a new code.",
        );

      case "ATTEMPTS_EXHAUSTED":
        await auditRateLimited(
          "EMAIL_OTP_ATTEMPTS_LIMITED",
          undefined,
          5 * 60,
          { method: "Registration email OTP" },
        );
        throw new EmailVerificationError(
          "Too many failed attempts. Please request a new code.",
        );

      case "EXPIRED":
        throw new EmailVerificationError(
          "This code has expired. Please request a new one.",
        );
    }
  }

  return {
    verified: true,
    email: normalizedEmail,
  };
}
