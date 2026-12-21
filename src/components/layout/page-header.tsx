import Link from "next/link";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { TutorialButton } from "@/modules/tutorials/components/tutorial-button";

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

/** The actions passed to a header, unwrapped from the fragments and plain boxes they come in. */
function flatten(node: React.ReactNode): React.ReactNode[] {
  return React.Children.toArray(node).flatMap((child) => {
    if (!React.isValidElement<{ children?: React.ReactNode }>(child)) return [child];
    if (child.type === React.Fragment || child.type === "div" || child.type === "nav") return flatten(child.props.children);
    return [child];
  });
}

/** The main action: a filled button (no variant, or the default one). */
function isMain(node: React.ReactNode) {
  return React.isValidElement<{ variant?: string | null }>(node) && node.type === Button && (node.props.variant ?? "default") === "default";
}

/**
 * Title block shared by every inner page: the title on one line, as large as
 * the width allows, with the main action beside it on a computer; an optional
 * line of facts about this one item (a date, a place, an e-mail), never an
 * explanation of the section; then the other actions, as boxes (one row that
 * slides sideways on a phone).
 */
export function PageHeader({ title, meta, children }: { title: React.ReactNode; meta?: React.ReactNode; children?: React.ReactNode }) {
  const chars = Math.max(textOf(title).trim().length, 6);
  const oneLine = chars <= ONE_LINE_MAX;
  const actions = flatten(children);
  const main = actions.filter(isMain);
  const rest = actions.filter((a) => !isMain(a));
  return (
    <header className="page-header grid gap-6">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-10">
        <div className="page-title-box min-w-0">
          <h1 className={oneLine ? "page-title" : "page-title-long"} style={oneLine ? ({ "--chars": chars } as React.CSSProperties) : undefined}>
            {title}
          </h1>
          {meta ? <p className="mt-4 text-lg text-muted-foreground">{meta}</p> : null}
        </div>
        {main.length ? <div className="flex flex-wrap gap-3 md:pb-2">{main}</div> : null}
      </div>
      {/* The section's tutorial goes first among the actions; with none of either, the row disappears. */}
      <div className="page-actions empty:hidden">
        <TutorialButton />
        {rest}
      </div>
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
    <Link href={href} className="chip w-fit">
      <span aria-hidden className="-ml-0.5 text-[1.35em] leading-none">‹</span>
      {children}
    </Link>
  );
}

/** The rules behind a page, folded away at its end: there for whoever needs them, out of everyone else's way. */
export function HowItWorks({ title = "Cómo funciona", children }: { title?: string; children: React.ReactNode }) {
  return (
    <details className="border-t border-border pt-6">
      <summary className="chip w-fit cursor-pointer">{title}</summary>
      <div className="mt-5 grid max-w-2xl gap-3 text-muted-foreground">{children}</div>
    </details>
  );
}
