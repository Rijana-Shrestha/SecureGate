import "server-only";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "./encryption";
import { verifyMFACodeWithStep } from "./mfa";
import { matchesRecoveryCode } from "./recovery-codes";

export class SecondFactorError extends Error {}

export const isRecoveryCode = (code: string) => /^[A-Fa-f0-9]{16}$/.test(code.replace(/-/g, ""));

// Consumes a TOTP code or a recovery code. Each one works only once.
export async function consumeSecondFactor(
  userId: string,
  code: string,
  db: Pick<typeof prisma, "mFASetting" | "recoveryCode"> = prisma,
): Promise<"totp" | "recovery"> {
  if (isRecoveryCode(code)) {
    let id = "";
    for (const row of await db.recoveryCode.findMany({ where: { userId, usedAt: null } })) {
      if (await matchesRecoveryCode(code, row.codeHash)) id = row.id;
    }
    const used = await db.recoveryCode.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (used.count !== 1) throw new SecondFactorError("Invalid or already used recovery code.");
    return "recovery";
  }

  const setting = await db.mFASetting.findUnique({ where: { userId } });
  if (!setting?.confirmedAt) {
    throw new SecondFactorError("Your account is not ready for authentication.");
  }

  const result = await verifyMFACodeWithStep(decryptSecret(setting.encryptedSecret), code);
  if (!result.valid || result.timeStep === undefined) {
    throw new SecondFactorError("Invalid authentication code.");
  }

  // Atomically accept a TOTP time step only once (replay protection).
  const step = BigInt(result.timeStep);
  const accepted = await db.mFASetting.updateMany({
    where: { userId, OR: [{ lastUsedTotpStep: null }, { lastUsedTotpStep: { lt: step } }] },
    data: { lastUsedTotpStep: step },
  });
  if (accepted.count !== 1) {
    throw new SecondFactorError("This authenticator code has already been used. Please wait for a new code.");
  }
  return "totp";
}
