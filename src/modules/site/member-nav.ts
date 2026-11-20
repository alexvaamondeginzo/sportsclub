import "server-only";
import { cache } from "react";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { can, getTenantContext, type TenantContext } from "@/core/tenant/context";
import { visibleNav } from "@/modules/registry";
import type { HeaderMember } from "./components/club-header";

/** Shortcuts offered by the quick search (Ctrl+K), only those this person can use. */
function quickActions(ctx: TenantContext): { label: string; href: string; keywords?: string }[] {
  const base = `/club/${ctx.slug}`;
  const m = (k: Parameters<TenantContext["modules"]["has"]>[0]) => ctx.modules.has(k);
  const out: { label: string; href: string; keywords?: string; ok: boolean }[] = [
    { label: "Nuevo jugador", href: `${base}/gestion/jugadores/new`, keywords: "alta ficha deportista", ok: m("players") && can(ctx, "players.write") },
    { label: "Importar jugadores desde Excel", href: `${base}/gestion/jugadores/import`, keywords: "csv excel subir", ok: m("players") && can(ctx, "players.write") },
    { label: "Nuevo entrenamiento", href: `${base}/entrenamientos/new`, keywords: "sesión horario", ok: m("training") && (can(ctx, "training.manage.all") || can(ctx, "training.manage.assigned")) },
    { label: "Pasar lista / asistencia", href: `${base}/entrenamientos/attendance`, keywords: "asistencia faltas", ok: m("training") && (can(ctx, "attendance.record.all") || can(ctx, "attendance.record.assigned")) },
    { label: "Nuevo aviso", href: `${base}/avisos/new`, keywords: "comunicado mensaje correo", ok: m("comms") && (can(ctx, "comms.send.all") || can(ctx, "comms.send.assigned")) },
    { label: "Nuevo recibo", href: `${base}/pagos/charges/new`, keywords: "cobro cargo cuota licencia", ok: m("treasury") && can(ctx, "treasury.write") },
    { label: "Recibos pendientes", href: `${base}/pagos/charges`, keywords: "deudas morosos cobros", ok: m("treasury") && can(ctx, "treasury.read.all") },
    { label: "Tipos de cuota", href: `${base}/pagos/fees`, keywords: "cuotas mensual precio", ok: m("treasury") && can(ctx, "treasury.write") },
    { label: "Ajustes de pagos", href: `${base}/pagos/settings`, keywords: "iban transferencia recordatorios", ok: m("treasury") && can(ctx, "treasury.write") },
    { label: "Nueva noticia en la web", href: `${base}/gestion/web/noticias/new`, keywords: "post publicar", ok: can(ctx, "site.manage") },
    { label: "Solicitudes de prueba", href: `${base}/gestion/web/solicitudes`, keywords: "prueba gratis lista de espera", ok: can(ctx, "site.manage") },
    { label: "Invitar a alguien al club", href: `${base}/gestion/miembros`, keywords: "entrenador familia acceso invitación", ok: can(ctx, "members.manage") },
    { label: "Colores y logo", href: `${base}/gestion/ajustes`, keywords: "marca imagen", ok: can(ctx, "club.manage") },
    { label: "Nueva reserva", href: `${base}/reservas/new`, keywords: "pista", ok: m("bookings") },
    { label: "Nuevo torneo", href: `${base}/torneos/new`, keywords: "liga competición", ok: m("tournaments") && can(ctx, "tournaments.manage") },
  ];
  return out.filter((a) => a.ok).map((a) => ({ label: a.label, href: a.href, keywords: a.keywords }));
}

/** The header menu for a member of this club: their sections («Mi zona») and, for staff, «Gestión». */
export async function headerMember(ctx: TenantContext): Promise<HeaderMember> {
  const supabase = await createClient();
  const [user, { data: myClubs }, { data: unread }] = await Promise.all([
    getSessionUser(),
    supabase.rpc("my_clubs"),
    ctx.modules.has("comms") ? supabase.rpc("my_unread_announcements", { p_club: ctx.clubId }) : Promise.resolve({ data: 0 }),
  ]);
  return {
    userLabel: user?.fullName || user?.email || "",
    roleLabel: ctx.roles.map((r) => ROLE_LABELS[r]).join(" · "),
    multipleClubs: (myClubs?.length ?? 0) > 1,
    actions: quickActions(ctx),
    canSearch: can(ctx, "players.read.all") || can(ctx, "players.read.assigned") || can(ctx, "groups.manage"),
    items: visibleNav(ctx).map((e) => ({
      id: e.id,
      label: e.label,
      href: `/club/${ctx.slug}${e.path}`,
      icon: e.icon,
      area: e.path.startsWith("/gestion") ? ("admin" as const) : ("zone" as const),
      badge: e.id === "comms" ? (unread ?? 0) : undefined,
    })),
  };
}

/** On public pages: the menu when the visitor is a signed-in member of this club, otherwise null. */
export const memberForPublicPage = cache(async (slug: string): Promise<HeaderMember | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const ctx = await getTenantContext(slug);
  return ctx ? headerMember(ctx) : null;
});
