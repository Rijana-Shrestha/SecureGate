import { Suspense } from "react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/dashboard";
import { inputClass } from "@/components/PasswordInput";
import { Card, EventTable, PageHeader, pageNumber } from "../ui";

const STATUSES: Record<string, string[]> = {
  successful: ["LOGIN_SUCCESS"],
  failed: ["LOGIN_FAILED", "MFA_FAILED", "LOGIN_BLOCKED"],
  blocked: ["LOGIN_BLOCKED"],
};

export default function LoginHistory({ searchParams }: PageProps<"/dashboard/logins">) {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading sign-in history…</p>}>
      <LoginHistoryContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginHistoryContent({ searchParams }: Pick<PageProps<"/dashboard/logins">, "searchParams">) {
  const { userId } = await requireUser();
  const params = await searchParams;
  const get = (key: string) => (typeof params[key] === "string" ? params[key] : "");
  const [status, from, device] = [get("status"), get("from"), get("device").slice(0, 40)];

  const where: Prisma.AuditLogWhereInput = {
    userId,
    eventType: { in: STATUSES[status] ?? Object.values(STATUSES).flat() },
    ...(!Number.isNaN(Date.parse(from)) && { createdAt: { gte: new Date(from) } }),
    ...(device && { details: { path: ["userAgent"], string_contains: device } }),
  };

  return (
    <>
      <PageHeader title="Login History" subtitle="When, and from which device, your account was accessed." />
      <form className="mb-4 grid gap-3 sm:grid-cols-4">
        <select name="status" defaultValue={status} aria-label="Status" className={inputClass}>
          <option value="">All results</option>
          {Object.keys(STATUSES).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input type="date" name="from" defaultValue={from} aria-label="From date" className={inputClass} />
        <input name="device" defaultValue={device} placeholder="Browser or device, e.g. Chrome" aria-label="Device or browser" className={inputClass} />
        <button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Filter</button>
      </form>
      <Card>
        <EventTable
          where={where}
          page={pageNumber(get("page"))}
          query={{ status, from, device }}
          emptyMessage={
            status || from || device
              ? "No sign-in events match these filters."
              : "No sign-ins are recorded yet. Successful sign-ins are logged after MFA verification; localhost does not prevent logging, though location details may be unavailable."
          }
        />
      </Card>
      <p className="mt-4 text-sm text-slate-600">
        Don&apos;t recognise a sign-in? <Link href="/dashboard/password" className="font-semibold text-blue-700">Change your password</Link> and{" "}
        <Link href="/dashboard/sessions" className="font-semibold text-blue-700">sign out other devices</Link>. Locations are estimated from the IP address and are not exact.
      </p>
    </>
  );
}
