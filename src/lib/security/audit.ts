import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { sendSecurityAlert } from "@/lib/email";
import { eventLabel, ALERT_EVENTS } from "./events";

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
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
