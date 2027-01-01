import "server-only";

import { createHash, randomBytes } from "crypto";
import { connection } from "next/server";
import { prisma } from "../prisma";
import { clientIp } from "./audit";
import { getSessionToken } from "./cookies";

const SESSION_DURATION_DAYS = 1;

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: string,
  userAgent?: string,
  durationMs: number = SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000,
) {
  // Generate a secure, unpredictable session token.
  const token = randomBytes(32).toString("hex");

  // Store only the token's hash in the database.
  const tokenHash = hashSessionToken(token);

  const expiresAt = new Date(Date.now() + durationMs);

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      userAgent,
      ipAddress: await clientIp(),
    },
    select: { id: true },
  });

  // Return the original token only so it can be placed in a cookie.
  return { id: session.id, token, expiresAt };
}

export async function getSession(token: string) {
  if (!token) return null;

  const tokenHash = hashSessionToken(token);

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          emailVerifiedAt: true,
          mfaEnabled: true,
          accountStatus: true,
          passwordChangedAt: true,
          mustChangePassword: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }

  const idle = Date.now() - session.lastActivityAt.getTime();
  if (idle >= 15 * 60 * 1000) return null;
  if (idle > 60 * 1000) {
    await prisma.session.update({ where: { id: session.id }, data: { lastActivityAt: new Date() } });
  }

  return session;
}

export async function revokeSession(token: string) {
  if (!token) return;

  const tokenHash = hashSessionToken(token);

  await prisma.session.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

// The signed-in, MFA-verified session of this request, or null.
export async function getActiveSession() {
  await connection(); // request-time only: never run these queries while prerendering
  const session = await getSession((await getSessionToken()) ?? "");
  return session?.mfaVerifiedAt &&
    session.user.emailVerifiedAt &&
    session.user.accountStatus === "ACTIVE"
    ? session
    : null;
}
