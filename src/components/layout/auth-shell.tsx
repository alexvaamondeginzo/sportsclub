import { Wordmark } from "@/components/brand/wordmark";

/**
 * Frame for sign-in, sign-up and password screens: the form on the
 * left, a court diagram on the right (desktop only). The diagram is the
 * product's one visual signature; it never carries information.
 */
export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <main className="flex flex-col px-6 py-8 sm:px-10">
        <Wordmark />
        <div className="flex flex-1 items-center">
          <div className="w-full max-w-sm py-10">
            <h1 className="text-2xl font-semibold">{title}</h1>
            {description ? <p className="mt-2 text-muted-foreground">{description}</p> : null}
            <div className="mt-8">{children}</div>
            {footer ? <div className="mt-8 border-t pt-6 text-sm text-muted-foreground">{footer}</div> : null}
          </div>
        </div>
      </main>
      <aside aria-hidden className="relative hidden overflow-hidden bg-brand-secondary lg:block">
        <CourtDiagram />
      </aside>
    </div>
  );
}

function CourtDiagram() {
  // A tennis/padel-style court in plan view, drawn with thin lines.
  return (
    <svg viewBox="0 0 400 600" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
      <rect width="400" height="600" fill="var(--brand-secondary)" />
      <g fill="none" stroke="var(--brand-primary)" strokeWidth="2" opacity="0.9">
        <rect x="70" y="60" width="260" height="480" />
        <line x1="70" y1="300" x2="330" y2="300" strokeWidth="3" />
        <line x1="100" y1="60" x2="100" y2="540" />
        <line x1="300" y1="60" x2="300" y2="540" />
        <line x1="100" y1="180" x2="300" y2="180" />
        <line x1="100" y1="420" x2="300" y2="420" />
        <line x1="200" y1="180" x2="200" y2="420" />
      </g>
      <g fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.08">
        <rect x="40" y="30" width="320" height="540" />
      </g>
    </svg>
  );
}
