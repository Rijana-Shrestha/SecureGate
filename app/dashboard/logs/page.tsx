import { Suspense } from "react";
import { requireUser } from "@/lib/dashboard";
import { Card, EventTable, PageHeader, pageNumber } from "../ui";

export default function AuditLogs({ searchParams }: PageProps<"/dashboard/logs">) {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading audit logs…</p>}>
      <AuditLogsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AuditLogsContent({ searchParams }: Pick<PageProps<"/dashboard/logs">, "searchParams">) {
  const { userId } = await requireUser();
  const page = pageNumber(String((await searchParams).page ?? "1"));

  return (
    <>
      <PageHeader title="Audit & Security Logs" subtitle="Server-recorded security events. Passwords and codes are never logged." />
      <Card><EventTable where={{ userId }} page={page} /></Card>
    </>
  );
}
