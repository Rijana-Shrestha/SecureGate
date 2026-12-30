import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  dateFormatter,
  describeDevice,
  requireUser,
  securityReport,
} from "@/lib/dashboard";
import { EVENTS, FAILED_EVENTS } from "@/lib/security/events";
import { Badge, Card, EventTable } from "./ui";

const DAY_MS = 24 * 60 * 60 * 1000;

const METRIC_ICON_STYLES = {
  positive: "bg-emerald-50 text-emerald-700",
  attention: "bg-amber-50 text-amber-700",
  neutral: "bg-blue-50 text-blue-700",
  danger: "bg-rose-50 text-rose-700",
} as const;

const EVENT_CATEGORY_STYLES: Record<string, string> = {
  Login: "bg-emerald-500",
  MFA: "bg-violet-500",
  Sessions: "bg-cyan-500",
  Recovery: "bg-amber-500",
  Password: "bg-blue-500",
  Account: "bg-indigo-500",
  Registration: "bg-slate-500",
  Security: "bg-rose-500",
};

function Bars({ data }: { data: [string, number][] }) {
  const max = Math.max(1, ...data.map(([, n]) => n));
  if (!data.length)
    return (
      <p className="py-5 text-sm text-slate-500">
        No account events were recorded in this period.
      </p>
    );
  return (
    <ul className="space-y-4 text-sm">
      {data.map(([label, count]) => (
        <li key={label}>
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-medium text-slate-700">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${EVENT_CATEGORY_STYLES[label] ?? "bg-slate-400"}`}
              />
              {label}
            </span>
            <strong className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">
              {count}
            </strong>
          </div>
          <div className="mt-2 h-2 rounded-full bg-slate-100">
            <div
              className={`h-2 rounded-full ${EVENT_CATEGORY_STYLES[label] ?? "bg-slate-400"}`}
              style={{ width: `${(count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const tally = (values: string[]) =>
  Object.entries(
    values.reduce<Record<string, number>>(
      (acc, v) => ({ ...acc, [v]: (acc[v] ?? 0) + 1 }),
      {},
    ),
  ).sort((a, b) => b[1] - a[1]);

export default function Overview({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense
      fallback={
        <p
          role="status"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500"
        >
          Loading your account overview…
        </p>
      }
    >
      <OverviewContent searchParams={searchParams} />
    </Suspense>
  );
}

async function OverviewContent({
  searchParams,
}: Pick<PageProps<"/dashboard">, "searchParams">) {
  const session = await requireUser();
  const { userId } = session;
  const requested = Number((await searchParams).days);
  const days = [7, 30, 90].includes(requested) ? requested : 7;
  const now = new Date().getTime();

  const [report, events, format] = await Promise.all([
    securityReport(userId),
    prisma.auditLog.findMany({
      where: { userId, createdAt: { gt: new Date(now - days * DAY_MS) } },
      select: { eventType: true, createdAt: true, details: true },
    }),
    dateFormatter(),
  ]);

  const activity = Array.from({ length: days }, (_, i) => {
    const end = now - (days - 1 - i) * DAY_MS;
    const inDay = events.filter(
      (e) => +e.createdAt > end - DAY_MS && +e.createdAt <= end,
    );
    return {
      label: format(new Date(end), false),
      ok: inDay.filter((e) => e.eventType === "LOGIN_SUCCESS").length,
      failed: inDay.filter((e) => FAILED_EVENTS.includes(e.eventType)).length,
    };
  });
  const peak = Math.max(1, ...activity.map((d) => d.ok + d.failed));
  const eventCategories = tally(
    events.map((e) => EVENTS[e.eventType]?.[1] ?? "Other"),
  );

  const passwordAge = Math.floor(
    (now - +session.user.passwordChangedAt) / DAY_MS,
  );
  const cards = [
    {
      label: "MFA protection",
      value: report.user.mfaEnabled ? "Enabled" : "Disabled",
      note: "Authenticator sign-in",
      href: "/dashboard/mfa",
      icon: "MFA",
      tone: report.user.mfaEnabled ? "positive" : "attention",
    },
    {
      label: "Active sessions",
      value: report.sessions.length,
      note: "Authenticated devices",
      href: "/dashboard/sessions",
      icon: "↻",
      tone: report.sessions.length <= 3 ? "positive" : "attention",
    },
    {
      label: "Failed attempts",
      value: report.failedLogins,
      note: report.failedLogins
        ? "Sign-in, MFA, and blocked · last 30 days"
        : "No failed attempts · last 30 days",
      href: "/dashboard/logins?status=failed",
      icon: "!",
      tone: report.failedLogins ? "danger" : "positive",
    },
    {
      label: "Password updated",
      value: passwordAge
        ? `${passwordAge} day${passwordAge === 1 ? "" : "s"}`
        : "Today",
      note: passwordAge ? "Since last change" : "Changed in the last 24 hours",
      href: "/dashboard/password",
      icon: "•••",
      tone: "neutral",
    },
  ] as const;

  const advice = report.checks.filter((c) => !c.passed);

  return (
    <>
      <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900 p-6 text-white shadow-sm sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-12 h-40 w-40 rounded-full border border-white/10"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">
              SecureGate · Account overview
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Welcome back, {session.user.username}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
              See your recent sign-in activity and manage the protections on
              your account.
            </p>
            <p className="mt-4 text-xs text-blue-200">
              {format(new Date(now), false)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/security"
              className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-950 shadow-sm transition hover:bg-blue-50"
            >
              Account protection →
            </Link>
            <Link
              href="/dashboard/notifications"
              className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              Notifications
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, note, href, icon, tone }) => (
          <Link
            key={label}
            href={href}
            className="group flex min-h-40 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">{label}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                  {value}
                </p>
              </div>
              <span
                className={`flex h-10 min-w-10 items-center justify-center rounded-xl px-2 text-sm font-bold ${METRIC_ICON_STYLES[tone]}`}
              >
                {icon}
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="text-xs text-slate-500">{note}</p>
              <span className="text-xs font-semibold text-blue-700 group-hover:text-blue-800">
                View →
              </span>
            </div>
          </Link>
        ))}
      </div>

      <Card title="Security recommendations" className="mt-4">
        {advice.length === 0 ? (
          <p className="text-sm font-medium text-green-700">
            ✓ All security checks passed.
          </p>
        ) : (
          <ul className="space-y-2 text-sm">
            {advice.map((c) => (
              <li
                key={c.name}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3"
              >
                <span>
                  <strong>{c.name}:</strong> {c.detail}
                </span>
                {c.fix && (
                  <Link href={c.fix} className="font-semibold text-blue-700">
                    Review →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="mt-8 mb-3 flex justify-end gap-2 text-sm">
        {[7, 30, 90].map((d) => (
          <Link
            key={d}
            href={`?days=${d}`}
            scroll={false}
            className={`rounded-lg border px-3 py-1.5 font-medium ${d === days ? "border-blue-700 bg-blue-700 text-white" : "border-slate-200 bg-white"}`}
          >
            {d} days
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title="Login activity"
          note="Successful and failed attempts per day"
          className="lg:col-span-2"
        >
          <div className="flex h-40 items-end gap-px sm:gap-1">
            {activity.map((d) => (
              <div
                key={d.label}
                title={`${d.label}: ${d.ok} successful, ${d.failed} failed`}
                className="flex h-full flex-1 flex-col justify-end border-b border-slate-200"
              >
                <div
                  className="bg-red-500"
                  style={{ height: `${(d.failed / peak) * 100}%` }}
                />
                <div
                  className="bg-emerald-500"
                  style={{ height: `${(d.ok / peak) * 100}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-500">
            <span>{activity[0].label}</span>
            <span className="text-[13px]">
              <span className="text-emerald-600">■</span> Successful{" "}
              <span className="ml-2 text-red-500">■</span> Failed
            </span>
            <span>{activity[days - 1].label}</span>
          </div>
        </Card>
        <Card
          title="Security events"
          note="Sign-ins, MFA checks, session changes, and account updates recorded during this period."
        >
          <Bars data={eventCategories} />
          <Link
            href="/dashboard/logs"
            className="mt-4 inline-block text-sm font-semibold text-blue-700"
          >
            View event details →
          </Link>
        </Card>
        <Card
          title="Active devices"
          note="Devices with a currently authenticated session."
        >
          {report.sessions.length ? (
            <ul className="divide-y divide-slate-100">
              {report.sessions.slice(0, 4).map((activeSession) => {
                const device = describeDevice(activeSession.userAgent);
                const isCurrent = activeSession.id === session.id;
                return (
                  <li
                    key={activeSession.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">
                        {device.browser} on {device.os}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Signed in {format(activeSession.createdAt)}
                      </p>
                    </div>
                    {isCurrent && <Badge tone="success">This device</Badge>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-5 text-sm text-slate-500">
              No active devices were found.
            </p>
          )}
          <Link
            href="/dashboard/sessions"
            className="mt-4 inline-block text-sm font-semibold text-blue-700"
          >
            Manage sessions →
          </Link>
        </Card>
      </div>

      <Card title="Recent activity" className="mt-4">
        <EventTable where={{ userId }} />
        <Link
          href="/dashboard/logs"
          className="mt-3 inline-block text-sm font-semibold text-blue-700"
        >
          View full activity history →
        </Link>
      </Card>
    </>
  );
}
