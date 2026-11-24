import "server-only";
import type { SessionUser } from "@/core/auth/session";
import type { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";

/** The person's own Supabase client (see createClient). */
export type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * Who is asking and where. The database client is ALWAYS the person's own
 * session (publishable key + their cookie): every tool reads through Row
 * Level Security, so Volcano can never see more than the person can see
 * in the app. Never put an admin (secret-key) client here.
 */
export type VolcanoScope =
  | { kind: "club"; db: Db; user: SessionUser; ctx: TenantContext; now: Date }
  | { kind: "platform"; db: Db; user: SessionUser; now: Date };

export type ClubScope = Extract<VolcanoScope, { kind: "club" }>;

/** What a tool returns when something fails: the model explains it in plain words. */
export type ToolFailure = { error: string };

/**
 * Runs a tool body and turns any exception into a short message for the
 * model. Details go to the server log only (never table or column names
 * to the person).
 */
export async function safely<T>(name: string, run: () => Promise<T>): Promise<T | ToolFailure> {
  try {
    return await run();
  } catch (e) {
    const code = (e as { code?: string })?.code;
    console.error(`[volcano/${name}]`, code ?? "", e instanceof Error ? e.message : e);
    if (code === "42501") return { error: "No tienes acceso a esta información en el club." };
    return { error: "No he podido consultar esa información ahora mismo. Inténtalo de nuevo en un momento." };
  }
}

/** Throws the Supabase error (so `safely` handles it) or returns the data. */
export function must<T>(res: { data: T | null; error: { code?: string; message: string } | null }): T {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return (res.data ?? ([] as unknown)) as T;
}

/** Like `must`, for `.maybeSingle()`: the row or null. */
export function one<R extends { data: unknown; error: { code?: string; message: string } | null }>(res: R): NonNullable<R["data"]> | null {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return (res.data ?? null) as NonNullable<R["data"]> | null;
}
