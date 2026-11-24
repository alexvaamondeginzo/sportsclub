import { cn } from "@/lib/utils";
import { MagmaInView } from "./magma-in-view";
import { MagmaLogo, type MagmaTone } from "./magma-logo";

/**
 * "Con MAGMA" at the foot of a club's pages (hidden for white-label clubs).
 * The small logo plays its animation when it comes into view.
 */
export function PoweredBy({ tone, label = "Con", className }: { tone: MagmaTone; label?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-xs", className)}>
      {label} <span className="sr-only">MAGMA</span>
      <MagmaInView className="inline-flex">
        <MagmaLogo tone={tone} animate="inview" title={null} className="w-16" />
      </MagmaInView>
    </span>
  );
}
