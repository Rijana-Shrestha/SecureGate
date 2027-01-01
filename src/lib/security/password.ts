import { readFileSync } from "node:fs";
import path from "node:path";
import argon2 from "argon2";
import { z } from "zod";
import { passwordRules } from "./password-strength";

const blocklist = new Set(
  readFileSync(path.join(process.cwd(), "data", "common-passwords.txt"), "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean),
);

export const passwordSchema = z
  .string()
  .max(128, "Password cannot exceed 128 characters.")
  .superRefine((password, ctx) => {
    if (blocklist.has(password.toLowerCase())) {
      ctx.addIssue({ code: "custom", message: "This password is too common. Please try another strong password." });
    }
    for (const rule of passwordRules) {
      if (!rule.test(password)) {
        ctx.addIssue({ code: "custom", message: rule.message });
      }
    }
  });

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  return argon2.verify(passwordHash, password);
}
