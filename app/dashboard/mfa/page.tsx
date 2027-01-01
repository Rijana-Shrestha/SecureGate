import { prisma } from "@/lib/prisma";
import { dateFormatter, requireUser } from "@/lib/dashboard";
import { Badge, Card, PageHeader, Rows } from "../ui";
import ReplaceAuthenticator from "./ReplaceAuthenticator";

export const instant = false;

export default async function Mfa() {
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
          ["Multi-factor authentication", setting ? <Badge key="s" tone="success">Enabled</Badge> : "Not enabled"],
          ["Method", "Authenticator app (TOTP)"],
          ["Enrolled", setting?.confirmedAt ? format(setting.confirmedAt) : "Unknown"],
          ["Last verified sign-in", lastSignIn ? format(lastSignIn.createdAt) : "Not recorded yet"],
        ]} />
      </Card>
      <Card title={setting ? "Replace authenticator" : "Enable MFA"} note={setting ? "The old secret stops working and new recovery codes are issued." : "Confirm your password, then scan the QR code."} className="mt-4">
        <ReplaceAuthenticator enrolled={!!setting} />
      </Card>
    </>
  );
}
