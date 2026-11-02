import { Suspense } from "react";
import { connection } from "next/server";
import { CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { runHealthChecks } from "@/core/health";

/*
 * Temporary home while the platform is being built: says what this is
 * and whether this deployment is wired to Supabase. Replaced by the
 * public site and the login in phase 4.
 */
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16 sm:px-8">
      <header className="flex items-end justify-between gap-6 border-b pb-6">
        <div>
          <h1 className="court-line inline-block pb-2 text-3xl font-semibold">SportsClub</h1>
          <p className="mt-4 max-w-md text-base text-muted-foreground">
            Gestión de clubes deportivos: jugadores, entrenamientos, asistencia y cuotas, cada club con su propia
            marca.
          </p>
        </div>
        <div className="shrink-0 text-right" aria-label="Fase 3 de 12">
          <span className="figure block text-[4.5rem] text-brand">03</span>
          <span className="text-sm text-muted-foreground">de 12 fases</span>
        </div>
      </header>

      <section className="pt-6" aria-labelledby="estado">
        <h2 id="estado" className="text-lg font-semibold">
          Estado de este despliegue
        </h2>
        <Suspense fallback={<ChecksSkeleton />}>
          <Checks />
        </Suspense>
      </section>

      <p className="mt-10 text-sm text-muted-foreground">
        Proyecto en desarrollo. El acceso para clubes llegará con la fase 4.
      </p>
    </main>
  );
}

async function Checks() {
  await connection();
  const checks = await runHealthChecks();
  return (
    <ul className="mt-3 divide-y border-y">
      {checks.map((c) => (
        <li key={c.id} className="flex items-start gap-3 py-3">
          {c.ok ? (
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          ) : (
            <CircleX className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
          )}
          <div className="min-w-0">
            <p className="font-medium">
              {c.label}
              <span className="sr-only">{c.ok ? ": correcto" : ": pendiente"}</span>
            </p>
            <p className="text-sm text-muted-foreground">{c.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ChecksSkeleton() {
  return (
    <ul className="mt-3 divide-y border-y" aria-busy="true">
      {["Configuración pública de Supabase", "Clave secreta del servidor", "Conexión con Supabase"].map((label) => (
        <li key={label} className="flex items-start gap-3 py-3 text-muted-foreground">
          <CircleDashed className="mt-0.5 size-5 shrink-0 animate-spin" aria-hidden />
          <p className="font-medium">{label}</p>
        </li>
      ))}
    </ul>
  );
}
