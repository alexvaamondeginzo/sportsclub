"use client";

/** Last resort when even the root layout fails. Plain HTML, no app styles. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", maxWidth: 480, margin: "0 auto", color: "#142233" }}>
        <h1 style={{ fontSize: 24 }}>Algo ha fallado</h1>
        <p>No se ha podido cargar la aplicación. Vuelve a intentarlo en unos segundos.</p>
        <button onClick={reset} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #cdd6d2", background: "#fff" }}>
          Reintentar
        </button>
      </body>
    </html>
  );
}
