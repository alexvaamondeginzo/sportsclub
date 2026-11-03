import Link from "next/link";
import { LogOut } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/auth/actions";

/** Top bar for pages outside a club (club picker, platform console). */
export function AppHeader({ email, children }: { email?: string; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 bg-rail/95 shadow-[0_1px_0_rgb(255_255_255_/_0.05)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-8">
        <Wordmark href="/clubs" />
        <nav className="flex flex-1 items-center gap-1 text-sm">{children}</nav>
        {email ? (
          <Link href="/account" className="hidden rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground sm:inline">
            {email}
          </Link>
        ) : null}
        <SignOutButton />
      </div>
    </header>
  );
}

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form action={signOut}>
      <Button type="submit" variant="ghost" size={compact ? "icon" : "sm"} aria-label="Cerrar sesión">
        <LogOut aria-hidden />
        {compact ? null : <span>Salir</span>}
      </Button>
    </form>
  );
}
