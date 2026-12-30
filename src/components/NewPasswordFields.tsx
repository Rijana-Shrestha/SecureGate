"use client";

import { useState } from "react";
import PasswordInput from "./PasswordInput";
import {
  evaluatePasswordStrength,
  generateStrongPassword,
  getPasswordStrengthColors,
  passwordRules,
} from "@/lib/security/password-strength";

export const meetsPasswordRules = (password: string, identity: string[] = []) =>
  evaluatePasswordStrength(password, identity).score === 5;

type Props = {
  password: string;
  confirm: string;
  onPassword: (value: string) => void;
  onConfirm: (value: string) => void;
  identity?: string[];
  disabled?: boolean;
  label?: string;
  className?: string;
};

// New password + confirmation, strength meter and strong-password suggestion.
export default function NewPasswordFields({
  password,
  confirm,
  onPassword,
  onConfirm,
  identity = [],
  disabled,
  label = "Password",
  className = "space-y-4",
}: Props) {
  const [visible, setVisible] = useState(false);
  const [suggested, setSuggested] = useState(false);
  const [copied, setCopied] = useState(false);

  const strength = evaluatePasswordStrength(password, identity);
  const colors = getPasswordStrengthColors(strength.score);
  const match = password === confirm;
  const shared = {
    visible,
    onToggle: () => setVisible(!visible),
    disabled,
    required: true,
    maxLength: 128,
    autoComplete: "new-password",
  };

  function suggest() {
    const value = generateStrongPassword(identity);
    onPassword(value);
    onConfirm(value);
    setVisible(true);
    setSuggested(true);
    setCopied(false);
  }

  return (
    <div className={className}>
      <div>
        <PasswordInput
          {...shared}
          label={label}
          minLength={12}
          value={password}
          placeholder="Create password"
          onChange={(e) => {
            onPassword(e.target.value);
            setSuggested(false);
          }}
        />

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
          <button
            type="button"
            onClick={suggest}
            disabled={disabled}
            className="text-blue-700 hover:underline disabled:opacity-50"
          >
            Suggest strong password
          </button>
          {suggested && (
            <button
              type="button"
              className="text-slate-600 hover:underline"
              onClick={() =>
                navigator.clipboard.writeText(password).then(
                  () => setCopied(true),
                  () => {},
                )
              }
            >
              {copied ? "Copied ✓" : "Copy"}
            </button>
          )}
        </div>
        {suggested && (
          <p className="mt-1 text-xs text-amber-700">
            Save it in a password manager before you continue.
          </p>
        )}

        {password && (
          <div className="mt-2.5 space-y-2" aria-live="polite">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Password strength</span>
              <span className={`font-semibold ${colors.text}`}>
                {strength.label}
              </span>
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((level) => (
                <div
                  key={level}
                  className={`h-1.5 flex-1 rounded-full ${strength.score >= level ? colors.bar : "bg-slate-200"}`}
                />
              ))}
            </div>
            <ul className="grid gap-x-3 gap-y-1.5 pt-1 text-xs sm:grid-cols-2">
              {passwordRules.map((rule) => {
                const passed = rule.test(password);
                return (
                  <li
                    key={rule.label}
                    className={`flex gap-1.5 ${passed ? "text-green-700" : "text-slate-500"}`}
                  >
                    <span>{passed ? "✓" : "○"}</span>
                    {rule.label}
                  </li>
                );
              })}
            </ul>
            {strength.score < 5 &&
              passwordRules.every((rule) => rule.test(password)) && (
                <p className="text-xs text-red-600">
                  {strength.feedback.join(" ")}
                </p>
              )}
          </div>
        )}
      </div>

      <div>
        <PasswordInput
          {...shared}
          label="Confirm password"
          value={confirm}
          placeholder="Re-enter password"
          aria-invalid={!!confirm && !match}
          onChange={(e) => onConfirm(e.target.value)}
        />
        {confirm && (
          <p
            className={`mt-2 text-xs font-medium ${match ? "text-green-700" : "text-red-600"}`}
          >
            {match ? "✓ Passwords match." : "✕ Passwords do not match."}
          </p>
        )}
      </div>
    </div>
  );
}
