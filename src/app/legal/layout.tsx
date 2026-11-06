import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";

/** Plain reading layout for the legal texts: one column, generous type. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-3xl px-6 py-8 sm:px-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Wordmark />
        <nav aria-label="Textos legales" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/legal/privacidad" className="underline-offset-4 hover:underline">Privacidad</Link>
          <Link href="/legal/terminos" className="underline-offset-4 hover:underline">Términos</Link>
          <Link href="/legal/aviso-legal" className="underline-offset-4 hover:underline">Aviso legal</Link>
        </nav>
      </header>
      <main className="legal py-12">{children}</main>
    </div>
  );
}
