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

export const dateFormatter = cache(async () => {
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
});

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
    select: {
      id: true,
      userAgent: true,
      ipAddress: true,
      createdAt: true,
      expiresAt: true,
    },
  });

export async function dashboardReport(userId: string) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [user, sessions, failedLogins] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { mfaEnabled: true },
    }),
    activeSessions(userId),
    prisma.auditLog.count({
      where: {
        userId,
        eventType: { in: FAILED_EVENTS },
        createdAt: { gt: since },
      },
    }),
  ]);

  return {
    user,
    sessions,
    failedLogins,
  };
}
