import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * What a section shows while it has nothing yet: what will be here and, when
 * the person can do something about it, how to start. Replaces the bare
 * «Todavía no hay…» lines.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  /** One or two sentences: what will appear here, or how it gets filled. */
  children?: React.ReactNode;
  /** The button to start, if the page has none in sight already. */
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("panel flex flex-col items-center px-6 py-12 text-center sm:py-16", className)}>
      <span className="grid size-16 place-items-center rounded-full border border-border bg-foreground/[0.04]">
        <Icon aria-hidden className="size-7 text-muted-foreground" strokeWidth={1.5} />
      </span>
      <p className="display mt-6 text-2xl sm:text-3xl">{title}</p>
      {children ? <p className="mt-3 max-w-md text-pretty text-muted-foreground">{children}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
