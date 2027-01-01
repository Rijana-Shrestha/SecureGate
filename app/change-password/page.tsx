import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getActiveSession } from "@/lib/security/session";
import ChangePasswordForm from "../dashboard/ChangePasswordForm";

export const instant = false;

export default function Page() {
  return <Suspense><Forced /></Suspense>;
}

async function Forced() {
  const session = await getActiveSession();
  if (!session) redirect("/login");
  if (!session.user.mustChangePassword) redirect("/dashboard");
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold text-slate-900">Change your password</h1>
      <p className="my-3 text-sm text-red-600">Your password appeared in a known data breach. Choose a new one to continue.</p>
      <ChangePasswordForm identity={[session.user.username, session.user.email]} />
    </main>
  );
}
