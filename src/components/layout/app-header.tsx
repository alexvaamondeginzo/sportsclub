import { LogOut } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { signOut } from "@/modules/auth/actions";

/** Top bar for pages outside a club (club picker, platform console). */
export function AppHeader({ email, children }: { email?: string; children?: React.ReactNode }) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:px-6">
        <Wordmark href="/clubs" />
        <nav className="flex flex-1 items-center gap-1 text-sm">{children}</nav>
        {email ? <span className="hidden text-sm text-muted-foreground sm:inline">{email}</span> : null}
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
