import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getActiveSession } from "@/lib/security/session";
import { FAILED_EVENTS } from "@/lib/security/events";

// Every dashboard page and action calls this; cached for the duration of one request.
export const requireUser = cache(async () => {
  const session = await getActiveSession();
  if (!session) redirect("/login");
  if (session.user.mustChangePassword) redirect("/change-password");
  return session;
});

export async function getDetectedTimeZone() {
  const timeZone = (await headers()).get("x-vercel-ip-timezone")?.trim();
  if (!timeZone) return "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone }).format();
    return timeZone;
  } catch (error) {
    if (error instanceof RangeError) return "UTC";
    throw error;
  }
}

export async function dateFormatter() {
  const { userId } = await requireUser();
  const [preferences, detectedTimeZone] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { timeZone: true, dateFormat: true, timeFormat: true },
    }),
    getDetectedTimeZone(),
  ]);
  const timeZone = preferences.timeZone ?? detectedTimeZone;

  return (date: Date, withTime = true) => {
    let dateText: string;
    switch (preferences.dateFormat) {
      case "DD/MM/YYYY":
        dateText = new Intl.DateTimeFormat("en-GB", {
          timeZone,
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }).format(date);
        break;
      case "MM/DD/YYYY":
        dateText = new Intl.DateTimeFormat("en-US", {
          timeZone,
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }).format(date);
        break;
      case "YYYY-MM-DD": {
        const parts = new Intl.DateTimeFormat("en-CA", {
          timeZone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).formatToParts(date);
        const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
        dateText = `${values.year}-${values.month}-${values.day}`;
        break;
      }
      default:
        dateText = new Intl.DateTimeFormat("en-GB", {
          timeZone,
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).format(date);
    }

    if (!withTime) return dateText;
    const timeText = new Intl.DateTimeFormat("en", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hourCycle: preferences.timeFormat === "12H" ? "h12" : "h23",
    }).format(date);
    return `${dateText}, ${timeText}`;
  };
}

export function describeDevice(userAgent?: string | null) {
  const ua = userAgent ?? "";
  const match = (list: [RegExp, string][]) => list.find(([re]) => re.test(ua))?.[1] ?? "Unknown";
  return {
    browser: match([[/Edg\//, "Edge"], [/OPR\//, "Opera"], [/Firefox\//, "Firefox"], [/Chrome\//, "Chrome"], [/Safari\//, "Safari"]]),
    os: match([[/Windows/, "Windows"], [/Android/, "Android"], [/iPhone|iPad/, "iOS"], [/Mac OS X/, "macOS"], [/Linux/, "Linux"]]),
    type: /Mobi|Android|iPhone/.test(ua) ? "Mobile" : /iPad|Tablet/.test(ua) ? "Tablet" : "Desktop",
  };
}

export function maskIp(ip?: string | null) {
  if (!ip || ip === "unknown") return "Unknown";
  if (ip.includes(".")) return ip.split(".").slice(0, 2).join(".") + ".xx.xx";
  return ip.split(":").slice(0, 3).join(":") + ":…";
}

export type EventDetails = { userAgent?: string; country?: string; city?: string; method?: string };

export const location = (d?: EventDetails | null) =>
  [d?.city, d?.country].filter(Boolean).join(", ") || "Unknown";

export const activeSessions = (userId: string) =>
  prisma.session.findMany({
    where: { userId, revokedAt: null, lastActivityAt: { gt: new Date(Date.now() - 15 * 60 * 1000) }, expiresAt: { gt: new Date() }, mfaVerifiedAt: { not: null } },
    orderBy: { createdAt: "desc" },
  });

// Security score: every point comes from a check against this account's records.
export async function securityReport(userId: string) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [user, unusedCodes, sessions, reviewed] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { mfaSetting: true } }),
    prisma.recoveryCode.count({ where: { userId, usedAt: null } }),
    activeSessions(userId),
    prisma.auditLog.findFirst({ where: { userId, eventType: "ACTIVITY_REVIEWED" }, orderBy: { createdAt: "desc" } }),
  ]);
  const failedSince = (date: Date) =>
    prisma.auditLog.count({ where: { userId, eventType: { in: FAILED_EVENTS }, createdAt: { gt: date } } });
  const [failedLogins, unreviewed] = await Promise.all([
    failedSince(since),
    failedSince(reviewed && reviewed.createdAt > since ? reviewed.createdAt : since),
  ]);

  const checks = [
    { name: "Email verification", passed: !!user.emailVerifiedAt, points: 15, detail: "Your email address is confirmed." },
    { name: "Password storage", passed: user.passwordHash.startsWith("$argon2id$"), points: 20, detail: "Stored as an Argon2id hash; policy enforced when set." },
    { name: "Multi-factor authentication", passed: user.mfaEnabled && !!user.mfaSetting?.confirmedAt, points: 25, detail: "An authenticator app is enrolled." },
    { name: "Recovery readiness", passed: unusedCodes >= 3, points: 15, detail: `${unusedCodes} of 10 recovery codes unused (3 or more needed).`, fix: "/dashboard/recovery" },
    { name: "Session hygiene", passed: sessions.length <= 3, points: 15, detail: `${sessions.length} active session(s) (3 or fewer recommended).`, fix: "/dashboard/sessions" },
    { name: "Security activity reviewed", passed: unreviewed === 0, points: 10, detail: unreviewed ? `${unreviewed} failed or blocked attempt(s) not yet reviewed.` : "No unreviewed failed attempts.", fix: "/dashboard/logins?status=failed" },
  ];

  return {
    user,
    checks,
    unusedCodes,
    sessions,
    failedLogins,
    unreviewed,
    score: checks.reduce((sum, c) => sum + (c.passed ? c.points : 0), 0),
  };
}
