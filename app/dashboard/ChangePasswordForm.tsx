"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/PasswordInput";
import NewPasswordFields, { meetsPasswordRules } from "@/components/NewPasswordFields";

const EMPTY = { current: "", next: "", confirm: "" };

export default function ChangePasswordForm({ identity }: { identity: string[] }) {
  const router = useRouter();
  const [values, setValues] = useState(EMPTY);
  const [status, setStatus] = useState<{ ok?: boolean; text: string }>({ text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setStatus({ text: "" });
  };
  const ready = !!values.current && values.next === values.confirm && meetsPasswordRules(values.next, identity);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: values.current, newPassword: values.next }),
      });
      const result = await response.json();
      setStatus({ ok: response.ok, text: result.message || "Unable to change password." });
      if (response.ok) {
        setValues(EMPTY);
        router.refresh();
      }
    } catch {
      setStatus({ text: "Something went wrong. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PasswordInput label="Current password" required autoComplete="current-password"
        value={values.current} onChange={(e) => set("current")(e.target.value)} />
      <NewPasswordFields label="New password" identity={identity}
        password={values.next} confirm={values.confirm} onPassword={set("next")} onConfirm={set("confirm")} />
      {status.text && (
        <p role={status.ok ? "status" : "alert"} className={`rounded-lg p-3 text-sm ${status.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {status.text}
        </p>
      )}
      <button type="submit" disabled={isSubmitting || !ready}
        className="w-full rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
        {isSubmitting ? "Updating password..." : "Update password"}
      </button>
    </form>
  );
}
