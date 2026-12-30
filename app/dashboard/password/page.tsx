import { Suspense } from "react";
import { dateFormatter, requireUser } from "@/lib/dashboard";
import { Card, PageHeader } from "../ui";
import ChangePasswordForm from "../ChangePasswordForm";

export default function Password() {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading password settings…</p>}>
      <PasswordContent />
    </Suspense>
  );
}

async function PasswordContent() {
  const { user } = await requireUser();
  const format = await dateFormatter();

  return (
    <>
      <PageHeader title="Password Management" subtitle={`Last changed ${format(user.passwordChangedAt)}`} />
      <Card className="max-w-xl">
        <ChangePasswordForm identity={[user.username, user.email]} />
      </Card>
      <p className="mt-4 max-w-xl text-sm text-slate-600">
        SecureGate does not expire passwords on a timer. Change yours if you suspect someone else knows it, or if you see sign-ins you do not recognise.
        Your current and five previous passwords cannot be reused.
      </p>
    </>
  );
}
