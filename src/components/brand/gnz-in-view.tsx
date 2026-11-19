"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Plays the GNZ logo animation inside it when it scrolls into view (once). */
export function GnzInView({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const logo = el?.querySelector<SVGSVGElement>(".gnz-logo");
    if (!el || !logo) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          logo.classList.add("gnz-play");
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <span ref={ref} className={className}>
      {children}
    </span>
  );
}
