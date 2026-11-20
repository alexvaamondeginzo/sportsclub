/**
 * Long forms in blocks: each block opens and closes (native <details>, no
 * JavaScript) and says what it holds, so a long form reads as a short list.
 */
export function FormSection({
  title,
  description,
  defaultOpen = false,
  open = false,
  children,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  /** Forces it open, e.g. when one of its fields has an error. */
  open?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={defaultOpen || open} className="group border-b border-border py-2 [&[open]]:pb-8">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="display block text-3xl">{title}</span>
          {description ? <span className="mt-1 block text-sm text-muted-foreground">{description}</span> : null}
        </span>
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-xl transition-transform group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="grid gap-8 pt-4">{children}</div>
    </details>
  );
}

/** The save button of a long form stays at the bottom of the screen while you scroll. */
export function StickySubmit({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-5 flex flex-wrap items-center gap-4 border-t border-border bg-background/95 px-5 py-4 backdrop-blur max-md:bottom-16 md:-mx-0 md:px-0">
      {children}
    </div>
  );
}
