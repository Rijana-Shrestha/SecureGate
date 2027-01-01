import "server-only";

import { createHmac, randomInt } from "crypto";
import { prisma } from "@/lib/prisma";
import { auditRateLimited } from "@/lib/security/audit";

const OTP_EXPIRY_MINUTES = 5;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_REQUESTS_PER_HOUR = 5;
const MAX_REQUESTS_PER_DAY = 10;

export type EmailOTPOwner =
  | { userId: string }
  | { pendingRegistrationId: string };

export class EmailOTPRequestLimitError extends Error {
  constructor(
    message: string,
    public readonly retryAfterSeconds: number,
    public readonly reason: "COOLDOWN" | "HOURLY_LIMIT" | "DAILY_LIMIT",
    public readonly alertWindowSeconds: number,
  ) {
    super(message);
    this.name = "EmailOTPRequestLimitError";
  }
}

export function hashOTP(otp: string): string {
  const secret = process.env.EMAIL_OTP_SECRET;

  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
    throw new Error("EMAIL_OTP_SECRET is missing or invalid.");
  }

  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update(otp)
    .digest("hex");
}

function getOwnerWhere(owner: EmailOTPOwner) {
  return "userId" in owner
    ? { userId: owner.userId }
    : { pendingRegistrationId: owner.pendingRegistrationId };
}

function getOwnerLockKey(owner: EmailOTPOwner) {
  return "userId" in owner
    ? `user:${owner.userId}`
    : `pending:${owner.pendingRegistrationId}`;
}

async function lockOTPRequests(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  owner: EmailOTPOwner,
) {
  const lockKey = getOwnerLockKey(owner);

  await tx.$queryRaw`
    WITH lock_result AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(hashtext(${lockKey})::bigint)
    )
    SELECT 1::integer AS locked
    FROM lock_result
  `;
}

export async function createEmailOTP(owner: EmailOTPOwner, context?: string) {
  const otp = randomInt(100000, 1000000).toString();
  const tokenHash = hashOTP(context ? `${otp}:${context}` : otp);
  const now = new Date();

  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

  const ownerWhere = getOwnerWhere(owner);

  let verification: { id: string };

  try {
    verification = await prisma.$transaction(async (tx) => {
      await lockOTPRequests(tx, owner);

      const latestRequest = await tx.emailOTPRequest.findFirst({
        where: ownerWhere,
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });

      if (latestRequest) {
        const elapsed = now.getTime() - latestRequest.createdAt.getTime();

        if (elapsed < RESEND_COOLDOWN_MS) {
          const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);

          throw new EmailOTPRequestLimitError(
            "Please wait before requesting another verification code.",
            retryAfter,
            "COOLDOWN",
            RESEND_COOLDOWN_MS / 1000,
          );
        }
      }

      const hourlyCount = await tx.emailOTPRequest.count({
        where: {
          ...ownerWhere,
          createdAt: {
            gte: new Date(now.getTime() - 60 * 60 * 1000),
          },
        },
      });

      if (hourlyCount >= MAX_REQUESTS_PER_HOUR) {
        throw new EmailOTPRequestLimitError(
          "You have reached the hourly OTP request limit. Please try again later.",
          3600,
          "HOURLY_LIMIT",
          60 * 60,
        );
      }

      const dailyCount = await tx.emailOTPRequest.count({
        where: {
          ...ownerWhere,
          createdAt: {
            gte: new Date(now.getTime() - 24 * 60 * 60 * 1000),
          },
        },
      });

      if (dailyCount >= MAX_REQUESTS_PER_DAY) {
        throw new EmailOTPRequestLimitError(
          "You have reached the daily OTP request limit. Please try again later.",
          86400,
          "DAILY_LIMIT",
          24 * 60 * 60,
        );
      }

      const created = await tx.emailVerification.create({
        data: {
          ...owner,
          tokenHash,
          expiresAt,
          attempts: 0,
          activatedAt: null,
        },
        select: { id: true },
      });

      await tx.emailOTPRequest.create({
        data: owner,
      });

      return created;
    });
  } catch (error) {
    if (error instanceof EmailOTPRequestLimitError) {
      await auditRateLimited(
        `OTP_REQUEST_${error.reason}`,
        "userId" in owner ? owner.userId : undefined,
        error.alertWindowSeconds,
        { method: "Email OTP request" },
      );
    }
    throw error;
  }

  return {
    id: verification.id,
    otp,
    expiresAt,
  };
}

export async function activateEmailOTP(
  owner: EmailOTPOwner,
  verificationId: string,
): Promise<boolean> {
  const now = new Date();
  const ownerWhere = getOwnerWhere(owner);

  return prisma.$transaction(async (tx) => {
    await lockOTPRequests(tx, owner);

    const activated = await tx.emailVerification.updateMany({
      where: {
        id: verificationId,
        ...ownerWhere,
        activatedAt: null,
        usedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: 5 },
      },
      data: { activatedAt: now },
    });

    if (activated.count !== 1) {
      return false;
    }

    await tx.emailVerification.updateMany({
      where: {
        ...ownerWhere,
        id: { not: verificationId },
        activatedAt: { not: null },
        usedAt: null,
      },
      data: { usedAt: now },
    });

    return true;
  });
}

export async function discardEmailOTP(
  owner: EmailOTPOwner,
  verificationId: string,
): Promise<void> {
  await prisma.emailVerification.updateMany({
    where: {
      id: verificationId,
      ...getOwnerWhere(owner),
      activatedAt: null,
      usedAt: null,
    },
    data: { usedAt: new Date() },
  });
}
