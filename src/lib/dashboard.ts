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
  return session;
});

export async function getDetectedTimeZone() {
  const headerTimeZone = (await headers()).get("x-vercel-ip-timezone")?.trim();
  return headerTimeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export async function dateFormatter() {
  const [{ user }, detectedTimeZone] = await Promise.all([
    requireUser(),
    getDetectedTimeZone(),
  ]);
  const timeZone = user.timeZone || detectedTimeZone;
  const dateFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: user.dateFormat === "DD MMM YYYY" ? "short" : "2-digit",
    year: "numeric",
  });
  const timeFormatter = new Intl.DateTimeFormat(
    user.timeFormat === "12H" ? "en-US" : "en-GB",
    {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: user.timeFormat === "12H" ? "h12" : "h23",
    },
  );

  return (date: Date, withTime = true) => {
    const parts = dateFormatter.formatToParts(date);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? "";
    const day = value("day");
    const month = value("month");
    const year = value("year");
    const dateText =
      user.dateFormat === "YYYY-MM-DD"
        ? `${year}-${month}-${day}`
        : user.dateFormat === "MM/DD/YYYY"
          ? `${month}/${day}/${year}`
          : user.dateFormat === "DD/MM/YYYY"
            ? `${day}/${month}/${year}`
            : `${day} ${month} ${year}`;

    if (!withTime) return dateText;
    return `${dateText}, ${timeFormatter.format(date)}`;
  };
}

export function describeDevice(userAgent?: string | null) {
  const ua = userAgent ?? "";
  const match = (list: [RegExp, string][]) =>
    list.find(([re]) => re.test(ua))?.[1] ?? "Unknown";
  return {
    browser: match([
      [/Edg\//, "Edge"],
      [/OPR\//, "Opera"],
      [/Firefox\//, "Firefox"],
      [/Chrome\//, "Chrome"],
      [/Safari\//, "Safari"],
    ]),
    os: match([
      [/Windows/, "Windows"],
      [/Android/, "Android"],
      [/iPhone|iPad/, "iOS"],
      [/Mac OS X/, "macOS"],
      [/Linux/, "Linux"],
    ]),
    type: /Mobi|Android|iPhone/.test(ua)
      ? "Mobile"
      : /iPad|Tablet/.test(ua)
        ? "Tablet"
        : "Desktop",
  };
}

export function maskIp(ip?: string | null) {
  if (!ip || ip === "unknown") return "Unknown";
  if (ip.includes(".")) return ip.split(".").slice(0, 2).join(".") + ".xx.xx";
  return ip.split(":").slice(0, 3).join(":") + ":…";
}

export type EventDetails = {
  userAgent?: string;
  country?: string;
  city?: string;
  method?: string;
};

export const location = (d?: EventDetails | null) =>
  [d?.city, d?.country].filter(Boolean).join(", ") || "Unknown";

export const activeSessions = (userId: string) =>
  prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      mfaVerifiedAt: { not: null },
    },
    orderBy: { createdAt: "desc" },
  });

export async function securityReport(userId: string) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [user, unusedCodes, sessions, reviewed] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { mfaSetting: true },
    }),
    prisma.recoveryCode.count({ where: { userId, usedAt: null } }),
    activeSessions(userId),
    prisma.auditLog.findFirst({
      where: { userId, eventType: "ACTIVITY_REVIEWED" },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const failedSince = (date: Date) =>
    prisma.auditLog.count({
      where: {
        userId,
        eventType: { in: FAILED_EVENTS },
        createdAt: { gt: date },
      },
    });
  const [failedLogins, unreviewed] = await Promise.all([
    failedSince(since),
    failedSince(
      reviewed && reviewed.createdAt > since ? reviewed.createdAt : since,
    ),
  ]);

  const checks = [
    {
      name: "Email verification",
      passed: !!user.emailVerifiedAt,
      detail: "Your email address is confirmed.",
    },
    {
      name: "Password storage",
      passed: user.passwordHash.startsWith("$argon2id$"),
      detail: "Stored as an Argon2id hash; policy enforced when set.",
    },
    {
      name: "Multi-factor authentication",
      passed: user.mfaEnabled && !!user.mfaSetting?.confirmedAt,
      detail: "An authenticator app is enrolled.",
      fix: "/dashboard/mfa",
    },
    {
      name: "Recovery readiness",
      passed: unusedCodes >= 3,
      detail: `${unusedCodes} of 10 recovery codes unused (3 or more needed).`,
      fix: "/dashboard/recovery",
    },
    {
      name: "Session hygiene",
      passed: sessions.length <= 3,
      detail: `${sessions.length} active session(s) (3 or fewer recommended).`,
      fix: "/dashboard/sessions",
    },
    {
      name: "Security activity reviewed",
      passed: unreviewed === 0,
      detail: unreviewed
        ? `${unreviewed} failed or blocked attempt(s) not yet reviewed.`
        : "No unreviewed failed attempts.",
      fix: "/dashboard/logins?status=failed",
    },
  ];

  return {
    user,
    checks,
    unusedCodes,
    sessions,
    failedLogins,
    unreviewed,
  };
}
