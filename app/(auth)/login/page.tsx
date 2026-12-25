"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type LoginResponse = {
  error?: string;
  requiresMFA?: boolean;
  registrationPending?: boolean;
  redirectTo?: string;
  retryAfterSeconds?: number;
};

function formatRemainingTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];

  if (minutes > 0) {
    parts.push(`${minutes} minute${minutes === 1 ? "" : "s"}`);
  }
  if (seconds > 0 || minutes === 0) {
    parts.push(`${seconds} second${seconds === 1 ? "" : "s"}`);
  }

  return parts.join(" and ");
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    // Open eye: password is visible
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    // Crossed-out eye: password is hidden
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2 2 0 002.8 2.8" />
      <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.3 4.2 9.5 7-.5 1.2-1.4 2.5-2.6 3.6" />
      <path d="M6.2 6.2C4.3 7.4 3 9.3 2.5 12c1.2 2.8 4.5 7 9.5 7 1 0 2-.2 2.9-.5" />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();

  const [step, setStep] = useState<"password" | "mfa">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<number | null>(
    null,
  );
  const [lockoutDeadline, setLockoutDeadline] = useState<number | null>(null);

  useEffect(() => {
    if (lockoutDeadline === null) return;

    const timer = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((lockoutDeadline - Date.now()) / 1000),
      );
      setRetryAfterSeconds(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [lockoutDeadline]);

  const hasLoginNotice = Boolean(error) || retryAfterSeconds !== null;
  const loginNotice =
    retryAfterSeconds === 0
      ? "The lockout period has ended. You can try again now."
      : retryAfterSeconds !== null
        ? `${error || "Too many unsuccessful login attempts."} Please try again in ${formatRemainingTime(retryAfterSeconds)}.`
        : error;

  async function handlePasswordLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (retryAfterSeconds === 0) {
      setRetryAfterSeconds(null);
      setLockoutDeadline(null);
    }
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ identifier, password }),
      });

      const result: LoginResponse = await response.json();

      if (!response.ok) {
        if (
          typeof result.retryAfterSeconds === "number" &&
          result.retryAfterSeconds > 0
        ) {
          setRetryAfterSeconds(result.retryAfterSeconds);
          setLockoutDeadline(Date.now() + result.retryAfterSeconds * 1000);
        } else {
          setRetryAfterSeconds(null);
          setLockoutDeadline(null);
        }
        throw new Error(result.error || "Unable to sign in. Please try again.");
      }

      setRetryAfterSeconds(null);
      setLockoutDeadline(null);

      // Resume an unfinished registration.
      if (result.registrationPending && result.redirectTo) {
        setPassword("");
        router.replace(result.redirectTo);
        router.refresh();
        return;
      }

      // Continue normal login for an existing account.
      if (result.requiresMFA) {
        setPassword("");
        setError("");
        setStep("mfa");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleMFAVerification(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/mfa/verify-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "MFA verification failed. Please try again.",
        );
      }

      if (result.authenticated) {
        router.replace("/dashboard");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function goBack() {
    setStep("password");
    setPassword("");
    setCode("");
    setError("");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-900">Welcome back</h1>

          <p className="mt-2 text-sm text-slate-600">
            {step === "password"
              ? "Sign in to your secure SecureGate account."
              : "Verify your identity using your authenticator app."}
          </p>
        </div>

        {step === "password" ? (
          <form onSubmit={handlePasswordLogin} className="space-y-5">
            <div>
              <label
                htmlFor="identifier"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Username or Email
              </label>

              <input
                id="identifier"
                type="text"
                value={identifier}
                onChange={(event) => {
                  setIdentifier(event.target.value);
                  setError("");
                  setRetryAfterSeconds(null);
                  setLockoutDeadline(null);
                }}
                placeholder="Enter your username or email"
                required
                autoComplete="username"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Password
              </label>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  aria-invalid={
                    !!error ||
                    (retryAfterSeconds !== null && retryAfterSeconds > 0)
                  }
                  aria-describedby={
                    hasLoginNotice ? "password-error" : undefined
                  }
                  className={`w-full rounded-lg border px-4 py-3 pr-20 outline-none focus:border-blue-600 ${
                    error ? "border-red-500" : "border-slate-300"
                  }`}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded text-slate-500 transition hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-300"
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>

              {hasLoginNotice && (
                <p
                  id="password-error"
                  role="alert"
                  className="mt-2 text-sm font-medium text-red-600"
                >
                  {loginNotice}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-sm font-semibold text-blue-700 hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                (retryAfterSeconds !== null && retryAfterSeconds > 0)
              }
              className="w-full rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {isSubmitting ? "Signing in..." : "Continue"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleMFAVerification} className="space-y-5">
            <div>
              <label
                htmlFor="code"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                {useRecovery ? "Recovery Code" : "Authenticator Code"}
              </label>

              <input
                id="code"
                type="text"
                inputMode={useRecovery ? "text" : "numeric"}
                autoComplete="one-time-code"
                maxLength={useRecovery ? 19 : 6}
                pattern={useRecovery ? undefined : "[0-9]{6}"}
                value={code}
                onChange={(event) => {
                  const value = event.target.value;
                  setCode(
                    useRecovery
                      ? value.toUpperCase().replace(/[^A-F0-9-]/g, "")
                      : value.replace(/\D/g, ""),
                  );
                  setError("");
                }}
                placeholder={
                  useRecovery ? "XXXX-XXXX-XXXX-XXXX" : "Enter 6-digit code"
                }
                required
                aria-invalid={!!error}
                aria-describedby={error ? "mfa-error" : undefined}
                className={`w-full rounded-lg border px-4 py-3 text-center text-xl tracking-[0.5em] outline-none focus:border-blue-600 ${
                  error ? "border-red-500" : "border-slate-300"
                }`}
              />

              {error && (
                <p
                  id="mfa-error"
                  role="alert"
                  className="mt-2 text-sm font-medium text-red-600"
                >
                  {error}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setUseRecovery(!useRecovery);
                setCode("");
              }}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              {useRecovery
                ? "Use authenticator code instead"
                : "Lost your phone? Use a recovery code"}
            </button>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                (useRecovery
                  ? code.replace(/-/g, "").length !== 16
                  : code.length !== 6)
              }
              className="w-full rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {isSubmitting ? "Verifying..." : "Verify and Sign In"}
            </button>

            <button
              type="button"
              onClick={goBack}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to Login
            </button>
          </form>
        )}

        {step === "password" && (
          <p className="mt-6 text-center text-sm text-slate-600">
            Don't have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-blue-700 hover:underline"
            >
              Create Account
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}
