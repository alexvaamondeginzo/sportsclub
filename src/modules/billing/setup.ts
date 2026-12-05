import "server-only";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";

export type SetupStep = { id: string; title: string; detail: string; href: string; done: boolean };

/**
 * The getting-started guide of a club that signed up by itself: each step
 * is done when the data is there (nothing to tick by hand).
 */
export async function setupSteps(ctx: TenantContext): Promise<SetupStep[]> {
  const supabase = await createClient();
  const count = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
  const [branding, groups, players, families, coaches, schedules, fees] = await Promise.all([
    supabase.from("club_branding").select("logo_path").eq("club_id", ctx.clubId).maybeSingle(),
    count(supabase.from("groups").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId)),
    count(supabase.from("players").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId)),
    count(supabase.from("invitations").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).in("role", ["guardian", "player"])),
    count(supabase.from("invitations").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId).eq("role", "coach")),
    ctx.modules.has("training") ? count(supabase.from("training_schedules").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId)) : Promise.resolve(-1),
    ctx.modules.has("treasury") ? count(supabase.from("fee_plans").select("id", { count: "exact", head: true }).eq("club_id", ctx.clubId)) : Promise.resolve(-1),
  ]);
  const base = `/club/${ctx.slug}`;
  const g = ctx.terms.groups.toLowerCase();
  const steps: SetupStep[] = [
    { id: "brand", title: "Tu escudo y tus colores", detail: "La app se viste con la imagen del club, también en el móvil.", href: `${base}/gestion/ajustes`, done: !!branding.data?.logo_path },
    { id: "groups", title: `Crea los ${g}`, detail: `Por categoría o por nivel: cada uno con su horario y sus ${ctx.terms.place === "pista" ? "pistas" : "entrenadores"}.`, href: `${base}/gestion/grupos`, done: groups > 0 },
    { id: "players", title: "Mete a los jugadores", detail: "De uno en uno o todos a la vez desde un Excel (CSV) con nombre, fecha de nacimiento y correo de la familia.", href: `${base}/gestion/jugadores/import`, done: players > 0 },
    { id: "families", title: "Invita a las familias", detail: "Con un botón, todas las que tengan correo. Verán horarios, avisos y recibos.", href: `${base}/gestion/jugadores`, done: families > 0 },
    { id: "coaches", title: "Invita a tus entrenadores", detail: "Cada uno ve sus grupos y pasa lista desde el móvil.", href: `${base}/gestion/miembros`, done: coaches > 0 },
  ];
  if (schedules >= 0) steps.push({ id: "schedule", title: "Pon el horario", detail: "Los entrenamientos de cada semana se crean solos a partir del horario.", href: `${base}/gestion/grupos`, done: schedules > 0 });
  if (fees >= 0) steps.push({ id: "fees", title: "Define las cuotas", detail: "Mensual, trimestral o anual; los recibos se generan solos.", href: `${base}/pagos/fees`, done: fees > 0 });
  if (ctx.billing?.mode === "self") steps.push({ id: "card", title: "Añade la tarjeta", detail: "Antes de que acabe la prueba, para seguir sin cortes. No se cobra nada hasta entonces.", href: `${base}/gestion/suscripcion`, done: ctx.billing.hasCard || ctx.billing.status === "active" });
  return steps;
}
