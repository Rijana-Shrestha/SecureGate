"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import ImageCaptcha from "@/components/captcha/ImageCaptcha";
import NewPasswordFields, {
  meetsPasswordRules,
} from "@/components/NewPasswordFields";

type RegistrationResponse = {
  message?: string;
  error?: string;
  emailSent?: boolean;
  pendingRegistration?: {
    email: string;
  };
  details?: Record<string, string[]>;
};

export default function RegisterPage() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [captchaSelection, setCaptchaSelection] = useState<{
    token: string;
    selectedImageIds: string[];
  } | null>(null);

  const [captchaKey, setCaptchaKey] = useState(0);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!meetsPasswordRules(password, [username, email])) {
      setError("Please meet all password requirements.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!captchaSelection) {
      setError("Please complete the CAPTCHA selection.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username,
          email,
          password,
          captcha: captchaSelection,
        }),
      });

      const result: RegistrationResponse = await response.json();

      if (!response.ok) {
        const validationMessages = result.details
          ? Object.values(result.details).flat().join(" ")
          : "";

        setError(
          validationMessages ||
            result.error ||
            "Registration failed. Please try again.",
        );

        setCaptchaSelection(null);
        setCaptchaKey((current) => current + 1);
        return;
      }

      const verificationEmail = result.pendingRegistration?.email || email;

      setPassword("");
      setConfirmPassword("");
      setCaptchaSelection(null);

      router.replace(
        `/verify-email?email=${encodeURIComponent(
          verificationEmail,
        )}&emailSent=${result.emailSent === true ? "true" : "false"}`,
      );
    } catch {
      setError("Unable to connect to the server. Please try again.");
      setCaptchaSelection(null);
      setCaptchaKey((current) => current + 1);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 lg:grid lg:h-screen lg:grid-cols-2 lg:overflow-hidden">
      {/* Left information panel */}
      <section className="relative flex flex-col justify-start overflow-hidden bg-[#102B50] px-8 py-12 text-white sm:px-14 lg:h-screen lg:px-16 lg:py-10">
        <Link
          href="/"
          className="absolute left-8 top-8 flex items-center gap-2 sm:left-14 lg:left-16"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500 text-lg font-bold">
            S
          </span>
          <span className="text-xl font-bold">SecureGate</span>
        </Link>

        <div className="relative mx-auto mt-16 max-w-lg lg:mt-12">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-300">
            Secure authentication
          </p>

          <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-5xl">
            Your security
            <span className="block text-blue-300">starts here.</span>
          </h1>

          <p className="mt-6 max-w-md leading-7 text-blue-100">
            Create your account with multiple layers of protection designed to
            keep your information secure.
          </p>

          <div className="my-8 flex justify-center lg:my-6">
            <div className="flex h-44 w-44 items-center justify-center rounded-full border border-blue-400/30 bg-blue-400/10 lg:h-40 lg:w-40">
              <span className="text-8xl lg:text-7xl">🛡️</span>
            </div>
          </div>

          <div className="space-y-4 lg:space-y-3">
            {[
              ["Strong password protection", "Argon2id password hashing"],
              ["Human verification", "Image-selection CAPTCHA"],
              [
                "Extra account protection",
                "Mandatory multi-factor authentication",
              ],
            ].map(([title, description]) => (
              <div key={title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-400/20 text-sm text-blue-200">
                  ✓
                </span>

                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-xs text-blue-200">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-8 text-xs text-blue-300 lg:mt-6">
          Built with security in mind.
        </p>
      </section>

      {/* Right registration panel */}
      <section className="flex items-start justify-center px-5 py-8 sm:px-10 lg:h-screen lg:overflow-y-auto lg:overscroll-y-contain lg:px-12">
        <div className="w-full max-w-2xl">
          {/* Back to home */}
          <Link
            href="/"
            className="mb-5 inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 transition hover:border-blue-200 hover:bg-blue-100"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M19 12H5" />
              <path d="m12 19-7-7 7-7" />
            </svg>
            Back to Home
          </Link>

          <div className="mb-5">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Create your account
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              Enter your details to get started with SecureGate.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Username and email */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Username
                </label>

                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={30}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="Enter username"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Email address
                </label>

                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <NewPasswordFields
              password={password}
              confirm={confirmPassword}
              onPassword={setPassword}
              onConfirm={setConfirmPassword}
              identity={[username, email]}
              disabled={isSubmitting}
              className="grid items-start gap-3 sm:grid-cols-2"
            />

            {/* Image CAPTCHA */}
            <div className="border-t border-slate-200 pt-3">
              <ImageCaptcha
                key={captchaKey}
                disabled={isSubmitting}
                onSubmit={(data) => {
                  setCaptchaSelection(data);
                  setError("");
                }}
              />

              {captchaSelection && (
                <p className="mt-1.5 text-xs font-medium text-blue-700">
                  CAPTCHA selection received.
                </p>
              )}
            </div>

            {/* Error message */}
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={
                isSubmitting ||
                !meetsPasswordRules(password, [username, email]) ||
                password !== confirmPassword ||
                !captchaSelection
              }
              className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Creating account..." : "Create account"}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              Log in
            </Link>
          </p>

          <p className="mt-3 text-center text-xs text-slate-400">
            Your security and privacy matter to us.
          </p>
        </div>
      </section>
    </main>
  );
}
