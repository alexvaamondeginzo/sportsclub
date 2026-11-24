import Link from "next/link";
import { MagmaLogo } from "@/components/brand/magma-logo";
import { PoweredBy } from "@/components/brand/powered-by";
import { Wordmark } from "@/components/brand/wordmark";
import { BrandStyleTag } from "@/core/branding/brand-style-tag";
import { initials } from "@/lib/text";

/** The club a sign-in screen belongs to, when it comes from a club link. */
export type AuthClub = { displayName: string; logoUrl: string | null; primaryColor: string; secondaryColor: string; whiteLabel: boolean };

/**
 * Frame for sign-in, sign-up and password screens: the form on the
 * left and, on desktop, the MAGMA logo playing its animation on the right
 * (on phones the small logo at the top plays it). From a club's link the
 * screen wears the club's name and colours instead.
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
        {club ? <ClubHeader club={club} /> : <Wordmark animate className="lg:[&_*]:!animate-none" />}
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
            <PoweredBy tone="dark" />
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
      <aside aria-hidden className="relative hidden items-center justify-center overflow-hidden lg:flex" style={{ background: club?.whiteLabel ? "radial-gradient(80% 70% at 50% 40%, color-mix(in srgb, var(--brand-fill) 55%, #000), #000 80%)" : "radial-gradient(70% 60% at 50% 45%, #1a1a1c 0%, #0b0b0c 75%)" }}>
        {club?.whiteLabel ? null : <MagmaLogo tone="dark" tagline animate title={null} className="w-[min(70%,30rem)]" />}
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
