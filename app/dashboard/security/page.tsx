import Link from "next/link";
import { requireUser, securityReport } from "@/lib/dashboard";
import { markReviewed } from "../actions";
import ActionForm from "../ActionForm";
import { Badge, Card, PageHeader } from "../ui";

export const instant = false;

export default async function SecurityCentre() {
  const { userId } = await requireUser();
  const { checks, score, unreviewed } = await securityReport(userId);

  return (
    <>
      <PageHeader title="Security Centre" subtitle="Your account's security health report." />
      <Card>
        <p className="text-sm text-slate-500">Account Security Score</p>
        <p className="text-5xl font-bold text-slate-900">{score}<span className="text-xl text-slate-400">/100</span></p>
        <div className="mt-3 h-3 rounded-full bg-slate-100">
          <div className={`h-3 rounded-full ${score >= 80 ? "bg-green-500" : "bg-amber-500"}`} style={{ width: `${score}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-500">A high score is not proof that the account has never been compromised.</p>
      </Card>

      <Card title="Checks" className="mt-4">
        <ul className="divide-y divide-slate-100">
          {checks.map((c) => (
            <li key={c.name} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{c.name}</p>
                <p className="text-slate-500">{c.detail}</p>
              </div>
              <div className="flex items-center gap-3">
                {!c.passed && c.fix && <Link href={c.fix} className="font-semibold text-blue-700">Review</Link>}
                <Badge tone={c.passed ? "success" : "blocked"}>{c.passed ? `+${c.points}` : `0 / ${c.points}`}</Badge>
              </div>
            </li>
          ))}
        </ul>
        {unreviewed > 0 && <ActionForm action={markReviewed} label="I have reviewed the failed attempts" />}
      </Card>

      <Card title="Also protecting you" className="mt-4">
        <p className="text-sm text-slate-600">Login and MFA rate limiting, single-use TOTP codes, HttpOnly session cookies with a 7-day expiry, and a five-password reuse history.</p>
      </Card>
    </>
  );
}
