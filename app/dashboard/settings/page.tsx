import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getDetectedTimeZone, requireUser } from "@/lib/dashboard";
import { Card, PageHeader } from "../ui";
import SettingsPreferencesForm from "./SettingsPreferencesForm";

export const instant = false;

export default function Settings() {
  return (
    <Suspense fallback={null}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const { userId } = await requireUser();
  const [preferences, detectedTimeZone] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { timeZone: true, dateFormat: true, timeFormat: true },
    }),
    getDetectedTimeZone(),
  ]);
  const timeZones = [
    ...new Set([
      "UTC",
      ...Intl.supportedValuesOf("timeZone"),
      ...(preferences.timeZone ? [preferences.timeZone] : []),
    ]),
  ].sort();

  return (
    <>
      <PageHeader
        title="Account preferences"
        subtitle="Settings for how dates and times are displayed in SecureGate."
      />

      <SettingsPreferencesForm
        key={`${preferences.timeZone ?? ""}:${preferences.dateFormat}:${preferences.timeFormat}`}
        timeZone={preferences.timeZone}
        detectedTimeZone={detectedTimeZone}
        dateFormat={preferences.dateFormat}
        timeFormat={preferences.timeFormat}
        timeZones={timeZones}
      />

      <Card title="Account recovery" className="mt-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-3xl text-sm leading-6 text-slate-600">
            If you lose access to your authenticator, use a recovery code to
            sign in and then set up a replacement. If you no longer have
            recovery codes, contact your site administrator.
          </p>
          <Link
            href="/dashboard/recovery"
            className="shrink-0 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-blue-700 transition hover:border-blue-300 hover:bg-blue-50"
          >
            Manage recovery codes →
          </Link>
        </div>
      </Card>
    </>
  );
}
