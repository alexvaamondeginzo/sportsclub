"use client";

import { useEffect, useState } from "react";
import { GnzLogo } from "./gnz-logo";

const KEY = "gnz-splash";

/**
 * When the app is opened from its icon (installed, standalone mode), the
 * GNZ animation plays on a burgundy screen once per session, then fades.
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
      style={{ background: "radial-gradient(70% 60% at 50% 45%, #44151f 0%, #2d0b12 75%)" }}
    >
      <GnzLogo tone="dark" tagline animate title="GNZ for clubs" className="w-[min(72vw,26rem)]" />
    </div>
  );
}
