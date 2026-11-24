import "server-only";
import { getSessionUser, isPlatformAdmin } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { getTenantContext } from "@/core/tenant/context";
import type { VolcanoScope } from "./scope";

export type ScopeResult =
  | { ok: true; scope: VolcanoScope; clubId: string | null }
  | { ok: false; status: 401 | 403 | 404; message: string };

/**
 * Who is asking and where, verified on the server: the signed-in user
 * (Supabase Auth), their membership of the club (my_club_context in the
 * database) and the module being on. The browser only says which club
 * page it is on; nothing it sends is trusted beyond that.
 */
export async function resolveScope(club: string | null): Promise<ScopeResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, status: 401, message: "Tu sesión ha caducado. Vuelve a entrar para hablar con Volcano." };
  const db = await createClient();
  const now = new Date();
  if (club === null) {
    if (!(await isPlatformAdmin())) return { ok: false, status: 404, message: "No disponible." };
    return { ok: true, scope: { kind: "platform", db, user, now }, clubId: null };
  }
  const ctx = await getTenantContext(club);
  if (!ctx) return { ok: false, status: 404, message: "No encuentro este club." };
  if (!ctx.modules.has("volcano")) {
    return { ok: false, status: 403, message: "Volcano no está activado en este club." };
  }
  return { ok: true, scope: { kind: "club", db, user, ctx, now }, clubId: ctx.clubId };
}
