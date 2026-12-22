import "server-only";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}

// Never log passwords or codes. A logging failure must not break the request.
export async function audit(eventType: string, userId?: string) {
  try {
    await prisma.auditLog.create({ data: { eventType, userId, ipAddress: await clientIp() } });
  } catch (error) {
    console.error("Audit log failed:", error);
  }
}
