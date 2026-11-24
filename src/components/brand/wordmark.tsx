import Link from "next/link";
import { cn } from "@/lib/utils";
import { MagmaLogo } from "./magma-logo";

/** The MAGMA logo at header size, linking home. `animate` plays the brand animation once. */
export function Wordmark({ className, href = "/", animate = false }: { className?: string; href?: string | null; animate?: boolean }) {
  const mark = <MagmaLogo tone="dark" animate={animate} className={cn("w-[7.5rem]", className)} title="MAGMA" />;
  return href ? (
    <Link href={href} className="w-fit" aria-label="MAGMA, inicio">
      {mark}
    </Link>
  ) : (
    mark
  );
}
