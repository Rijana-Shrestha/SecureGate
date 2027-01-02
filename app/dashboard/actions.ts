"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dashboard";
import { audit } from "@/lib/security/audit";
import { decryptSecret, encryptSecret } from "@/lib/security/encryption";
import { consumeRateLimit, resetRateLimit } from "@/lib/security/login-rate-limit";
import { generateMFASetup, verifyMFACodeWithStep } from "@/lib/security/mfa";
import { verifyPassword } from "@/lib/security/password";
import { createRecoveryCodes } from "@/lib/security/recovery-codes";
import { consumeSecondFactor, SecondFactorError } from "@/lib/security/second-factor";
import { usernameSchema } from "@/lib/security/validation";

export type ActionState = {
  error?: string;
  message?: string;
  codes?: string[];
  qr?: string;
  secret?: string;
  ticket?: string;
};

const refresh = () => revalidatePath("/dashboard", "layout");
const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

// Step-up authentication. Returns an error message, or null when the user is confirmed.
async function reauthenticate(userId: string, form: FormData, needsCode = true) {
  if (!(await consumeRateLimit("reauth", userId)).allowed) return "Too many attempts. Please try again in 30 minutes.";

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true, mfaEnabled: true } });
  if (!(await verifyPassword(user.passwordHash, String(form.get("password") ?? "")))) {
    return "Your current password is incorrect.";
  }
  if (needsCode && user.mfaEnabled) {
    try {
      if ((await consumeSecondFactor(userId, field(form, "code"))) === "recovery") {
        await audit("RECOVERY_CODE_USED", userId);
      }
    } catch (error) {
      if (!(error instanceof SecondFactorError)) throw error;
      await audit("MFA_FAILED", userId);
      return error.message;
    }
  }
  await resetRateLimit("reauth", userId);
  return null;
}

export async function markReviewed(): Promise<ActionState> {
  const { userId } = await requireUser();
  await audit("ACTIVITY_REVIEWED", userId);
  refresh();
  return { message: "Marked as reviewed." };
}

export async function revokeSessions(_: ActionState, form: FormData): Promise<ActionState> {
  const { userId, id: currentId } = await requireUser();
  const target = field(form, "sessionId"); // empty = every other device

  const { count } = await prisma.session.updateMany({
    // The current session can never be revoked here.
    where: { userId, revokedAt: null, id: target ? { equals: target, not: currentId } : { not: currentId } },
    data: { revokedAt: new Date() },
  });
  if (count) await audit(target ? "SESSION_REVOKED" : "SESSIONS_REVOKED", userId);
  refresh();
  return { message: `${count} session(s) signed out.` };
}

export async function regenerateRecoveryCodes(_: ActionState, form: FormData): Promise<ActionState> {
  const { userId, user } = await requireUser();
  if (!user.mfaEnabled) return { error: "Enable MFA first." };
  const error = await reauthenticate(userId, form);
  if (error) return { error };

  const { codes, rows } = await createRecoveryCodes(userId);
  await prisma.$transaction([
    prisma.recoveryCode.deleteMany({ where: { userId } }),
    prisma.recoveryCode.createMany({ data: rows }),
  ]);
  await audit("RECOVERY_CODES_REGENERATED", userId);
  refresh();
  return { codes };
}

// Replacing the authenticator, step 1. The new secret travels in an encrypted,
// user-bound, 10-minute ticket, so nothing changes until a code from it is verified.
export async function startAuthenticator(_: ActionState, form: FormData): Promise<ActionState> {
  const { userId, user } = await requireUser();
  const error = await reauthenticate(userId, form);
  if (error) return { error };

  const setting = await prisma.mFASetting.findUnique({ where: { userId } });
  const { secret, qrCodeDataUrl } = await generateMFASetup(user.email);
  const ticket = encryptSecret(
    JSON.stringify({ userId, secret, old: setting?.encryptedSecret ?? "", expires: Date.now() + 10 * 60 * 1000 }),
  );
  return { qr: qrCodeDataUrl, secret, ticket };
}

export async function confirmAuthenticator(_: ActionState, form: FormData): Promise<ActionState> {
  const { userId, id: currentId } = await requireUser();
  if (!(await consumeRateLimit("mfa-replace", userId)).allowed) return { error: "Too many attempts. Please try again later." };

  let ticket: { userId: string; secret: string; old: string; expires: number };
  try {
    ticket = JSON.parse(decryptSecret(field(form, "ticket")));
  } catch {
    return { error: "This setup is invalid. Reload the page and start again." };
  }
  if (ticket.userId !== userId || ticket.expires < Date.now()) {
    return { error: "This setup has expired. Reload the page and start again." };
  }

  const result = await verifyMFACodeWithStep(ticket.secret, field(form, "code"));
  if (!result.valid || result.timeStep === undefined) return { error: "Invalid authentication code." };

  const { codes, rows } = await createRecoveryCodes(userId);
  const replaced = await prisma.$transaction(async (tx) => {
    const data = { encryptedSecret: encryptSecret(ticket.secret), confirmedAt: new Date(), lastUsedTotpStep: BigInt(result.timeStep!) };
    if (!ticket.old) {
      // First enrolment: the updateMany guard makes the ticket single-use.
      const first = await tx.user.updateMany({ where: { id: userId, mfaEnabled: false }, data: { mfaEnabled: true } });
      if (first.count !== 1) return false;
      await tx.mFASetting.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    }
    const updated = !ticket.old ? { count: 1 } : await tx.mFASetting.updateMany({
      where: { userId, encryptedSecret: ticket.old }, // a ticket works once
      data,
    });
    if (updated.count !== 1) return false;

    await tx.recoveryCode.deleteMany({ where: { userId } });
    await tx.recoveryCode.createMany({ data: rows });
    await tx.session.updateMany({ where: { userId, id: { not: currentId }, revokedAt: null }, data: { revokedAt: new Date() } });
    return true;
  });
  if (!replaced) return { error: "Your authenticator changed already. Reload the page." };

  await resetRateLimit("mfa-replace", userId);
  await audit("AUTHENTICATOR_REPLACED", userId);
  return { codes };
}

async function usernameProblem(value: string, userId: string) {
  const parsed = usernameSchema.safeParse(value);
  if (!parsed.success) return parsed.error.issues[0].message;

  const username = { equals: parsed.data, mode: "insensitive" as const };
  const taken =
    (await prisma.user.findFirst({ where: { username, id: { not: userId } }, select: { id: true } })) ??
    (await prisma.pendingRegistration.findFirst({ where: { username, expiresAt: { gt: new Date() } }, select: { id: true } }));
  return taken ? "Username already taken." : null;
}

export async function checkUsername(value: string) {
  const { userId } = await requireUser();
  return usernameProblem(value, userId);
}

export async function changeUsername(_: ActionState, form: FormData): Promise<ActionState> {
  const { userId } = await requireUser();
  const username = field(form, "username");
  const error = (await usernameProblem(username, userId)) ?? (await reauthenticate(userId, form, false));
  if (error) return { error };

  try {
    await prisma.user.update({ where: { id: userId }, data: { username } });
  } catch {
    return { error: "Username already taken." }; // lost a race; the database enforces uniqueness
  }
  await audit("USERNAME_CHANGED", userId);
  refresh();
  return { message: "Username updated." };
}
