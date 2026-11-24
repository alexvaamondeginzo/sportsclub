import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { signOut } from "@/modules/auth/actions";

/** Top bar for pages outside a club (club picker, platform console, account). */
export function AppHeader({ email, children, leading }: { email?: string; children?: React.ReactNode; leading?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-[#0b0b0c]/95 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-[1400px] items-center gap-6 px-5 md:px-12">
        {leading}
        <Wordmark href="/clubs" />
        <nav className="flex flex-1 items-center gap-4">{children}</nav>
        {email ? (
          <Link href="/account" className="hidden items-center gap-2 text-foreground/80 hover:text-foreground sm:flex">
            <UserRound className="size-5" aria-hidden strokeWidth={1.25} />
            {email}
          </Link>
        ) : null}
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
        aria-label="Cerrar sesión"
        className={
          compact
            ? "flex size-10 items-center justify-center text-foreground/80 hover:text-foreground"
            : "display inline-flex h-12 items-center gap-2 px-7 text-lg text-foreground shadow-[inset_0_0_0_1px_rgb(242_232_220_/_0.5)] hover:bg-foreground hover:text-background"
        }
      >
        <LogOut aria-hidden className={compact ? "size-6" : "size-4"} strokeWidth={1.25} />
        {compact ? null : <span>Salir</span>}
      </button>
    </form>
  );
}
