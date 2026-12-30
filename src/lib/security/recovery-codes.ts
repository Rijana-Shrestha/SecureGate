import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const hashRecoveryCode = (code: string) =>
  createHash("sha256").update(code.replace(/-/g, "").toUpperCase()).digest("hex");

// Ten unpredictable codes; only the hashes are ever stored.
export function createRecoveryCodes(userId: string) {
  const codes = Array.from({ length: 10 }, () =>
    randomBytes(8).toString("hex").toUpperCase().match(/.{4}/g)!.join("-"),
  );
  return { codes, rows: codes.map((code) => ({ userId, codeHash: hashRecoveryCode(code) })) };
}
