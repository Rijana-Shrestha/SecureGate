import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/dashboard";
import { Badge, Card } from "../ui";

export default function Settings() {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading account settings…</p>}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const { user } = await requireUser();

  return (
    <>
      <section className="mb-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Account preferences</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Settings</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Understand how SecureGate protects your data and quickly reach the controls that matter.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={user.emailVerifiedAt ? "success" : "blocked"}>{user.emailVerifiedAt ? "Email verified" : "Email not verified"}</Badge>
            <Badge tone={user.mfaEnabled ? "success" : "blocked"}>{user.mfaEnabled ? "MFA enabled" : "MFA disabled"}</Badge>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Privacy and data">
          <p className="text-sm leading-6 text-slate-600">SecureGate stores your username, email, password hash, and encrypted authenticator secret. Security events can include your IP address and browser details. Approximate location is available only when the hosting platform provides it; no GPS tracking is used.</p>
        </Card>
        <Card title="Security policy">
          <ul className="space-y-2 text-sm leading-6 text-slate-600">
            <li><span className="font-semibold text-slate-800">Passwords:</span> at least 12 characters, difficult to guess, and checked against recent password history.</li>
            <li><span className="font-semibold text-slate-800">Multi-factor authentication:</span> required for account sign-in.</li>
            <li><span className="font-semibold text-slate-800">Sessions:</span> expire after seven days and can be revoked from your account.</li>
          </ul>
        </Card>
      </div>

      <Card title="Account controls" note="Shortcuts to the settings you can change." className="mt-4">
        <div className="flex flex-wrap gap-3">
          {[
            ["/dashboard/profile", "Profile and email"],
            ["/dashboard/password", "Change password"],
            ["/dashboard/mfa", "Authenticator"],
            ["/dashboard/sessions", "Active sessions"],
            ["/dashboard/notifications", "Notifications"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800">{label} →</Link>
          ))}
        </div>
      </Card>

      <Card title="Account recovery" className="mt-4">
        <p className="text-sm leading-6 text-slate-600">If you lose access to your authenticator, use a recovery code to sign in and then set up a replacement. If you no longer have recovery codes, contact your site administrator.</p>
        <Link href="/dashboard/recovery" className="mt-3 inline-block text-sm font-semibold text-blue-700">Manage recovery codes →</Link>
      </Card>
    </>
  );
}
