import Link from "next/link";

export const instant = false;

const FEATURES = [
  {
    title: "Stronger passwords",
    label: "Layer 01 · Credentials",
    text: "Get strength guidance and strong-password suggestions. Passwords are Argon2id-hashed, and the current plus five previous passwords are blocked on change or reset.",
    tone: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  {
    title: "Human verification",
    label: "Layer 02 · CAPTCHA",
    text: "An image-selection challenge helps stop automated account registrations.",
    tone: "bg-rose-50 text-rose-800 ring-rose-200",
  },
  {
    title: "Verified sign-ins",
    label: "Layer 03 · MFA or email",
    text: "Set up an authenticator and keep single-use recovery codes, or use email verification codes if you skip MFA.",
    tone: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  },
  {
    title: "Account visibility",
    label: "Layer 04 · Monitoring",
    text: "Review your security score, sign-in activity and active sessions, with email alerts for critical account events.",
    tone: "bg-sky-50 text-sky-800 ring-sky-200",
  },
];

const STEPS = [
  [
    "Create your account",
    "Choose a username, enter your email and create a strong password. Then complete the image CAPTCHA.",
  ],
  [
    "Verify your email",
    "Enter the six-digit one-time code sent to your email address.",
  ],
  [
    "Add an authenticator",
    "Scan the QR code, confirm a code and save your recovery codes. You can skip this and use email codes at sign-in.",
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
      <div className="relative min-h-dvh overflow-hidden bg-blue-950 text-white">
        <div
          aria-hidden="true"
          className="absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-full bg-blue-500/50 blur-3xl"
        />

        <nav className="relative mx-auto flex max-w-7xl items-center justify-between px-6 pb-5 pt-8">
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
              <span className="h-2 w-2 rounded-full bg-green-400" /> Security
              Focused Authentication
            </p>
            <h1 className="mt-6 text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              One gateway.
              <span className="block text-[var(--gold)]">
                Multiple layers of protection.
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

          {/* Illustrative preview of the dashboard; decorative only. */}
          <div
            aria-hidden="true"
            className="mx-auto w-full max-w-[30rem] rounded-3xl border border-white/15 bg-white/10 p-3 shadow-2xl backdrop-blur"
          >
            <div className="rounded-2xl bg-slate-50 p-4 text-slate-900">
              <div>
                <p className="text-sm font-semibold">Security overview</p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  ["Score", "92"],
                  ["MFA", "On"],
                  ["Sessions", "2"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-slate-200 bg-white p-2.5"
                  >
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="text-xl font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-2 rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs text-slate-500">Sign-in activity</p>
                <div className="mt-2 flex h-20 items-end gap-2">
                  {[
                    { height: 35, color: "bg-emerald-500" },
                    { height: 55, color: "bg-emerald-500" },
                    { height: 40, color: "bg-red-500" },
                    { height: 80, color: "bg-emerald-500" },
                    { height: 60, color: "bg-amber-400" },
                    { height: 95, color: "bg-emerald-500" },
                    { height: 70, color: "bg-red-500" },
                  ].map(({ height, color }, i) => (
                    <div
                      key={i}
                      className={`flex-1 rounded-t ${color}`}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Successful
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-red-500" />
                    Blocked
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Security update
                  </span>
                </div>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs">
                {[
                  { item: "Successful sign-in", color: "text-emerald-600" },
                  { item: "Password changed", color: "text-amber-600" },
                  { item: "Sign-in blocked", color: "text-red-600" },
                ].map(({ item, color }) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5"
                  >
                    <span className={color} aria-hidden="true">
                      ●
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* Features */}
      <section className="bg-white px-6 py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-700">
              Built in layers
            </p>
            <h2 className="mt-3 text-4xl font-bold tracking-tight">
              Protection that works together
            </h2>
            <p className="mt-4 text-slate-600">
              From creating an account to reviewing sign-ins, each layer adds a
              practical safeguard.
            </p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature, i) => (
              <article
                key={feature.title}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl text-lg font-bold ring-1 ${feature.tone}`}
                  >
                    0{i + 1}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Layer 0{i + 1}
                  </span>
                </div>
                <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {feature.label}
                </p>
                <h3 className="mt-2 text-lg font-bold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {feature.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">
            Getting started
          </p>
          <h2 className="mt-3 text-4xl font-bold tracking-tight">
            Three steps to a safer account
          </h2>
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute left-[16%] right-[16%] top-12 hidden h-px bg-slate-200 md:block"
            />
            <ol className="mt-12 grid gap-5 md:grid-cols-3">
              {STEPS.map(([title, text], i) => (
                <li
                  key={title}
                  className="relative z-10 rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-lg font-bold text-slate-800">
                    0{i + 1}
                  </span>
                  <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Step 0{i + 1}
                  </p>
                  <h3 className="mt-2 text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {text}
                  </p>
                </li>
              ))}
            </ol>
          </div>
          <Link href="/register" className={`mt-12 inline-block ${primary}`}>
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
