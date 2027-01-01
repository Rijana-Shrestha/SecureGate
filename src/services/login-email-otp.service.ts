import "server-only";

import { prisma } from "@/lib/prisma";
import { auditRateLimited } from "@/lib/security/audit";
import {
  activateEmailOTP,
  createEmailOTP,
  discardEmailOTP,
  hashOTP,
} from "@/lib/security/email-otp";
import { sendLoginOTP } from "@/lib/email";
import { recordSignIn } from "./mfa-login.service";

const MAX_OTP_ATTEMPTS = 5;
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

export class LoginEmailOTPError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LoginEmailOTPError";
  }
}

class ConcurrentOTPUseError extends Error {}

export async function sendLoginEmailOTP(
  userId: string,
  sessionId: string,
  email: string,
) {
  const owner = { userId };
  const verification = await createEmailOTP(owner, sessionId);

  let activated = false;
  try {
    await sendLoginOTP(email, verification.otp);
    activated = await activateEmailOTP(owner, verification.id);
  } catch (error) {
    await discardEmailOTP(owner, verification.id);
    throw error;
  }

  if (!activated) {
    await discardEmailOTP(owner, verification.id);
    throw new Error("Unable to activate login verification code.");
  }
}

export async function verifyLoginEmailOTP(
  userId: string,
  sessionId: string,
  submittedOTP: string,
): Promise<{ verified: true; expiresAt: Date }> {
  if (!/^\d{6}$/.test(submittedOTP)) {
    throw new LoginEmailOTPError(
      "Please enter a valid six-digit verification code.",
    );
  }

  const tokenHash = hashOTP(`${submittedOTP}:${sessionId}`);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);

  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      const verification = await tx.emailVerification.findFirst({
        where: {
          userId,
          activatedAt: { not: null },
          usedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: MAX_OTP_ATTEMPTS },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, tokenHash: true, attempts: true },
      });

      if (!verification) {
        const exhaustedVerification = await tx.emailVerification.findFirst({
          where: {
            userId,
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

      if (verification.tokenHash !== tokenHash) {
        const updated = await tx.emailVerification.updateMany({
          where: {
            id: verification.id,
            userId,
            activatedAt: { not: null },
            usedAt: null,
            expiresAt: { gt: now },
            attempts: { lt: MAX_OTP_ATTEMPTS },
          },
          data: { attempts: { increment: 1 } },
        });

        if (updated.count !== 1) {
          return { success: false as const, reason: "EXPIRED" as const };
        }

        return {
          success: false as const,
          reason: "INCORRECT" as const,
          attemptsLeft: MAX_OTP_ATTEMPTS - verification.attempts - 1,
        };
      }

      const sessionUpdate = await tx.session.updateMany({
        where: {
          id: sessionId,
          userId,
          revokedAt: null,
          mfaVerifiedAt: null,
          expiresAt: { gt: now },
        },
        data: { mfaVerifiedAt: now, expiresAt },
      });

      if (sessionUpdate.count !== 1) {
        return { success: false as const, reason: "SESSION" as const };
      }

      const consumed = await tx.emailVerification.updateMany({
        where: {
          id: verification.id,
          userId,
          tokenHash,
          activatedAt: { not: null },
          usedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: MAX_OTP_ATTEMPTS },
        },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        throw new ConcurrentOTPUseError();
      }

      return { success: true as const };
    });
  } catch (error) {
    if (error instanceof ConcurrentOTPUseError) {
      throw new LoginEmailOTPError(
        "This code has expired or was already used. Request a new code.",
      );
    }
    throw error;
  }

  if (!result.success) {
    if (result.reason === "ATTEMPTS_EXHAUSTED") {
      await auditRateLimited(
        "EMAIL_OTP_ATTEMPTS_LIMITED",
        userId,
        5 * 60,
        { method: "Sign-in email OTP" },
      );
      throw new LoginEmailOTPError(
        "Too many failed attempts. Please sign in again to request a new code.",
      );
    }

    if (result.reason === "SESSION") {
      throw new LoginEmailOTPError(
        "Your login session has expired. Please sign in again.",
      );
    }
    if (result.reason === "INCORRECT") {
      if (result.attemptsLeft === 0) {
        await auditRateLimited(
          "EMAIL_OTP_ATTEMPTS_LIMITED",
          userId,
          5 * 60,
          { method: "Sign-in email OTP" },
        );
      }
      throw new LoginEmailOTPError(
        result.attemptsLeft
          ? `Incorrect verification code. ${result.attemptsLeft} attempt${result.attemptsLeft === 1 ? "" : "s"} remaining.`
          : "Too many failed attempts. Please sign in again and request a new code.",
      );
    }
    throw new LoginEmailOTPError(
      "This code has expired. Please sign in again to request a new one.",
    );
  }

  await recordSignIn(userId, sessionId, "email-otp");
  return { verified: true, expiresAt };
}
