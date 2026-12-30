import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { dateFormatter, requireUser } from "@/lib/dashboard";
import { Card, PageHeader, Rows } from "../ui";
import UsernameForm from "./UsernameForm";

export default function Profile() {
  return (
    <Suspense fallback={<p role="status" className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Loading account profile…</p>}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const { userId } = await requireUser();
  const [user, format] = await Promise.all([prisma.user.findUniqueOrThrow({ where: { id: userId } }), dateFormatter()]);

  return (
    <>
      <PageHeader title="Profile & Account" subtitle="Your account details." />
      <Card title="Account information">
        <Rows items={[
          ["Username", user.username],
          ["Email address", user.email],
          ["Account status", user.accountStatus],
          ["Account created", format(user.createdAt)],
          ["Email verified", user.emailVerifiedAt ? format(user.emailVerifiedAt) : "No"],
          ["MFA", user.mfaEnabled ? "Enabled" : "Disabled"],
        ]} />
      </Card>
      <Card title="Change username" className="mt-4">
        <UsernameForm />
      </Card>
    </>
  );
}
