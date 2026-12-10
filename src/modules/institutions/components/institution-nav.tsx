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
            className="chip shrink-0"
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
