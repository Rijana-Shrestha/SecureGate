import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { dateFormatter, requireUser } from "@/lib/dashboard";
import { regenerateRecoveryCodes } from "../actions";
import ActionForm, { ReauthFields } from "../ActionForm";
import { Badge, Card, PageHeader } from "../ui";

export default function Recovery() {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading recovery codes…</p>}>
      <RecoveryContent />
    </Suspense>
  );
}

async function RecoveryContent() {
  const { userId } = await requireUser();
  const [codes, format] = await Promise.all([
    prisma.recoveryCode.findMany({ where: { userId }, orderBy: { id: "asc" }, select: { id: true, usedAt: true } }),
    dateFormatter(),
  ]);
  const unused = codes.filter((c) => !c.usedAt).length;

  return (
    <>
      <PageHeader title="Recovery Codes" subtitle="Single-use backup codes. Their values are never stored or shown again." />
      <Card title={`${unused} of ${codes.length} unused`}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {codes.map((code, i) => (
            <li key={code.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
              <span className="font-medium">Code {String(i + 1).padStart(2, "0")}</span>
              {code.usedAt
                ? <span className="text-xs text-slate-500">✓ Used {format(code.usedAt)}</span>
                : <Badge tone="success">Unused</Badge>}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Regenerate codes" note="All existing codes stop working immediately." className="mt-4">
        <ActionForm action={regenerateRecoveryCodes} label="Regenerate recovery codes" danger className="max-w-sm space-y-3">
          <ReauthFields />
          <label className="flex gap-2 text-sm"><input type="checkbox" required /> I understand my old codes will be invalid.</label>
        </ActionForm>
      </Card>
    </>
  );
}
