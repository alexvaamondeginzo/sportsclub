"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Unexpected errors: no technical details on screen; the digest helps find
 * the log entry. A page opened before the site was updated can no longer
 * reach the server when a form is sent: that is not a real failure, so it
 * says so and reloads instead of «retrying» the old page.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const outdated = /Server Action|Failed to find|older or newer deployment/i.test(error.message ?? "");
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6">
      <h1 className="text-[clamp(3rem,8vw,5.5rem)]">{outdated ? "La página se ha actualizado" : "Algo ha fallado"}</h1>
      <p className="mt-5 text-lg text-muted-foreground">
        {outdated
          ? "Hemos mejorado la web mientras la tenías abierta. Recárgala y vuelve a hacerlo; no se ha guardado nada a medias."
          : "No se ha podido cargar esta página. Vuelve a intentarlo; si sigue pasando, avisa al administrador."}
      </p>
      <div className="mt-10 flex gap-3">
        {outdated ? <Button onClick={() => window.location.reload()}>Recargar</Button> : <Button onClick={reset}>Reintentar</Button>}
        <Button asChild variant="outline">
          {outdated ? <Link href="/">Ir al inicio</Link> : <Link href="/clubs">Ir a tus clubes</Link>}
        </Button>
      </div>
      {error.digest ? <p className="mt-8 font-mono text-xs text-muted-foreground">Código: {error.digest}</p> : null}
    </main>
  );
}
