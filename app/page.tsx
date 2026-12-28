import Link from "next/link";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/security/session";
import { getSessionToken } from "@/lib/security/cookies";

const features = [
  {
    number: "01",
    title: "Strong Password Protection",
    description:
      "Protect accounts with secure Argon2id password hashing and intelligent password strength evaluation.",
    icon: "🔐",
  },
  {
    number: "02",
    title: "Image CAPTCHA Verification",
    description:
      "Help prevent automated registrations through an interactive image-selection security challenge.",
    icon: "🧩",
  },
  {
    number: "03",
    title: "Multi-Factor Authentication",
    description:
      "Add another layer of account protection using authenticator-based verification and account recovery.",
    icon: "🛡️",
  },
];

export const instant = false;

export default async function Home() {
  // Check whether the visitor already has a session.
  const token = await getSessionToken();

  if (token) {
    const session = await getSession(token);

    // Redirect only fully authenticated, active accounts.
    if (
      session &&
      session.user.emailVerifiedAt &&
      session.user.mfaEnabled &&
      session.user.accountStatus === "ACTIVE" &&
      session.mfaVerifiedAt
    ) {
      redirect("/dashboard");
    }
  }

  return (
    <main className="home min-h-screen bg-white font-sans text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur-md">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-900 text-xl font-bold text-white shadow-sm">
              S
            </span>
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              SecureGate
            </span>
          </Link>

          <div className="flex items-center gap-5 sm:gap-8">
            <Link
              href="/login"
              className="text-base font-semibold text-slate-800 transition-colors hover:text-blue-700 hover:font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
            >
              Log in
            </Link>

            <Link
              href="/register"
              className="rounded-xl bg-blue-700 px-5 py-3 text-base font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-blue-900 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
            >
              Get started
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero section */}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-16 lg:grid-cols-2 lg:px-8 lg:py-24">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700">
            <span className="h-2 w-2 rounded-full bg-green-600" />
            Security-focused authentication
          </div>

          <h1 className="max-w-2xl text-5xl font-bold leading-tight tracking-tight sm:text-6xl">
            Your account.
            <span className="block text-blue-600">Your security.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            A secure authentication experience designed to protect user accounts
            through strong password protection, CAPTCHA verification and
            multi-factor authentication.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/register"
              className="rounded-lg bg-blue-700 px-7 py-4 text-base font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-blue-900 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
            >
              Create an account →
            </Link>

            <Link
              href="/login"
              className="rounded-lg border border-slate-200 px-7 py-4 text-base font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
            >
              Sign in
            </Link>
          </div>
        </div>

        {/* Security illustration */}
        <div className="relative mx-auto flex w-full max-w-md items-center justify-center">
          <div className="absolute h-72 w-72 rounded-full bg-blue-50 blur-3xl" />

          <div className="relative w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Account protection
                </p>
                <h2 className="mt-1 text-xl font-bold">Security overview</h2>
              </div>

              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-2xl">
                🔒
              </div>
            </div>

            <div className="my-8 flex justify-center">
              <div className="flex h-36 w-36 items-center justify-center rounded-full border-8 border-blue-100 bg-blue-50">
                <span className="text-6xl">🛡️</span>
              </div>
            </div>

            <div className="space-y-4">
              {[
                "Password protection",
                "Human verification",
                "Multi-factor authentication",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                    ✓
                  </span>
                  <span className="text-sm font-medium text-slate-700">
                    {item}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-slate-100 bg-slate-50 py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-blue-800">
              Built with security in mind
            </p>

            <h2 className="mt-4 font-serif text-4xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl">
              Multiple layers of protection.
            </h2>

            <p className="mt-5 text-lg leading-8 text-slate-600">
              SecureGate combines essential security mechanisms to make account
              registration and authentication more secure.
            </p>
          </div>

          <div className="mt-16 grid gap-7 md:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.number}
                className="group rounded-2xl border border-slate-200 bg-white p-8 shadow-sm transition-all duration-300 hover:-translate-y-2 hover:border-blue-200 hover:shadow-xl hover:shadow-slate-200/70"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold tracking-widest text-blue-800">
                    {feature.number}
                  </span>

                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl transition-colors group-hover:bg-blue-100">
                    {feature.icon}
                  </span>
                </div>

                <h3 className="mt-7 text-xl font-bold leading-snug text-slate-900">
                  {feature.title}
                </h3>

                <p className="mt-4 text-base leading-7 text-slate-600">
                  {feature.description}
                </p>

                <div className="mt-7 h-1 w-12 rounded-full bg-amber-400 transition-all duration-300 group-hover:w-20" />
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="relative overflow-hidden bg-blue-950">
        <div className="absolute -right-24 -top-32 h-80 w-80 rounded-full bg-blue-800/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-5xl px-6 py-24 text-center sm:py-28">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-200">
            Take control of your security
          </p>

          <h2 className="mt-5 font-serif text-4xl font-bold leading-tight text-white sm:text-5xl">
            Ready to secure your account?
          </h2>

          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-blue-100/80">
            Get started with a more secure authentication experience designed to
            help protect your digital identity.
          </p>

          <Link
            href="/register"
            className="mt-10 inline-flex items-center justify-center rounded-xl bg-white px-8 py-4 text-base font-bold text-blue-950 shadow-lg transition-all hover:-translate-y-1 hover:bg-amber-50 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Create your account
            <span className="ml-2 text-lg" aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-sm text-slate-500 sm:flex-row lg:px-8">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-slate-800"
          >
            SecureGate
          </Link>

          <p>© 2026 SecureGate. All rights reserved.</p>

          <p className="font-medium">Designed with security in mind.</p>
        </div>
      </footer>
    </main>
  );
}
