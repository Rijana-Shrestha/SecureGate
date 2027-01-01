import { zxcvbn, zxcvbnOptions } from "@zxcvbn-ts/core";
import * as common from "@zxcvbn-ts/language-common";
import * as en from "@zxcvbn-ts/language-en";
import { isCommonPassword } from "./common-passwords";

zxcvbnOptions.setOptions({
  dictionary: { ...common.dictionary, ...en.dictionary },
  graphs: common.adjacencyGraphs,
});

// Blocks name parts too: "rijanashrestha" also blocks "Rijan...".
export function containsIdentity(password: string, inputs: string[]) {
  const p = password.toLowerCase();
  return inputs
    .flatMap((v) =>
      v
        .toLowerCase()
        .split("@")[0]
        .split(/[^a-z0-9]+/),
    )
    .filter((part) => part.length >= 3)
    .some((part) => p.includes(part.length >= 5 ? part.slice(0, 5) : part));
}

export type PasswordStrength = {
  score: number;
  label: string;
  feedback: string[];
  bits: number;
};

// The only place the password rules are defined (UI and server both use it).
export const passwordRules = [
  { message: "Use at least 15 characters. A few unrelated words work well.", test: (p: string) => p.length >= 15 },
  { message: "This password is easy to guess. Please try another strong password.",
    test: (p: string) => p.length > 0 && !isCommonPassword(p) && zxcvbn(p.slice(0, 128)).score >= 3 },
];

export function evaluatePasswordStrength(
  password: string,
  inputs: string[] = [],
): PasswordStrength {
  const failed = passwordRules.filter((rule) => !rule.test(password));
  const personal = containsIdentity(password, inputs);
  const guess =
    typeof window === "undefined"
      ? { score: 0, feedback: { suggestions: [] as string[] } }
      : zxcvbn(password.slice(0, 128), inputs.filter(Boolean));
  let score = !failed.length && !personal ? 5 : Math.min(guess.score + 1, 4);
  if (!password) score = 0;

  const label =
    score === 5
      ? "Strong"
      : score >= 3
        ? "Moderate"
        : score >= 1
          ? "Weak"
          : "Very Weak";

  let bits = 0;
  const feedback = failed.map((rule) => rule.message);
  if (personal) feedback.push("Do not include your username or email.");
  if ("guessesLog10" in guess && password) bits = Math.round(guess.guessesLog10 * Math.log2(10));

  return { score, label, feedback, bits };
}

// Shared password strength colours across SecureGate.
export function getPasswordStrengthColors(score: number) {
  if (score <= 2) {
    return {
      bar: "bg-red-500",
      text: "text-red-600",
    };
  }

  if (score <= 4) {
    return {
      bar: "bg-amber-500",
      text: "text-amber-600",
    };
  }

  return {
    bar: "bg-green-500",
    text: "text-green-600",
  };
}

// Random password from the browser's cryptographic generator. Look-alike characters are left out.
const CHARSETS = [
  "ABCDEFGHJKLMNPQRSTUVWXYZ",
  "abcdefghijkmnpqrstuvwxyz",
  "23456789",
  "!@#$%^&*-_=+?",
];

export function estimateGeneratedPasswordBits(length: number) {
  return Math.round(length * Math.log2(CHARSETS.join("").length));
}

function randomIndex(max: number) {
  const limit = 2 ** 32 - (2 ** 32 % max); // rejection sampling avoids modulo bias
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % max;
}

export function generateStrongPassword(inputs: string[] = [], length = 18) {
  const all = CHARSETS.join("");
  for (;;) {
    const password = Array.from({ length }, () => all[randomIndex(all.length)]).join("");
    if (
      passwordRules.every((rule) => rule.test(password)) &&
      !containsIdentity(password, inputs)
    ) {
      return password;
    }
  }
}
