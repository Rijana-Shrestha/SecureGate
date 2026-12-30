import { Suspense } from "react";
import { requireUser } from "@/lib/dashboard";
import { Card, EventTable, PageHeader, pageNumber } from "../ui";

export default function AuditLogs({ searchParams }: PageProps<"/dashboard/logs">) {
  return (
    <Suspense fallback={null}>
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
