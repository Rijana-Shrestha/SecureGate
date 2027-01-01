"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";

type LoginResponse = {
  error?: string;
  requiresMFA?: boolean;
  requiresEmailOTP?: boolean;
  emailHint?: string;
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

export default function LoginPage() {
  const router = useRouter();

  const [step, setStep] = useState<"password" | "mfa" | "emailOTP">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [emailHint, setEmailHint] = useState("");
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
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
    setMessage("");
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
      if (result.redirectTo) {
        window.location.assign(result.redirectTo);
        return;
      }

      if (result.requiresEmailOTP) {
        setPassword("");
        setCode("");
        setUseRecovery(false);
        setEmailHint(result.emailHint || "your email address");
        setError("");
        setMessage("");
        setStep("emailOTP");
      } else if (result.requiresMFA) {
        setPassword("");
        setCode("");
        setUseRecovery(false);
        setError("");
        setMessage("");
        setStep("mfa");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSecondFactorVerification(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(
        step === "emailOTP"
          ? "/api/auth/email-otp/verify-login"
          : "/api/auth/mfa/verify-login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ code }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ||
            (step === "emailOTP"
              ? "Email verification failed. Please try again."
              : "MFA verification failed. Please try again."),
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

  async function resendEmailOTP() {
    setError("");
    setMessage("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/email-otp/resend-login", {
        method: "POST",
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to resend the code.");
      }

      setMessage(result.message || "A new sign-in code has been sent.");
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
    setEmailHint("");
    setUseRecovery(false);
    setError("");
    setMessage("");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-900">Welcome back</h1>

          <p className="mt-2 text-sm text-slate-600">
            {step === "password"
              ? "Sign in to your secure SecureGate account."
              : step === "mfa"
                ? "Verify your identity using your authenticator app."
                : `Enter the sign-in code sent to ${emailHint}.`}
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
              <PasswordInput
                id="password"
                label="Password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                aria-invalid={!!error || (retryAfterSeconds ?? 0) > 0}
                aria-describedby={hasLoginNotice ? "password-error" : undefined}
                className={error ? "border-red-500" : ""}
              />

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
          <form onSubmit={handleSecondFactorVerification} className="space-y-5">
            <div>
              <label
                htmlFor="code"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                {step === "emailOTP"
                  ? "Email verification code"
                  : useRecovery
                    ? "Recovery Code"
                    : "Authenticator Code"}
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
                  setMessage("");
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
              {message && (
                <p role="status" className="mt-2 text-sm font-medium text-green-700">
                  {message}
                </p>
              )}
            </div>

            {step === "mfa" ? (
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
            ) : (
              <button
                type="button"
                onClick={resendEmailOTP}
                disabled={isSubmitting}
                className="text-sm font-medium text-blue-600 hover:underline disabled:opacity-50"
              >
                Resend email code
              </button>
            )}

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
              {isSubmitting
                ? "Verifying..."
                : step === "emailOTP"
                  ? "Verify email and sign in"
                  : "Verify and Sign In"}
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
            Don&apos;t have an account?{" "}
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
