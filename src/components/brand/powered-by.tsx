import { cn } from "@/lib/utils";
import { GnzInView } from "./gnz-in-view";
import { GnzLogo, type GnzTone } from "./gnz-logo";

/**
 * "Con GNZ" at the foot of a club's pages (hidden for white-label clubs).
 * The small logo plays its animation when it comes into view.
 */
export function PoweredBy({ tone, label = "Con", className }: { tone: GnzTone; label?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-xs", className)}>
      {label} <span className="sr-only">GNZ</span>
      <GnzInView className="inline-flex">
        <GnzLogo tone={tone} animate="inview" title={null} className="w-12" />
      </GnzInView>
    </span>
  );
}
