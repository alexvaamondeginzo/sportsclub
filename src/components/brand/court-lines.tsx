import { cn } from "@/lib/utils";

/**
 * A court in plan view, drawn in thin lines: the product's one visual
 * signature, used as a backdrop behind hero titles. Decorative only.
 */
export function CourtLines({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 600 340"
      preserveAspectRatio="xMidYMid slice"
      className={cn("pointer-events-none", className)}
      fill="none"
      stroke="currentColor"
    >
      <rect x="40" y="30" width="520" height="280" strokeWidth="1.5" />
      <line x1="300" y1="30" x2="300" y2="310" strokeWidth="2.5" />
      <line x1="40" y1="65" x2="560" y2="65" strokeWidth="1" />
      <line x1="40" y1="275" x2="560" y2="275" strokeWidth="1" />
      <line x1="160" y1="65" x2="160" y2="275" strokeWidth="1" />
      <line x1="440" y1="65" x2="440" y2="275" strokeWidth="1" />
      <line x1="160" y1="170" x2="440" y2="170" strokeWidth="1" />
    </svg>
  );
}
