import { Suspense } from "react";
import { requireUser } from "@/lib/dashboard";
import { ALERT_EVENTS, FAILED_EVENTS, eventLabel } from "@/lib/security/events";
import { Card, EventTable, PageHeader, pageNumber } from "../ui";

export default function Notifications({ searchParams }: PageProps<"/dashboard/notifications">) {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading notifications…</p>}>
      <NotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NotificationsContent({ searchParams }: Pick<PageProps<"/dashboard/notifications">, "searchParams">) {
  const { userId } = await requireUser();
  const page = pageNumber(String((await searchParams).page ?? "1"));

  return (
    <>
      <PageHeader title="Notifications" subtitle="Important alerts about your account." />
      <Card title="Alert centre">
        <EventTable where={{ userId, eventType: { in: [...ALERT_EVENTS, ...FAILED_EVENTS] } }} page={page} />
      </Card>
      <Card title="Email alerts" note="Mandatory: critical alerts cannot be switched off." className="mt-4">
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {[...ALERT_EVENTS].map((type) => <li key={type}>✓ {eventLabel(type)}</li>)}
        </ul>
      </Card>
    </>
  );
}
