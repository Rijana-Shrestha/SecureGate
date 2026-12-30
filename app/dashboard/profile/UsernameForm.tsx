"use client";

import { useEffect, useState } from "react";
import PasswordInput, { inputClass } from "@/components/PasswordInput";
import { changeUsername, checkUsername } from "../actions";
import ActionForm from "../ActionForm";

export default function UsernameForm() {
  const [name, setName] = useState("");
  const [checked, setChecked] = useState<{ name: string; problem: string | null }>();

  // Live availability check, after the user pauses typing.
  useEffect(() => {
    if (!name) return;
    const timer = setTimeout(async () => setChecked({ name, problem: await checkUsername(name) }), 400);
    return () => clearTimeout(timer);
  }, [name]);

  const result = checked?.name === name ? checked : undefined;

  return (
    <ActionForm action={changeUsername} label="Save username" className="max-w-sm space-y-3">
      <input name="username" required minLength={3} maxLength={30} value={name} onChange={(e) => setName(e.target.value)}
        placeholder="New username" aria-label="New username" className={inputClass} />
      {result && (
        <p className={`text-xs font-medium ${result.problem ? "text-red-600" : "text-green-700"}`}>
          {result.problem ?? "✓ Username available."}
        </p>
      )}
      <PasswordInput name="password" label="Current password" required autoComplete="current-password" />
    </ActionForm>
  );
}
