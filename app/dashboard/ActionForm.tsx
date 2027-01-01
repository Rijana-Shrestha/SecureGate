"use client";

import { useActionState, type ReactNode } from "react";
import PasswordInput, { inputClass } from "@/components/PasswordInput";
import type { ActionState } from "./actions";

export function Submit({ pending, children, danger }: { pending: boolean; children: ReactNode; danger?: boolean }) {
  return (
    <button disabled={pending}
      className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-blue-700 hover:bg-blue-800"}`}>
      {pending ? "Please wait…" : children}
    </button>
  );
}

// Password plus a second factor, required before sensitive changes.
export function ReauthFields({ code = true }: { code?: boolean }) {
  return (
    <>
      <PasswordInput name="password" label="Current password" required autoComplete="current-password" />
      {code && <input name="code" required maxLength={19} autoComplete="one-time-code" aria-label="Authenticator or recovery code"
        placeholder="Authenticator code or recovery code" className={inputClass} />}
    </>
  );
}

export function RecoveryCodeList({ codes }: { codes: string[] }) {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="mb-3 font-semibold">Done. Save these new recovery codes now; they will not be shown again.</p>
      <div className="grid gap-2 font-mono sm:grid-cols-2">
        {codes.map((code) => <span key={code} className="rounded bg-white p-2 text-center">{code}</span>)}
      </div>
      <button type="button" className="mt-3 font-semibold underline"
        onClick={() => navigator.clipboard.writeText(codes.join("\n")).catch(() => {})}>
        Copy codes
      </button>
    </div>
  );
}

export default function ActionForm({
  action, label, children, danger, className = "mt-3 space-y-3",
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  label: string;
  children?: ReactNode;
  danger?: boolean;
  className?: string;
}) {
  const [state, submit, pending] = useActionState(action, {});

  return (
    <form action={submit} className={className}>
      {children}
      {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-green-700">{state.message}</p>}
      {state.codes ? <RecoveryCodeList codes={state.codes} /> : <Submit pending={pending} danger={danger}>{label}</Submit>}
    </form>
  );
}
