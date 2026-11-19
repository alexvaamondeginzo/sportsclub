import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { BrandStyleTag } from "@/core/branding/brand-style-tag";
import { initials } from "@/lib/text";

/** The club a sign-in screen belongs to, when it comes from a club link. */
export type AuthClub = { displayName: string; logoUrl: string | null; primaryColor: string; secondaryColor: string; whiteLabel: boolean };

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
  club,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Shows the club's logo, name and colours instead of ours. */
  club?: AuthClub | null;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {club ? <BrandStyleTag brand={{ primary: club.primaryColor, secondary: club.secondaryColor }} /> : null}
      <main className="flex flex-col px-6 py-8 sm:px-12">
        {club ? <ClubHeader club={club} /> : <Wordmark />}
        <div className="flex flex-1 items-center">
          <div className="w-full max-w-md py-10">
            <h1 className="text-[clamp(3rem,6vw,4.75rem)] break-words">{title}</h1>
            {description ? <p className="mt-5 text-lg text-muted-foreground">{description}</p> : null}
            <div className="mt-10">{children}</div>
            {footer ? <div className="mt-10 text-sm text-muted-foreground">{footer}</div> : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted-foreground">
          {club && !club.whiteLabel ? (
            <p>
              Con <span className="font-medium text-foreground/80">SportsClub</span>
            </p>
          ) : (
            <span />
          )}
          <nav aria-label="Textos legales" className="flex gap-4">
            <Link href="/legal/privacidad" className="hover:text-foreground">Privacidad</Link>
            <Link href="/legal/terminos" className="hover:text-foreground">Términos</Link>
            <Link href="/legal/aviso-legal" className="hover:text-foreground">Aviso legal</Link>
          </nav>
        </div>
      </main>
      <aside aria-hidden className="relative hidden overflow-hidden bg-black shadow-[-1px_0_0_rgb(255_255_255_/_0.05)] lg:block">
        <CourtDiagram />
      </aside>
    </div>
  );
}

function ClubHeader({ club }: { club: AuthClub }) {
  return (
    <p className="flex items-center gap-4">
      {club.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={club.logoUrl} alt="" className="max-h-12 max-w-28 object-contain" />
      ) : (
        <span aria-hidden className="display text-4xl">
          {initials(club.displayName)}
        </span>
      )}
      <span className="display text-2xl">{club.displayName}</span>
    </p>
  );
}

function CourtDiagram() {
  // A tennis/padel-style court in plan view, drawn with thin lines.
  return (
    <svg viewBox="0 0 400 600" className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="court-glow" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="600" fill="#000" />
      <rect width="400" height="600" fill="url(#court-glow)" />
      <g fill="none" stroke="var(--brand-primary)" strokeWidth="2" opacity="0.85">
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
