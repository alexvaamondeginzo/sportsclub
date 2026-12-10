import Link from "next/link";

/** Plain text of a title, to size it: strings, numbers and the children of elements. */
function textOf(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "object" && "props" in node) return textOf((node.props as { children?: React.ReactNode }).children);
  return "";
}

/** Titles up to this many letters always fit on one line; longer ones (a long name) wrap. */
const ONE_LINE_MAX = 24;

/**
 * Title block shared by every inner page: the title on one line, as large as
 * the width allows; an optional line of facts about this one item (a date, a
 * place, an e-mail), never an explanation of the section; then the actions:
 * the main one is a button, the rest are boxes.
 */
export function PageHeader({ title, meta, children }: { title: React.ReactNode; meta?: React.ReactNode; children?: React.ReactNode }) {
  const chars = Math.max(textOf(title).trim().length, 6);
  const oneLine = chars <= ONE_LINE_MAX;
  return (
    <header className="page-header grid gap-7">
      <div className="min-w-0">
        <h1 className={oneLine ? "page-title" : "page-title-long"} style={oneLine ? ({ "--chars": chars } as React.CSSProperties) : undefined}>
          {title}
        </h1>
        {meta ? <p className="mt-4 text-lg text-muted-foreground">{meta}</p> : null}
      </div>
      {children ? <div className="page-actions">{children}</div> : null}
    </header>
  );
}

/** Section title inside a page, with an optional action on the right. */
export function SectionTitle({ id, children, action }: { id?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h2 id={id} className="min-w-0 text-[clamp(1.75rem,3.5vw,2.5rem)]">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex w-fit text-base text-muted-foreground underline underline-offset-4 hover:text-foreground">
      {children}
    </Link>
  );
}

/** The rules behind a page, folded away at its end: there for whoever needs them, out of everyone else's way. */
export function HowItWorks({ title = "Cómo funciona", children }: { title?: string; children: React.ReactNode }) {
  return (
    <details className="border-t border-border pt-6">
      <summary className="display w-fit cursor-pointer px-3 py-1.5 text-lg text-muted-foreground ring-1 ring-input hover:text-foreground">{title}</summary>
      <div className="mt-5 grid max-w-2xl gap-3 text-muted-foreground">{children}</div>
    </details>
  );
}
