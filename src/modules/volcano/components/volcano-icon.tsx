import { cn } from "@/lib/utils";

/**
 * Volcano's mark (option C, «Bocadillo»): a speech bubble with an orange
 * volcano inside — it reads as «chat» at a glance. The bubble takes the
 * text colour; the volcano is always magma orange. Decorative (aria-hidden).
 * `animate` plays the entrance once: the bubble draws itself and the
 * volcano comes up (skipped with reduced motion).
 */
export function VolcanoIcon({ className, size = 24, animate = false }: { className?: string; size?: number; animate?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className={cn(animate && "volcano-play", className)} fill="none">
      <path
        className="volcano-bubble"
        pathLength={1}
        d="M9 4h14a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H14l-5.5 4.5V24H9a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        className="volcano-peak"
        d="M8.5 20.5 13.6 12.6c.2-.3.6-.4.9-.1a2.3 2.3 0 0 0 3 0c.3-.3.7-.2.9.1l5.1 7.9Z"
        fill="#ff6a1a"
      />
    </svg>
  );
}
