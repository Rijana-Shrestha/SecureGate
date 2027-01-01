import Link from "next/link";

export const instant = false;

const FEATURES = [
  [
    "Passwords that hold up",
    "Live strength checks, one-click strong suggestions, reuse prevention and Argon2id hashing.",
  ],
  [
    "Bots stay out",
    "An image-selection CAPTCHA with freshly altered images guards registration.",
  ],
  [
    "A second factor, always",
    "Authenticator codes are mandatory, with single-use recovery codes as a backup.",
  ],
  [
    "You see everything",
    "Sign-in history, active sessions, security score and email alerts in one dashboard.",
  ],
];

const STEPS = [
  [
    "Create your account",
    "Choose a username and a strong password, then solve the CAPTCHA.",
  ],
  ["Verify your email", "Enter the six-digit code we send you."],
  [
    "Connect an authenticator",
    "Scan the QR code and keep your recovery codes safe.",
  ],
];

const primary =
  "rounded-xl bg-[var(--gold)] px-6 py-3.5 font-semibold text-blue-950 shadow-lg transition hover:-translate-y-0.5 hover:brightness-110";
const secondary =
  "rounded-xl border border-white/25 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10";

export default async function Home() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Hero */}
      <div className="relative overflow-hidden bg-blue-950 text-white">
        <div
          aria-hidden="true"
          className="absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-full bg-blue-500/50 blur-3xl"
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

        <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 pb-24 pt-12 lg:grid-cols-2 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1 text-sm">
              <span className="h-2 w-2 rounded-full bg-green-400" /> Mandatory
              multi-factor authentication
            </p>
            <h1 className="mt-6 text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
              Your account.
              <span className="block text-[var(--gold)]">Locked properly.</span>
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

          {/* Illustrative preview of the dashboard; decorative only. */}
          <div
            aria-hidden="true"
            className="rounded-3xl border border-white/15 bg-white/10 p-4 shadow-2xl backdrop-blur lg:rotate-1"
          >
            <div className="rounded-2xl bg-slate-50 p-5 text-slate-900">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Security overview</p>
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">
                  Example
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  ["Score", "100"],
                  ["MFA", "On"],
                  ["Sessions", "1"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="text-2xl font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Login activity</p>
                <div className="mt-3 flex h-24 items-end gap-2">
                  {[35, 55, 40, 80, 60, 95, 70].map((height, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t bg-blue-600"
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
      <section className="mx-auto max-w-7xl px-6 py-20">
        <h2 className="text-center text-4xl font-bold tracking-tight">
          Layers, not a single lock
        </h2>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([title, text], i) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 p-6 transition hover:-translate-y-1 hover:border-blue-500 hover:shadow-xl"
            >
              <p className="text-sm font-bold text-[var(--gold)]">0{i + 1}</p>
              <h3 className="mt-3 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-5xl px-6 text-center">
          <h2 className="text-4xl font-bold tracking-tight">
            Set up in three steps
          </h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <li key={title}>
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-700 text-lg font-bold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
          <Link href="/register" className={`mt-12 inline-block ${primary}`}>
            Create your account
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        © 2026 SecureGate. Designed with security in mind.
      </footer>
    </main>
  );
}
