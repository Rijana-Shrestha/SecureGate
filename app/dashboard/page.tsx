import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { dateFormatter, describeDevice, requireUser, securityReport } from "@/lib/dashboard";
import { EVENTS, FAILED_EVENTS } from "@/lib/security/events";
import { Badge, Card, EventTable } from "./ui";

export const instant = false;

const DAY_MS = 24 * 60 * 60 * 1000;

type EventCategorySummary = {
  label: string;
  total: number;
  success: number;
  failed: number;
  blocked: number;
};

function Bars({ data }: { data: EventCategorySummary[] }) {
  const max = Math.max(1, ...data.map(({ total }) => total));
  if (!data.length) return <p className="text-sm text-slate-500">No data for this period yet.</p>;
  return (
    <ul className="space-y-3">
      {data.map(({ label, total, success, failed, blocked }) => (
        <li key={label} className="text-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-800">{label}</span>
            </div>
            <span className="text-xs font-semibold text-slate-500">{total}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="flex h-full" style={{ width: `${(total / max) * 100}%` }}>
              {success > 0 && <span className="h-full bg-[#1fd655]" style={{ width: `${(success / total) * 100}%` }} />}
              {failed > 0 && <span className="h-full bg-red-500" style={{ width: `${(failed / total) * 100}%` }} />}
              {blocked > 0 && <span className="h-full bg-amber-500" style={{ width: `${(blocked / total) * 100}%` }} />}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function Overview({ searchParams }: PageProps<"/dashboard">) {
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
  const successfulLogins = await prisma.auditLog.count({
    where: { userId, eventType: "LOGIN_SUCCESS" },
  });

  const activity = Array.from({ length: days }, (_, i) => {
    const end = now - (days - 1 - i) * DAY_MS;
    const inDay = events.filter((e) => +e.createdAt > end - DAY_MS && +e.createdAt <= end);
    return {
      label: format(new Date(end), false),
      ok: inDay.filter((e) => e.eventType === "LOGIN_SUCCESS").length,
      failed: inDay.filter((e) => FAILED_EVENTS.includes(e.eventType)).length,
    };
  });
  const peak = Math.max(1, ...activity.map((d) => d.ok + d.failed));
  const eventCategoryMap = events.reduce<Record<string, EventCategorySummary>>(
    (categories, event) => {
      const [, label, outcome] = EVENTS[event.eventType] ?? ["", "Other", "success"];
      const category = categories[label] ?? {
        label,
        total: 0,
        success: 0,
        failed: 0,
        blocked: 0,
      };
      category.total += 1;
      category[outcome] += 1;
      categories[label] = category;
      return categories;
    },
    {},
  );
  const eventCategories = Object.values(eventCategoryMap).sort(
    (a, b) => b.total - a.total,
  );

  const passwordAge = Math.floor((now - +session.user.passwordChangedAt) / DAY_MS);
  const cards = [
    ["MFA protection", report.user.mfaEnabled ? "Enabled" : "Disabled", "Authenticator sign-in", "/dashboard/mfa", "MFA", "bg-green-50 text-green-700"],
    ["Active sessions", report.sessions.length, "Authenticated devices", "/dashboard/sessions", "↻", "bg-green-50 text-green-700"],
    ["Failed attempts", report.failedLogins, "Last 30 days", "/dashboard/logins?status=failed", "!", "bg-green-50 text-green-700"],
    ["Password updated", passwordAge ? `${passwordAge} ${passwordAge === 1 ? "day" : "days"} ago` : "Today", passwordAge ? "Since last change" : "Changed in the last 24 hours", "/dashboard/password", "•••", "bg-slate-100 text-slate-600"],
  ] as const;

  return (
    <>
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-900 px-7 py-8 text-white shadow-sm sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-16 h-48 w-48 rounded-full border border-white/10" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-200">
              SecureGate · Account overview
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              {successfulLogins ? "Welcome back" : "Welcome"}, {session.user.username}
            </h1>
            <p className="mt-2 text-sm text-blue-100">
              See your recent sign-in activity and manage the protections on your account.
            </p>
            <p className="mt-4 text-xs text-blue-200">{format(new Date(now), false)}</p>
          </div>
          <Link
            href="/dashboard/notifications"
            className="shrink-0 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
          >
            Notifications
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, note, href, icon, tone]) => (
          <Link key={label} href={href} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-500">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
              </div>
              <span className={`flex h-9 min-w-9 items-center justify-center rounded-xl px-2 text-xs font-bold ${tone}`}>{icon}</span>
            </div>
            <div className="mt-6 flex items-end justify-between gap-2">
              <p className="text-xs text-slate-500">{note}</p>
              <span className="shrink-0 text-xs font-semibold text-blue-700">View →</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-8 mb-3 flex justify-end gap-2 text-sm">
        {[7, 30, 90].map((d) => (
          <Link key={d} href={`?days=${d}`} scroll={false}
            className={`rounded-lg border px-3 py-1.5 font-medium ${d === days ? "border-blue-700 bg-blue-700 text-white" : "border-slate-200 bg-white"}`}>
            {d} days
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Login activity" note="Successful and failed attempts per day" className="lg:col-span-2">
          <div className="flex h-40 items-end gap-px sm:gap-1">
            {activity.map((d) => (
              <div key={d.label} title={`${d.label}: ${d.ok} successful, ${d.failed} failed`} className="flex h-full flex-1 flex-col justify-end border-b border-slate-200">
                <div className="bg-red-500" style={{ height: `${(d.failed / peak) * 100}%` }} />
                <div className="bg-[#1fd655]" style={{ height: `${(d.ok / peak) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-500">
            <span>{activity[0].label}</span>
            <span><span className="text-[#1fd655]">■</span> Successful <span className="ml-2 text-red-500">■</span> Failed</span>
            <span>{activity[days - 1].label}</span>
          </div>
        </Card>
        <Card title="Security events" note="Sign-ins, MFA checks, session changes, and account updates recorded during this period.">
          <Bars data={eventCategories} />
          <Link
            href="/dashboard/logs"
            className="mt-4 inline-block text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            View event details →
          </Link>
        </Card>
        <Card title="Active devices" note="Devices with a currently authenticated session.">
          {report.sessions.length ? (
            <div className="space-y-5">
              {report.sessions.map((activeSession) => {
                const device = describeDevice(activeSession.userAgent);
                return (
                  <div key={activeSession.id} className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{device.browser} on {device.os}</p>
                      <p className="mt-1 text-xs text-slate-500">Signed in {format(activeSession.createdAt)}</p>
                    </div>
                    {activeSession.id === session.id && <Badge tone="success">This device</Badge>}
                  </div>
                );
              })}
              <Link href="/dashboard/sessions" className="inline-block text-sm font-semibold text-blue-700">Manage sessions →</Link>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No active devices found.</p>
          )}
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
