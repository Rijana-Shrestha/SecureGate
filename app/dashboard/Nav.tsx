"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const SECTIONS = {
  "Main menu": [
    ["", "Overview", "▦"],
    ["/logins", "Login History", "↪"],
    ["/security", "Account Protection", "✦"],
    ["/mfa", "MFA & Authenticator", "⚿"],
    ["/recovery", "Recovery Codes", "⟲"],
    ["/sessions", "Active Sessions", "▣"],
    ["/logs", "Audit & Security Logs", "☰"],
  ],
  "Account management": [
    ["/password", "Password Management", "✱"],
    ["/profile", "Profile & Account", "◉"],
    ["/notifications", "Notifications", "◔"],
    ["/settings", "Settings", "⚙"],
  ],
};

export default function Nav() {
  const path = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto lg:block lg:space-y-6">
      {Object.entries(SECTIONS).map(([title, links]) => (
        <div key={title} className="flex gap-1 lg:block lg:space-y-1">
          <p className="hidden px-3 pb-1 text-[11px] font-bold uppercase tracking-widest text-slate-500 lg:block">{title}</p>
          {links.map(([slug, label, icon]) => {
            const active = path === `/dashboard${slug}`;
            return (
              <Link key={label} href={`/dashboard${slug}`} aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
                  active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}>
                <span aria-hidden="true" className="w-4 text-center">{icon}</span>
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
