"use client";

import { useEffect, useState } from "react";

const LIMIT = 15 * 60 * 1000;
const KEY = "lastActivity"; // shared between tabs

export default function IdleLogout() {
  const [warn, setWarn] = useState(false);

  useEffect(() => {
    let pinged = Date.now();
    const active = () => {
      localStorage.setItem(KEY, String(Date.now()));
      if (Date.now() - pinged > 60000) {
        pinged = Date.now();
        void fetch("/api/auth/ping", { method: "POST" });
      }
    };
    active();
    const events = ["pointermove", "pointerdown", "keydown", "scroll"];
    events.forEach((e) => window.addEventListener(e, active, { passive: true }));
    const timer = setInterval(async () => {
      const idle = Date.now() - Number(localStorage.getItem(KEY));
      setWarn(idle >= LIMIT - 60000);
      if (idle >= LIMIT) {
        clearInterval(timer);
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
        window.location.assign("/login");
      }
    }, 5000);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, active));
    };
  }, []);

  return warn ? (
    <p role="alert" className="fixed bottom-4 right-4 rounded-lg bg-amber-100 p-4 text-sm font-semibold text-amber-900 shadow">
      You will be signed out in one minute. Move the mouse to stay signed in.
    </p>
  ) : null;
}
