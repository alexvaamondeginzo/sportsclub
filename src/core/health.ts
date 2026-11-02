import "server-only";
import { hasPublicEnv, publicEnv } from "@/core/env";
import { hasServerEnv } from "@/core/env.server";

export type HealthCheck = {
  id: "public_env" | "server_env" | "supabase";
  label: string;
  ok: boolean;
  detail: string;
};

/**
 * Deployment health: are the settings present, and does the Supabase
 * project answer? Never returns secret values.
 */
export async function runHealthChecks(): Promise<HealthCheck[]> {
  const publicOk = hasPublicEnv();
  const serverOk = hasServerEnv();

  const checks: HealthCheck[] = [
    {
      id: "public_env",
      label: "Configuración pública de Supabase",
      ok: publicOk,
      detail: publicOk ? "URL y clave pública presentes" : "Faltan NEXT_PUBLIC_SUPABASE_URL o la clave pública",
    },
    {
      id: "server_env",
      label: "Clave secreta del servidor",
      ok: serverOk,
      detail: serverOk ? "Presente (no se muestra)" : "Falta SUPABASE_SECRET_KEY",
    },
  ];

  let supabase: HealthCheck = {
    id: "supabase",
    label: "Conexión con Supabase",
    ok: false,
    detail: "No comprobada: falta la configuración pública",
  };

  if (publicOk) {
    const env = publicEnv();
    try {
      const res = await fetch(new URL("/auth/v1/health", env.NEXT_PUBLIC_SUPABASE_URL), {
        headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      });
      supabase = {
        ...supabase,
        ok: res.ok,
        detail: res.ok ? "El proyecto responde" : `El proyecto respondió con estado ${res.status}`,
      };
    } catch {
      supabase = { ...supabase, detail: "Sin respuesta en 4 segundos" };
    }
  }

  checks.push(supabase);
  return checks;
}
