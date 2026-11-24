"use client";

import { useEffect, useState } from "react";
import { MagmaLogo } from "./magma-logo";

const KEY = "magma-splash";

/**
 * When the app is opened from its icon (installed, standalone mode), the
 * MAGMA animation plays on a black screen once per session, then fades.
 * In a normal browser tab nothing shows. A tap skips it.
 */
export function AppSplash() {
  const [state, setState] = useState<"off" | "on" | "leaving">("off");

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(KEY) === "1";
      sessionStorage.setItem(KEY, "1");
    } catch {
      seen = false;
    }
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!standalone || seen || reduced) return;
    // Starting the splash right after mount is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState("on");
    const leave = setTimeout(() => setState("leaving"), 2500);
    const done = setTimeout(() => setState("off"), 2900);
    return () => {
      clearTimeout(leave);
      clearTimeout(done);
    };
  }, []);

  if (state === "off") return null;
  return (
    <div
      role="presentation"
      onClick={() => setState("off")}
      className={`fixed inset-0 z-[100] flex items-center justify-center transition-opacity duration-400 ${state === "leaving" ? "opacity-0" : "opacity-100"}`}
      style={{ background: "radial-gradient(70% 60% at 50% 45%, #1a1a1c 0%, #0b0b0c 75%)" }}
    >
      <MagmaLogo tone="dark" tagline animate title="MAGMA, gestión de clubes deportivos" className="w-[min(78vw,30rem)]" />
    </div>
  );
}
