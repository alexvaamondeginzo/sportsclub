import { MagmaLogo } from "@/components/brand/magma-logo";
import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { runHealthChecks } from "@/core/health";

export const metadata: Metadata = { title: "Estado" };

/** Deployment status: whether this deployment is wired to Supabase. */
export default function StatusPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6 py-16 sm:px-8">
      <header className="flex items-end justify-between gap-6 border-b border-white/15 pb-8">
        <div>
          <h1>
            <span className="sr-only">MAGMA</span>
            <MagmaLogo tone="dark" title={null} className="w-40" />
          </h1>
          <p className="mt-4 max-w-md text-base text-muted-foreground">
            Gestión de clubes deportivos: jugadores, entrenamientos, asistencia y cuotas, cada club con su propia
            marca.
          </p>
        </div>
        <div className="shrink-0 text-right" aria-label="Fase 12 de 12">
          <span className="figure block text-[5.5rem]">12</span>
          <span className="text-sm text-muted-foreground">de 12 fases</span>
        </div>
      </header>

      <section className="pt-6" aria-labelledby="estado">
        <h2 id="estado" className="text-3xl">
          Estado de este despliegue
        </h2>
        <Suspense fallback={<ChecksSkeleton />}>
          <Checks />
        </Suspense>
      </section>

      <p className="mt-10 text-sm text-muted-foreground">Proyecto en desarrollo.</p>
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
            <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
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
