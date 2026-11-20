"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { cn } from "@/lib/utils";
import { parseDate } from "./date-field";

/**
 * A filter form that applies itself: choosing an option updates the list
 * at once, and the search box after a short pause in typing. Without
 * JavaScript it is still a normal form with its button.
 */
export function AutoFilterForm({ children, className, action, ...props }: Omit<React.ComponentProps<"form">, "action" | "onChange"> & { action?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const apply = (form: HTMLFormElement) => {
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === "string" && v.trim() !== "") params.set(k, v.trim());
    const qs = params.toString();
    startTransition(() => router.replace(`${action ?? pathname}${qs ? `?${qs}` : ""}`, { scroll: false }));
  };

  return (
    <form
      {...props}
      method="get"
      action={action ?? pathname}
      aria-busy={pending || undefined}
      className={cn(className, pending && "opacity-70 transition-opacity")}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
      onChange={(e) => {
        const form = e.currentTarget;
        const target = e.target as unknown as HTMLInputElement;
        if (timer.current) clearTimeout(timer.current);
        // A date being typed applies only once it is complete (or empty).
        if (target.dataset.date !== undefined && target.value !== "" && !parseDate(target.value)) return;
        // Typing waits a moment; a choice applies at once.
        const wait = target.type === "search" || target.type === "text" ? 400 : 0;
        timer.current = setTimeout(() => apply(form), wait);
      }}
    >
      {children}
    </form>
  );
}
