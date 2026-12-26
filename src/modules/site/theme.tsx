"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { LIGHT_QUERY, THEME_KEY as KEY } from "./theme-script";

/**
 * Appearance of the club app, chosen by each person on their own device:
 * dark (the default), light, or whatever the device uses. Kept in
 * localStorage; the inline script in the root layout applies it before
 * the first paint, these helpers apply changes and follow the device.
 */
export type ThemeChoice = "dark" | "light" | "system";

export const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "dark", label: "Oscuro" },
  { value: "light", label: "Claro" },
  { value: "system", label: "Como el dispositivo" },
];

const listeners = new Set<() => void>();
function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "system" ? v : "dark";
  } catch {
    return "dark";
  }
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function apply(choice: ThemeChoice) {
  const light = choice === "light" || (choice === "system" && matchMedia(LIGHT_QUERY).matches);
  const root = document.documentElement;
  if (light) root.setAttribute("data-theme", "light");
  else root.removeAttribute("data-theme");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#fbfbfa" : "#0b0b0c");
}

export function useTheme() {
  const choice = useSyncExternalStore(subscribe, read, () => "dark" as ThemeChoice);
  const set = useCallback((next: ThemeChoice) => {
    try {
      if (next === "dark") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // Private mode: the choice lasts while the page is open.
    }
    apply(next);
    listeners.forEach((l) => l());
  }, []);
  return [choice, set] as const;
}

/** Applies the stored choice (browser bar colour included) and follows the device when it is «system». */
export function ThemeSync() {
  useEffect(() => {
    // Straight from storage, not from the hook: during hydration the hook still says «dark».
    apply(read());
    const mq = matchMedia(LIGHT_QUERY);
    const onChange = () => {
      if (read() === "system") apply("system");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return null;
}

/** Three buttons side by side, for the phone menu. */
export function ThemeButtons({ className }: { className?: string }) {
  const [choice, set] = useTheme();
  return (
    <div role="radiogroup" aria-label="Apariencia" className={cn("grid grid-cols-3 gap-1 rounded-full p-1 shadow-[inset_0_0_0_1px_var(--border)]", className)}>
      {THEME_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={choice === o.value}
          onClick={() => set(o.value)}
          className={cn(
            "rounded-full px-2 py-2 text-sm font-semibold transition-colors",
            choice === o.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.value === "system" ? "Auto" : o.label}
        </button>
      ))}
    </div>
  );
}
