import Link from "next/link";
import { cn } from "@/lib/utils";
import { GnzLogo } from "./gnz-logo";

/** The GNZ logo at header size, linking home. `animate` plays the brand animation once. */
export function Wordmark({ className, href = "/", animate = false }: { className?: string; href?: string | null; animate?: boolean }) {
  const mark = <GnzLogo tone="dark" animate={animate} className={cn("w-[6.25rem]", className)} title="GNZ" />;
  return href ? (
    <Link href={href} className="w-fit" aria-label="GNZ, inicio">
      {mark}
    </Link>
  ) : (
    mark
  );
}
