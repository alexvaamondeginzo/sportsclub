import Link from "next/link";
import { PoweredBy } from "@/components/brand/powered-by";
import { Wordmark } from "@/components/brand/wordmark";
import { BrandStyleTag } from "@/core/branding/brand-style-tag";
import { initials } from "@/lib/text";

/** The club a sign-in screen belongs to, when it comes from a club link. */
export type AuthClub = { displayName: string; logoUrl: string | null; primaryColor: string; secondaryColor: string; whiteLabel: boolean };

/**
 * Frame for sign-in, sign-up and password screens: the glass bar on top,
 * the form centred under one soft light, legal links and the signature in
 * the corners. From a club's link the screen wears the club's name and
 * colours instead.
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
    <div className="studio-light flex min-h-dvh flex-col px-5 pt-3 pb-6 sm:pt-5">
      {club ? <BrandStyleTag brand={{ primary: club.primaryColor, secondary: club.secondaryColor }} /> : null}
      <header className="flex justify-center">
        <div className="glass-bar flex h-14 max-w-full items-center gap-x-5 rounded-full py-2 pr-2 pl-6 text-[0.95rem] font-medium">
          {club ? <ClubHeader club={club} /> : <Wordmark animate className="w-[4.5rem]" />}
          <Link href="/web-a-medida" className="hidden whitespace-nowrap text-[#d6d6da] hover:text-white sm:inline">
            Web a medida para tu club
          </Link>
          <Link href="/signup" className="display flex h-10 items-center rounded-full bg-foreground px-5 text-base whitespace-nowrap text-background hover:opacity-90">
            Crear cuenta
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center">
        <div className="w-full max-w-[25rem] py-14">
          <h1 className="text-center text-[clamp(3.5rem,14vw,6.5rem)] leading-[0.9] break-words">{title}</h1>
          {description ? <p className="mt-5 text-center text-lg text-muted-foreground">{description}</p> : null}
          <div className="mt-10">{children}</div>
          {footer ? <div className="mt-10 text-center text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </main>
      <footer className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 text-xs text-muted-foreground">
        <nav aria-label="Textos legales" className="flex gap-4">
          <Link href="/legal/privacidad" className="hover:text-foreground">Privacidad</Link>
          <Link href="/legal/terminos" className="hover:text-foreground">Términos</Link>
          <Link href="/legal/aviso-legal" className="hover:text-foreground">Aviso legal</Link>
        </nav>
        {club && !club.whiteLabel ? <PoweredBy tone="dark" /> : <span>by avg</span>}
      </footer>
    </div>
  );
}

function ClubHeader({ club }: { club: AuthClub }) {
  return (
    <p className="flex items-center gap-3">
      {club.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={club.logoUrl} alt="" className="max-h-9 max-w-20 object-contain" />
      ) : (
        <span aria-hidden className="display text-2xl">
          {initials(club.displayName)}
        </span>
      )}
      <span className="hidden whitespace-nowrap sm:inline">{club.displayName}</span>
    </p>
  );
}
