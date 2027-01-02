import "server-only";
import { createHash } from "node:crypto";

export const BREACHED_MESSAGE =
  "This password has appeared in a data breach. Please choose another one.";

// Have I Been Pwned range API: only 5 characters of the SHA-1 hash leave the server.
export async function isBreached(password: string) {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  try {
    const res = await fetch(
      `https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`,
      { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(3000) },
    );
    if (!res.ok) return false;
    return (await res.text()).split("\n").some((line) => {
      const [suffix, count] = line.trim().split(":");
      return suffix === hash.slice(5) && Number(count) > 0;
    });
  } catch {
    return false; // an outage must not lock everyone out; checked again at the next login
  }
}
