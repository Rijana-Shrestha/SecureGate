import { Suspense } from "react";
import { activeSessions, dateFormatter, describeDevice, maskIp, requireUser } from "@/lib/dashboard";
import { revokeSessions } from "../actions";
import ActionForm from "../ActionForm";
import { Badge, Card, PageHeader } from "../ui";

export default function Sessions() {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading active sessions…</p>}>
      <SessionsContent />
    </Suspense>
  );
}

async function SessionsContent() {
  const current = await requireUser();
  const [sessions, format] = await Promise.all([activeSessions(current.userId), dateFormatter()]);

  return (
    <>
      <PageHeader title="Active Sessions" subtitle="Every device that is currently signed in." />
      <div className="space-y-3">
        {sessions.map((s) => {
          const device = describeDevice(s.userAgent);
          return (
            <Card key={s.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">
                    {device.browser} on {device.os} · {device.type}{" "}
                    {s.id === current.id && <Badge tone="success">This device</Badge>}
                  </p>
                  <p className="text-slate-500">IP {maskIp(s.ipAddress)} · Signed in {format(s.createdAt)} · Expires {format(s.expiresAt)}</p>
                </div>
                {s.id !== current.id && (
                  <ActionForm action={revokeSessions} label="Revoke" danger className="">
                    <input type="hidden" name="sessionId" value={s.id} />
                  </ActionForm>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {sessions.length > 1 && <ActionForm action={revokeSessions} label="Log out all other devices" danger />}
    </>
  );
}
