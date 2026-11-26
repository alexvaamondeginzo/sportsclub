"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Tabs of an institution's area (or a school's), with the current one marked. */
export function InstitutionNav({ items }: { items: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Secciones" className="-mx-1 flex gap-1 overflow-x-auto print:hidden">
      {items.map((it) => {
        const current = it.exact ? path === it.href : path === it.href || path.startsWith(`${it.href}/`);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={current ? "page" : undefined}
            className="display shrink-0 rounded-full px-4 py-2 text-lg text-foreground/75 hover:text-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-background"
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
