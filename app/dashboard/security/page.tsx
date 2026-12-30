import { Suspense } from "react";
import Link from "next/link";
import { requireUser, securityReport } from "@/lib/dashboard";
import { markReviewed } from "../actions";
import ActionForm from "../ActionForm";
import { Badge, Card } from "../ui";

export default function SecurityRecommendations() {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading your security recommendations…</p>}>
      <SecurityRecommendationsContent />
    </Suspense>
  );
}

async function SecurityRecommendationsContent() {
  const { userId } = await requireUser();
  const { checks, unreviewed } = await securityReport(userId);
  const passed = checks.filter((check) => check.passed).length;
  const needsAttention = checks.length - passed;

  return (
    <>
      <section className="mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-900 p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Account security</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">Account Protection</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Review the protections attached to your account and take action wherever a check needs attention.</p>
            <p className="mt-5 text-sm font-semibold text-white">
              {passed} of {checks.length} protections on track
              {needsAttention > 0 && <span className="ml-2 text-amber-200">· {needsAttention} need review</span>}
            </p>
          </div>
          <Link href="/dashboard/logins" className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15">Review sign-in history →</Link>
        </div>
      </section>

      <Card title={needsAttention ? "Recommended actions" : "Your protections"} note="Each status is based on your current account records.">
        <ul className="divide-y divide-slate-100">
          {checks.map((c) => (
            <li key={c.name} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{c.name}</p>
                <p className="text-slate-500">{c.detail}</p>
              </div>
              <div className="flex items-center gap-3">
                {!c.passed && c.fix && <Link href={c.fix} className="font-semibold text-blue-700">Review</Link>}
                <Badge tone={c.passed ? "success" : "blocked"}>{c.passed ? "On track" : "Review"}</Badge>
              </div>
            </li>
          ))}
        </ul>
        {unreviewed > 0 && <ActionForm action={markReviewed} label="I have reviewed the failed attempts" />}
      </Card>

      <Card title="Recovery and sign-in help" className="mt-4">
        <p className="text-sm leading-6 text-slate-600">If you lose your authenticator, use a recovery code to sign in, then replace the authenticator. Review and revoke sessions you no longer recognize.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/dashboard/recovery" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-slate-50">Manage recovery codes →</Link>
          <Link href="/dashboard/sessions" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-slate-50">Review active sessions →</Link>
        </div>
      </Card>
    </>
  );
}
