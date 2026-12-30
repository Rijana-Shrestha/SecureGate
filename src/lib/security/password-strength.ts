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
};

// The only place the password rules are defined (UI and server both use it).
export const passwordRules = [
  {
    label: "At least 12 characters",
    message: "Password must contain at least 12 characters.",
    test: (p: string) => p.length >= 12,
  },
  {
    label: "One uppercase letter (A-Z)",
    message: "Password must contain at least one uppercase letter.",
    test: (p: string) => /[A-Z]/.test(p),
  },
  {
    label: "One lowercase letter (a-z)",
    message: "Password must contain at least one lowercase letter.",
    test: (p: string) => /[a-z]/.test(p),
  },
  {
    label: "One number (0-9)",
    message: "Password must contain at least one number.",
    test: (p: string) => /[0-9]/.test(p),
  },
  {
    label: "One special character (!@#$...)",
    message: "Password must contain at least one special character.",
    test: (p: string) => /[^A-Za-z0-9]/.test(p),
  },
  {
    label: "Hard to guess (no common words or patterns)",
    message: "This password is easy to guess. Try several unrelated words.",
    test: (p: string) =>
      p.length >= 12 &&
      !isCommonPassword(p) &&
      zxcvbn(p.slice(0, 128)).score >= 4,
  },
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
  const lengthCap = password.length < 12 ? 2 : password.length < 14 ? 4 : 5;
  let score = Math.min(
    guess.score + 1,
    lengthCap,
    passwordRules.length - failed.length,
  );
  if (personal || isCommonPassword(password)) score = Math.min(score, 2);
  if (!password) score = 0;

  const label =
    score === 5
      ? "Strong"
      : score >= 3
        ? "Moderate"
        : score >= 1
          ? "Weak"
          : "Very Weak";

  const feedback = failed.map((rule) => rule.message);
  if (personal) feedback.push("Do not include your username or email.");
  feedback.push(...guess.feedback.suggestions);

  return { score, label, feedback };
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
