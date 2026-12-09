import Link from "next/link";

/** Title block shared by every inner page: condensed capitals almost edge to edge, plain description, then the actions (one button, the rest links). */
export function PageHeader({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="grid gap-7">
      <div className="min-w-0">
        <h1 className="text-[clamp(2.75rem,12vw,11.5rem)] leading-[0.86] break-words">{title}</h1>
        {description ? <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{description}</p> : null}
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
