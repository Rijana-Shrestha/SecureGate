import argon2 from "argon2";
import { z } from "zod";
import { zxcvbn } from "@zxcvbn-ts/core";
import { isCommonPassword } from "./common-passwords";
import { passwordRules } from "./password-strength";

export const passwordSchema = z
  .string()
  .max(128, "Password cannot exceed 128 characters.")
  .superRefine((password, ctx) => {
    for (const rule of passwordRules) {
      if (!rule.test(password)) {
        ctx.addIssue({ code: "custom", message: rule.message });
      }
    }
  })
  .refine(
    (password) => !isCommonPassword(password),
    "This password is too common. Please choose a stronger password.",
  )
  .refine(
    (password) => zxcvbn(password.slice(0, 128)).score >= 3,
    "This password is easy to guess. Try several unrelated words.",
  );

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
