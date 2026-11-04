"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Unexpected errors: no technical details on screen; the digest helps find the log entry. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6">
      <h1 className="text-[clamp(3rem,8vw,5.5rem)]">Algo ha fallado</h1>
      <p className="mt-5 text-lg text-muted-foreground">
        No se ha podido cargar esta página. Vuelve a intentarlo; si sigue pasando, avisa al administrador.
      </p>
      <div className="mt-10 flex gap-3">
        <Button onClick={reset}>Reintentar</Button>
        <Button asChild variant="outline">
          <Link href="/clubs">Ir a tus clubes</Link>
        </Button>
      </div>
      {error.digest ? <p className="mt-8 font-mono text-xs text-muted-foreground">Código: {error.digest}</p> : null}
    </main>
  );
}
