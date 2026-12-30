import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/dashboard";
import Nav from "./Nav";
import LogoutButton from "./LogoutButton";

export const instant = false;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <p className="p-10 text-sm text-slate-500">Loading your dashboard…</p>
      }
    >
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="flex flex-col gap-4 bg-blue-950 p-4 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 px-2 py-1 text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--gold)] font-bold">
            S
          </span>
          <span className="text-lg font-bold">SecureGate</span>
        </Link>
        <Nav />
        <div className="mt-auto border-t border-white/10 pt-4">
          <p className="truncate px-2 text-sm font-semibold text-white">
            {user.username}
          </p>
          <p className="mb-3 truncate px-2 text-xs text-slate-400">
            {user.email}
          </p>
          <LogoutButton />
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 sm:p-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
