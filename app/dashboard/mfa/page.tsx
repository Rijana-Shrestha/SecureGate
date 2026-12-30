import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { dateFormatter, requireUser } from "@/lib/dashboard";
import { Badge, Card, PageHeader, Rows } from "../ui";
import ReplaceAuthenticator from "./ReplaceAuthenticator";

export default function Mfa() {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading authenticator settings…</p>}>
      <MfaContent />
    </Suspense>
  );
}

async function MfaContent() {
  const { userId } = await requireUser();
  const [setting, lastSignIn, format] = await Promise.all([
    prisma.mFASetting.findUnique({ where: { userId }, select: { confirmedAt: true } }),
    prisma.auditLog.findFirst({ where: { userId, eventType: "LOGIN_SUCCESS" }, orderBy: { createdAt: "desc" } }),
    dateFormatter(),
  ]);

  return (
    <>
      <PageHeader title="MFA & Authenticator" subtitle="Manage two-factor authentication." />
      <Card title="Status">
        <Rows items={[
          ["Multi-factor authentication", <Badge key="s" tone="success">Enabled</Badge>],
          ["Method", "Authenticator app (TOTP)"],
          ["Enrolled", setting?.confirmedAt ? format(setting.confirmedAt) : "Unknown"],
          ["Last verified sign-in", lastSignIn ? format(lastSignIn.createdAt) : "Not recorded yet"],
        ]} />
      </Card>
      <Card title="Replace authenticator" note="The old secret stops working and new recovery codes are issued." className="mt-4">
        <ReplaceAuthenticator />
      </Card>
    </>
  );
}
