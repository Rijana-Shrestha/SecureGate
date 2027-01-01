"use client";

import { useActionState } from "react";
import { inputClass } from "@/components/PasswordInput";
import { confirmAuthenticator, startAuthenticator } from "../actions";
import { ReauthFields, RecoveryCodeList, Submit } from "../ActionForm";

export default function ReplaceAuthenticator({ enrolled }: { enrolled: boolean }) {
  const [setup, start, starting] = useActionState(startAuthenticator, {});
  const [result, confirm, confirming] = useActionState(confirmAuthenticator, {});

  if (result.codes) return <RecoveryCodeList codes={result.codes} />;

  if (!setup.ticket) {
    return (
      <form action={start} className="max-w-sm space-y-3">
        <ReauthFields code={enrolled} />
        {setup.error && <p role="alert" className="text-sm text-red-600">{setup.error}</p>}
        <Submit pending={starting}>Continue</Submit>
      </form>
    );
  }

  return (
    <form action={confirm} className="max-w-sm space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="New authenticator QR code" className="h-52 w-52" />
      <p className="text-sm text-slate-600">
        Scan the code, or enter this setup key manually: <code className="break-all font-semibold">{setup.secret}</code>
      </p>
      <input type="hidden" name="ticket" value={setup.ticket} />
      <input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code"
        placeholder="6-digit code from the new entry" aria-label="New authenticator code" className={inputClass} />
      {result.error && <p role="alert" className="text-sm text-red-600">{result.error}</p>}
      <Submit pending={confirming}>Verify and activate</Submit>
    </form>
  );
}
