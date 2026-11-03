import Link from "next/link";
import { cn } from "@/lib/utils";

/** Product wordmark: the name in heavy capitals over a court line. */
export function Wordmark({ className, href = "/" }: { className?: string; href?: string | null }) {
  const mark = (
    <span className={cn("court-line inline-block w-fit pb-1.5 font-display text-lg font-extrabold tracking-tight uppercase", className)}>
      SportsClub
    </span>
  );
  return href ? (
    <Link href={href} className="w-fit rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      {mark}
    </Link>
  ) : (
    mark
  );
}
