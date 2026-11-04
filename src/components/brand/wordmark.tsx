import Link from "next/link";
import { cn } from "@/lib/utils";

/** Product wordmark: the name in condensed capitals over a white line. */
export function Wordmark({ className, href = "/" }: { className?: string; href?: string | null }) {
  const mark = <span className={cn("display court-line inline-block w-fit pb-1.5 text-[1.9rem]", className)}>SportsClub</span>;
  return href ? (
    <Link href={href} className="w-fit">
      {mark}
    </Link>
  ) : (
    mark
  );
}
