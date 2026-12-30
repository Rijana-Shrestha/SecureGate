import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { dateFormatter, requireUser } from "@/lib/dashboard";
import { Card, PageHeader, Rows } from "../ui";
import UsernameForm from "./UsernameForm";

export default function Profile() {
  return (
    <Suspense fallback={null}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const { userId } = await requireUser();
  const [user, format] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        username: true,
        email: true,
        accountStatus: true,
        createdAt: true,
        emailVerifiedAt: true,
        mfaEnabled: true,
      },
    }),
    dateFormatter(),
  ]);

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
