import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveSession } from "@/lib/security/session";

export const instant = false;

const FEATURES = [
  {
    number: "01",
    title: "Passwords that hold up",
    text: "Password-strength checks, strong password suggestions, reuse prevention and Argon2id hashing.",
  },
  {
    number: "02",
    title: "Bots stay out",
    text: "An image-selection CAPTCHA with freshly altered images guards registration.",
  },
  {
    number: "03",
    title: "A multi factor, always",
    text: "Authenticator codes are mandatory, with single-use recovery codes as a backup.",
  },
];

const STEPS = [
  {
    title: "Create your account",
    text: "Choose a username and a strong password, then solve the CAPTCHA.",
    detail: "Password + human check",
  },
  {
    title: "Verify your email",
    text: "Enter the six-digit code we send you.",
    detail: "One-time email code",
  },
  {
    title: "Connect an authenticator",
    text: "Scan the QR code and keep your recovery codes safe.",
    detail: "TOTP + recovery codes",
  },
];

const primary =
  "rounded-xl bg-[var(--gold)] px-6 py-3.5 font-semibold text-blue-950 shadow-lg transition hover:-translate-y-0.5 hover:brightness-110";
const secondary =
  "rounded-xl border border-white/25 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10";

export default async function Home() {
  // Signed-in users go straight to their dashboard.
  if (await getActiveSession()) redirect("/dashboard");

  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#071125] via-[#070f24] to-[#0b152e] text-white">
        <div
          aria-hidden="true"
          className="absolute -right-32 -top-40 h-[38rem] w-[38rem] rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-48 left-1/3 h-[28rem] w-[28rem] rounded-full bg-indigo-400/10 blur-3xl"
        />

        <nav className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link href="/" className="flex items-center gap-3 text-xl font-bold">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--gold)] text-blue-950">
              S
            </span>
            SecureGate
          </Link>
          <div className="flex items-center gap-5">
            <Link
              href="/login"
              className="font-semibold hover:text-[var(--gold)]"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-white px-4 py-2 font-semibold text-blue-950 hover:bg-blue-50"
            >
              Get started
            </Link>
          </div>
        </nav>

        <section className="relative mx-auto flex max-w-7xl flex-col items-center gap-12 px-6 pb-20 pt-12 lg:flex-row lg:justify-between lg:gap-16 lg:pb-28 lg:pt-20">
          <div className="w-full lg:max-w-[42rem]">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1 text-sm">
              <span className="h-2 w-2 rounded-full bg-green-400" /> Security
              focused authentication
            </p>
            <h1 className="mt-6 text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Protecting access.
              <span className="block text-[var(--gold)]">
                Securing identities.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-blue-100">
              SecureGate combines strong passwords, human verification and
              authenticator codes, then shows you exactly who has been at your
              door.
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link href="/register" className={primary}>
                Create an account →
              </Link>
              <Link href="/login" className={secondary}>
                Sign in
              </Link>
            </div>
          </div>

          {/* Illustrative preview of the dashboard */}
          <div
            aria-hidden="true"
            className="w-full max-w-xl rounded-3xl border border-white/15 bg-white/10 p-4 shadow-2xl backdrop-blur"
          >
            <div className="rounded-2xl bg-slate-50 p-5 text-slate-900">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Security overview</p>
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">
                  Example
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                {[
                  ["Failed attempts", "0"],
                  ["MFA", "On"],
                  ["Active devices", "1"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="min-w-[110px] flex-1 rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="text-2xl font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-600">
                  Sign-in activity · last 7 days
                </p>
                <div className="mt-3 flex h-24 items-end gap-2">
                  {[35, 55, 40, 80, 60, 95, 70].map((height, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t bg-emerald-500"
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
              </div>
              <ul className="mt-3 space-y-2 text-sm">
                {[
                  "Password changed",
                  "Signed in with authenticator",
                  "Email verified",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 rounded-lg bg-white px-3 py-2"
                  >
                    <span className="text-green-600">✓</span> {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* Features */}
      <section className="bg-gradient-to-b from-white via-blue-50/60 to-white">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <div className="max-w-2xl">
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Layers, not a single lock
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Account security comes from several practical safeguards working
              together.
            </p>
          </div>
          <div className="mt-10 flex flex-wrap gap-5">
            {FEATURES.map(({ number, title, text }) => (
              <article
                key={number}
                className="min-w-[240px] flex-1 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <p className="text-sm font-bold text-[var(--gold)]">{number}</p>
                <h3 className="mt-5 text-xl font-bold tracking-tight text-slate-900">
                  {title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-950 via-slate-950 to-indigo-950 py-20 text-white sm:py-24">
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-200">
              A clear path to safer access
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              Set up in three steps
            </h2>
            <p className="mt-3 text-sm leading-6 text-blue-100">
              Create your account once, then use your authenticator whenever you
              sign in.
            </p>
          </div>
          <ol className="mt-10 flex flex-col gap-4 md:flex-row">
            {STEPS.map(({ title, text, detail }, i) => (
              <li
                key={title}
                className="flex-1 rounded-2xl border border-white/10 bg-white/5 p-6 shadow-sm backdrop-blur-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--gold)] text-lg font-bold text-blue-950">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-6 text-xl font-bold">{title}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-blue-100">
                  {text}
                </p>
                <p className="mt-5 border-t border-white/10 pt-4 text-xs font-medium text-blue-200">
                  {detail}
                </p>
              </li>
            ))}
          </ol>
          <Link href="/register" className={`mt-10 inline-block ${primary}`}>
            Create your account
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-2 text-center text-sm text-slate-500">
        © 2026 SecureGate. Designed with security in mind.
      </footer>
    </main>
  );
}
