import Link from "next/link";
import { LogOut } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { signOut } from "@/modules/auth/actions";

/** The glass bar for pages outside a club (club picker, platform console, account). */
export function AppHeader({ email, children, leading }: { email?: string; children?: React.ReactNode; leading?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex justify-center px-3 pt-3 sm:pt-5">
      <div className="glass-bar flex h-14 max-w-full min-w-0 items-center gap-x-5 rounded-full py-2 pr-2 pl-6 text-[0.95rem] font-medium">
        {leading}
        <Wordmark href="/clubs" className="w-[4.5rem] shrink-0" />
        <nav className="flex min-w-0 items-center gap-x-5 text-[#d6d6da]">
          {children}
          <Link href="/clubs" className="hidden whitespace-nowrap hover:text-white sm:inline">
            Tus clubes
          </Link>
          {email ? (
            <Link href="/account" className="whitespace-nowrap hover:text-white" title={email}>
              Mi cuenta
            </Link>
          ) : null}
        </nav>
        <SignOutButton compact />
      </div>
    </header>
  );
}

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className={
          compact
            ? "display flex h-10 items-center rounded-full bg-foreground px-5 text-base text-background hover:opacity-90"
            : "display inline-flex h-12 items-center gap-2 px-7 text-lg text-foreground shadow-[inset_0_0_0_1px_rgb(242_232_220_/_0.5)] hover:bg-foreground hover:text-background"
        }
      >
        {compact ? null : <LogOut aria-hidden className="size-4" strokeWidth={1.25} />}
        <span>Salir</span>
        <span className="sr-only"> (cerrar sesión)</span>
      </button>
    </form>
  );
}
