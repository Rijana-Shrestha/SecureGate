import "server-only";

import { audit, auditRateLimited } from "@/lib/security/audit";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, resetRateLimit } from "@/lib/security/login-rate-limit";
import { SecondFactorError, consumeSecondFactor } from "@/lib/security/second-factor";

const MFA_RATE_LIMIT_SCOPE = "mfa-login";
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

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
    await auditRateLimited(
      "AUTHENTICATOR_ATTEMPTS_LIMITED",
      userId,
      30 * 60,
      { method: "Authenticator or recovery code" },
    );
    throw new MFALoginError(
      "Too many unsuccessful authenticator attempts. Please try again later.",
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);
  let method: "totp" | "recovery";

  try {
    // Use up the code and verify the session together.
    method = await prisma.$transaction(async (tx) => {
      const used = await consumeSecondFactor(userId, submittedCode, tx);

      const updated = await tx.session.updateMany({
        where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now }, mfaVerifiedAt: null },
        data: { mfaVerifiedAt: now, expiresAt },
      });

      if (updated.count !== 1) {
        throw new MFALoginError("Your login session has expired. Please log in again.");
      }

      return used;
    });
  } catch (error) {
    if (!(error instanceof SecondFactorError)) throw error;

    await audit("MFA_FAILED", userId);
    const left = rateLimit.remainingAttempts;
    if (left === 0) {
      await auditRateLimited(
        "AUTHENTICATOR_ATTEMPTS_LIMITED",
        userId,
        30 * 60,
        { method: "Authenticator or recovery code" },
      );
    }
    throw new MFALoginError(
      left
        ? `${error.message} ${left} attempt${left === 1 ? "" : "s"} remaining.`
        : "Too many failed attempts. Please try again later.",
    );
  }

  await resetRateLimit(MFA_RATE_LIMIT_SCOPE, userId);
  await recordSignIn(userId, sessionId, method);

  return { verified: true, expiresAt };
}

// Logs the sign-in and raises an alert when the browser has not been seen before.
export async function recordSignIn(
  userId: string,
  sessionId: string,
  method: "totp" | "recovery" | "email-otp",
) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  const seenBefore = await prisma.session.count({
    where: { userId, id: { not: sessionId }, userAgent: session?.userAgent, mfaVerifiedAt: { not: null } },
  });

  if (method === "recovery") await audit("RECOVERY_CODE_USED", userId);
  await audit("LOGIN_SUCCESS", userId, {
    method: {
      totp: "Password + TOTP",
      recovery: "Password + recovery code",
      "email-otp": "Password + email OTP",
    }[method],
  });
  if (!seenBefore) await audit("NEW_DEVICE_LOGIN", userId);
}
