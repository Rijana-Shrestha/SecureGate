import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { sendSecurityAlert } from "@/lib/email";
import { eventLabel, ALERT_EVENTS } from "./events";

export async function clientIp() {
  const h = await headers();
  // Vercel writes this header itself, replacing anything the visitor sends.
  if (process.env.VERCEL) {
    return h.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "unknown";
  }
  // Self-hosted: run behind a reverse proxy that appends the real address.
  // Only that last entry is trusted; earlier entries come from the visitor.
  return h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

// Approximate, IP-based location supplied by the host (Vercel). No GPS is used.
async function requestContext() {
  const h = await headers();
  const city = h.get("x-vercel-ip-city");
  return {
    userAgent: h.get("user-agent") ?? undefined,
    country: h.get("x-vercel-ip-country") ?? undefined,
    city: city ? decodeURIComponent(city) : undefined,
  };
}

// Never log passwords or codes. A logging or alert failure must not break the request.
export async function audit(
  eventType: string,
  userId?: string,
  details: Record<string, string> = {},
) {
  try {
    await prisma.auditLog.create({
      data: {
        eventType,
        userId,
        ipAddress: await clientIp(),
        details: { ...(await requestContext()), ...details },
      },
    });
  } catch (error) {
    console.error("Audit log failed:", error);
  }

  if (userId && ALERT_EVENTS.has(eventType)) {
    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (user) await sendSecurityAlert(user.email, eventLabel(eventType));
    } catch (error) {
      console.error("Security alert email failed:", error);
    }
  }
}

export async function auditRateLimited(
  eventType: string,
  userId: string | undefined,
  alertWindowSeconds: number,
  details: Record<string, string> = {},
) {
  let shouldSendAlert = false;

  try {
    const ipAddress = await clientIp();
    const context = await requestContext();

    shouldSendAlert = await prisma.$transaction(async (tx) => {
      if (userId && ALERT_EVENTS.has(eventType)) {
        const lockKey = `security-alert:${eventType}:${userId}`;
        await tx.$queryRaw`
          WITH lock_result AS MATERIALIZED (
            SELECT pg_advisory_xact_lock(hashtext(${lockKey})::bigint)
          )
          SELECT 1::integer AS locked
          FROM lock_result
        `;
      }

      const recentAlert =
        userId && ALERT_EVENTS.has(eventType)
          ? await tx.auditLog.findFirst({
              where: {
                userId,
                eventType,
                createdAt: {
                  gte: new Date(
                    Date.now() - Math.max(1, alertWindowSeconds) * 1000,
                  ),
                },
              },
              select: { id: true },
            })
          : null;

      await tx.auditLog.create({
        data: {
          eventType,
          userId,
          ipAddress,
          details: { ...context, ...details },
        },
      });

      return !!userId && ALERT_EVENTS.has(eventType) && !recentAlert;
    });
  } catch (error) {
    console.error("Rate-limit audit log failed:", error);
    return;
  }

  if (shouldSendAlert && userId) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (user) await sendSecurityAlert(user.email, eventLabel(eventType));
    } catch (error) {
      console.error("Security alert email failed:", error);
    }
  }
}
