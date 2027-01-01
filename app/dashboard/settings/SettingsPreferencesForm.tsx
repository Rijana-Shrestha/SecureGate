"use client";

import {
  useActionState,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { savePreferences } from "./actions";
import type { PreferenceState } from "./actions";

const selectClass =
  "block w-full appearance-none rounded-lg border border-slate-300 bg-white px-3 py-2 pr-12 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200";

function SelectField({
  children,
  disabled,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <div className="relative mt-1">
      <select {...props} disabled={disabled} className={selectClass}>
        {children}
      </select>
      {!disabled && (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
        >
          <path
            d="m6 8 4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}

export default function SettingsPreferencesForm({
  timeZone,
  detectedTimeZone,
  dateFormat,
  timeFormat,
  timeZones,
}: {
  timeZone: string | null;
  detectedTimeZone: string;
  dateFormat: string;
  timeFormat: string;
  timeZones: string[];
}) {
  const [state, submit, pending] = useActionState<PreferenceState, FormData>(
    savePreferences,
    {},
  );

  return (
    <form action={submit}>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-sans text-base font-semibold text-slate-900">
          Language and regional preferences
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Choose how dates and times appear throughout your dashboard.
        </p>

        <div
          key={`${timeZone ?? ""}:${dateFormat}:${timeFormat}`}
          className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2"
        >
          <div>
            <label
              className="block text-sm font-medium text-slate-700"
              htmlFor="language"
            >
              Language
            </label>
            <SelectField id="language" disabled value="en">
              <option value="en">English</option>
            </SelectField>
            <p className="mt-1 text-xs text-slate-500">
              Additional languages aren’t available yet.
            </p>
          </div>
          <div>
            <label
              className="block text-sm font-medium text-slate-700"
              htmlFor="timeZone"
            >
              Time zone
            </label>
            <SelectField
              id="timeZone"
              name="timeZone"
              defaultValue={timeZone ?? ""}
            >
              <option value="">Automatic ({detectedTimeZone})</option>
              {timeZones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </SelectField>
          </div>
          <div>
            <label
              className="block text-sm font-medium text-slate-700"
              htmlFor="dateFormat"
            >
              Date format
            </label>
            <SelectField
              id="dateFormat"
              name="dateFormat"
              defaultValue={dateFormat}
            >
              <option value="DD MMM YYYY">DD MMM YYYY — 30 Dec 2026</option>
              <option value="DD/MM/YYYY">DD/MM/YYYY — 30/12/2026</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY — 12/30/2026</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD — 2026-12-30</option>
            </SelectField>
          </div>
          <div>
            <label
              className="block text-sm font-medium text-slate-700"
              htmlFor="timeFormat"
            >
              Time format
            </label>
            <SelectField
              id="timeFormat"
              name="timeFormat"
              defaultValue={timeFormat}
            >
              <option value="12H">12-hour — e.g. 5:30 PM</option>
              <option value="24H">24-hour — e.g. 17:30</option>
            </SelectField>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div aria-live="polite">
            {state.error && (
              <p role="alert" className="text-sm text-red-600">
                {state.error}
              </p>
            )}
            {state.message && (
              <p role="status" className="text-sm text-green-700">
                {state.message}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save preferences"}
          </button>
        </div>
      </section>
    </form>
  );
}
