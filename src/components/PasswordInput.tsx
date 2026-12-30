"use client";

import { useState, type InputHTMLAttributes } from "react";

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
      {open ? (
        <>
          <path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.3 4.2 9.5 7-.5 1.2-1.4 2.5-2.6 3.6M6.2 6.2C4.3 7.4 3 9.3 2.5 12c1.2 2.8 4.5 7 9.5 7 1 0 2-.2 2.9-.5" />
      )}
    </svg>
  );
}

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  /** Pass both to control visibility from outside. */
  visible?: boolean;
  onToggle?: () => void;
};

export default function PasswordInput({ label, visible, onToggle, className = "", ...props }: Props) {
  const [own, setOwn] = useState(false);
  const shown = visible ?? own;

  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <span className="relative mt-1.5 block">
        <input {...props} type={shown ? "text" : "password"} className={`${inputClass} pr-11 font-normal ${className}`} />
        <button
          type="button"
          onClick={onToggle ?? (() => setOwn(!own))}
          disabled={props.disabled}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded text-slate-500 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-300"
        >
          <EyeIcon open={shown} />
        </button>
      </span>
    </label>
  );
}
