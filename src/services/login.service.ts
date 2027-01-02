import "server-only";

import { audit } from "@/lib/security/audit";
import { prisma } from "@/lib/prisma";
import { isBreached } from "@/lib/security/breach";
import { hashPassword, verifyPassword } from "@/lib/security/password";
import {
  consumeRateLimit,
  resetRateLimit,
} from "@/lib/security/login-rate-limit";

const LOGIN_RATE_LIMIT_SCOPE = "password-login";

// Used only for unknown accounts.
const dummyHash = hashPassword("not-a-real-account-password");

export class LoginError extends Error {
  constructor(
    message: string,
    public readonly retryAfterSeconds = 0,
  ) {
    super(message);
    this.name = "LoginError";
  }
}

export async function verifyLoginCredentials(
  identifier: string,
  password: string,
) {
  const normalizedIdentifier = identifier.trim().toLowerCase();
  const trimmedIdentifier = identifier.trim();

  // Find the account first, so username and email share one attempt counter.
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedIdentifier }, { username: trimmedIdentifier }],
    },
    select: {
      id: true,
      username: true,
      email: true,
      passwordHash: true,
      emailVerifiedAt: true,
      mfaEnabled: true,
      accountStatus: true,
    },
  });

  const pendingRegistration = await prisma.pendingRegistration.findFirst({
    where: {
      OR: [{ email: normalizedIdentifier }, { username: trimmedIdentifier }],
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      username: true,
      email: true,
      passwordHash: true,
      emailVerifiedAt: true,
      expiresAt: true,
    },
  });

  const limitKey =
    user?.email ?? pendingRegistration?.email ?? normalizedIdentifier;

  const rateLimit = await consumeRateLimit(LOGIN_RATE_LIMIT_SCOPE, limitKey);

  if (!rateLimit.allowed) {
    await audit("LOGIN_BLOCKED", user?.id);
    throw new LoginError(
      "Too many unsuccessful login attempts.",
      rateLimit.retryAfterSeconds,
    );
  }

  // Always do two password checks, so every kind of account takes the same time.
  const [userPasswordOk, pendingPasswordOk] = await Promise.all([
    verifyPassword(user?.passwordHash ?? (await dummyHash), password),
    verifyPassword(
      pendingRegistration?.passwordHash ?? (await dummyHash),
      password,
    ),
  ]);

  // Existing registered user.
  if (user && userPasswordOk) {
    await resetRateLimit(LOGIN_RATE_LIMIT_SCOPE, limitKey);

    if (await isBreached(password)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { mustChangePassword: true },
      });
      await audit("PASSWORD_BREACHED", user.id);
    }

    if (!user.emailVerifiedAt) {
      throw new LoginError("Please verify your email before logging in.");
    }

    if (user.accountStatus !== "ACTIVE") {
      throw new LoginError(
        "Your account setup is incomplete. Please contact support.",
      );
    }

    return {
      type: "user" as const,
      mfaEnabled: user.mfaEnabled,
      id: user.id,
      username: user.username,
      email: user.email,
    };
  }

  // An unfinished registration continues here. The attempt counter is not
  // reset, so signing in here can never clear the count against a real account.
  if (pendingRegistration && pendingPasswordOk) {
    // Return restricted registration information only.
    // The controller will issue a pending-registration cookie,
    // never a normal authenticated session.
    return {
      type: "pending-registration" as const,
      id: pendingRegistration.id,
      email: pendingRegistration.email,
      username: pendingRegistration.username,
      emailVerified: Boolean(pendingRegistration.emailVerifiedAt),
      expiresAt: pendingRegistration.expiresAt,
    };
  }

  await audit("LOGIN_FAILED", user?.id);
  if (user && rateLimit.remainingAttempts === 0)
    await audit("ACCOUNT_LOCKED", user.id);
  throw new LoginError(
    getFailedLoginMessage(rateLimit.remainingAttempts),
    rateLimit.retryAfterSeconds,
  );
}

function getFailedLoginMessage(remainingAttempts: number): string {
  if (remainingAttempts === 0) {
    return "Incorrect username/email or password.";
  }

  return `Incorrect username/email or password. ${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} remaining.`;
}
