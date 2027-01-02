import "server-only";
import { audit } from "@/lib/security/audit";
import { BREACHED_MESSAGE, isBreached } from "@/lib/security/breach";
import { containsIdentity } from "@/lib/security/password-strength";

import { prisma } from "@/lib/prisma";
import { consumeRateLimit, resetRateLimit } from "@/lib/security/login-rate-limit";
import { getSession } from "@/lib/security/session";
import {
  hashPassword,
  verifyPassword,
  passwordSchema,
} from "@/lib/security/password";
import { isPasswordReused, savePreviousPassword } from "@/lib/security/password-history";

export class ChangePasswordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChangePasswordError";
  }
}

export async function changePassword(
  sessionToken: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  // Validate the new password against our existing password policy.
  const validation = passwordSchema.safeParse(newPassword);

  if (!validation.success) {
    throw new ChangePasswordError(
      validation.error.issues[0]?.message ??
        "Please choose a stronger password.",
    );
  }

  // Confirm that the user has a valid authenticated session.
  const session = await getSession(sessionToken);

  if (
    !session ||
    !session.mfaVerifiedAt ||
    !session.user.emailVerifiedAt ||
    session.user.accountStatus !== "ACTIVE"
  ) {
    throw new ChangePasswordError(
      "Your session is invalid. Please log in again.",
    );
  }

  const userId = session.userId;

  // Stop someone with a borrowed session from guessing the current password.
  if (!(await consumeRateLimit("change-password", userId)).allowed) {
    throw new ChangePasswordError("Too many attempts. Please try again in 30 minutes.");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, username: true, email: true },
  });

  if (!user) {
    throw new ChangePasswordError("User account not found.");
  }

  if (containsIdentity(newPassword, [user.username, user.email])) {
    throw new ChangePasswordError("Password must not contain your username or email.");
  }

  // Verify the current password.
  const currentPasswordIsValid = await verifyPassword(
    user.passwordHash,
    currentPassword,
  );

  if (!currentPasswordIsValid) {
    throw new ChangePasswordError("Your current password is incorrect.");
  }

  await resetRateLimit("change-password", userId);

  // Prevent reuse of the current or five previous passwords.
  const passwordReused = await isPasswordReused(userId, newPassword);

  if (passwordReused) {
    throw new ChangePasswordError(
      "You cannot reuse your current or five previous passwords.",
    );
  }

  if (await isBreached(newPassword)) {
    throw new ChangePasswordError(BREACHED_MESSAGE);
  }

  // Hash the new password using Argon2id.
  const newPasswordHash = await hashPassword(newPassword);
  const now = new Date();

  // Update the password and related security records atomically.
  await prisma.$transaction(async (tx) => {
    // Confirm the current session is still valid.
    const validSession = await tx.session.findFirst({
      where: {
        id: session.id,
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
        mfaVerifiedAt: { not: null },
      },
      select: { id: true },
    });

    if (!validSession) {
      throw new ChangePasswordError(
        "Your session has expired. Please log in again.",
      );
    }

    await savePreviousPassword(userId, user.passwordHash, tx);

    // Update the password and its change timestamp.
    const updatedUser = await tx.user.updateMany({
      where: {
        id: userId,
        passwordHash: user.passwordHash,
      },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
        passwordChangedAt: now,
      },
    });

    if (updatedUser.count !== 1) {
      throw new ChangePasswordError(
        "Your password was changed by another request. Please try again.",
      );
    }

    // Revoke every other active session, keeping this session active.
    await tx.session.updateMany({
      where: {
        userId,
        id: { not: session.id },
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });

  await audit("PASSWORD_CHANGED", userId);
}
