import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Title block shared by every inner page: very large condensed capitals, plain description. */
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
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
      <div className="min-w-0">
        <h1 className="text-[clamp(3.25rem,8vw,7rem)] break-words">{title}</h1>
        {description ? <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </header>
  );
}

/** Section title inside a page, with an optional action on the right. */
export function SectionTitle({ id, children, action }: { id?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h2 id={id} className="min-w-0 text-[clamp(2.25rem,5vw,3.75rem)]">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="display inline-flex w-fit items-center gap-2 text-lg text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden strokeWidth={1.5} />
      {children}
    </Link>
  );
}
