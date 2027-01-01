import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const clean = (code: string) => code.replace(/-/g, "").toUpperCase();

// Stored as "salt:hash": a random 16-byte salt per code and a slow, memory-hard KDF.
export async function hashRecoveryCode(code: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(clean(code), salt, 32)).toString("hex")}`;
}

export async function matchesRecoveryCode(code: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false; // old unsalted codes are no longer accepted
  return timingSafeEqual(await derive(clean(code), Buffer.from(salt, "hex"), 32), Buffer.from(hash, "hex"));
}

export async function createRecoveryCodes(userId: string) {
  const codes = Array.from({ length: 10 }, () =>
    randomBytes(8).toString("hex").toUpperCase().match(/.{4}/g)!.join("-"),
  );
  const rows = await Promise.all(codes.map(async (code) => ({ userId, codeHash: await hashRecoveryCode(code) })));
  return { codes, rows };
}
