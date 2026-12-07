import "server-only";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser, isPlatformAdmin } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { PREVIEW_SECTIONS, navLabel, visibleNav } from "@/modules/registry";
import { volcanoSuggestions } from "@/modules/volcano/suggestions";
import type { HeaderMember } from "./components/club-header";

/** The one top bar of a club for this person: only the sections they can open, plus club settings in the account menu. */
export async function headerMember(ctx: TenantContext): Promise<HeaderMember> {
  const supabase = await createClient();
  const [user, { data: myClubs }, { data: unread }, platformAdmin] = await Promise.all([
    getSessionUser(),
    supabase.rpc("my_clubs"),
    ctx.modules.has("comms") ? supabase.rpc("my_unread_announcements", { p_club: ctx.clubId }) : Promise.resolve({ data: 0 }),
    isPlatformAdmin(),
  ]);
  const nav = visibleNav(ctx);
  const settings = nav.find((e) => e.id === "settings");
  const volcano = ctx.modules.has("volcano")
    ? {
        firstName: user?.fullName ? user.fullName.split(" ")[0] : null,
        suggestions: volcanoSuggestions({
          roles: ctx.roles,
          modules: ctx.modules,
          family: ctx.terms.family,
          place: ctx.terms.place,
          canSeeTreasury: ctx.modules.has("treasury") && ctx.permissions.has("treasury.read.all"),
        }),
      }
    : null;
  const items: HeaderMember["items"] = nav
    // Groups live inside Entrenamientos; without that module they keep a place in the bar.
    .filter((e) => e.place === "bar" || (e.place === "training" && !ctx.modules.has("training")))
    .map((e) => ({
      id: e.id,
      // The sport's words: «Equipos»/«Grupos», «Partidos»/«Competiciones».
      label: navLabel(e, ctx.terms),
      href: `/club/${ctx.slug}${e.path}`,
      icon: e.icon,
      badge: e.id === "comms" ? (unread ?? 0) : undefined,
      // Sections in progress: a lock for everyone but the platform admins.
      locked: !platformAdmin && PREVIEW_SECTIONS.has(e.id),
    }));
  // Families and players: their whole week in one place, right after Inicio.
  if (ctx.roles.includes("guardian") || ctx.roles.includes("player")) {
    items.splice(1, 0, { id: "week", label: "Mi semana", href: `/club/${ctx.slug}/mi-semana`, icon: "calendar" });
    if (ctx.modules.has("training")) {
      items.splice(2, 0, { id: "followup", label: "Seguimiento", href: `/club/${ctx.slug}/seguimiento`, icon: "chart" });
    }
  }
  return {
    volcano,
    userLabel: user?.fullName || user?.email || "",
    roleLabel: ctx.roles.map((r) => ROLE_LABELS[r]).join(" · "),
    multipleClubs: (myClubs?.length ?? 0) > 1,
    settingsHref: settings ? `/club/${ctx.slug}${settings.path}` : null,
    panelHref: nav.some((e) => e.id === "panel") ? `/club/${ctx.slug}/gestion/panel` : null,
    subscriptionHref: ctx.permissions.has("club.manage") ? `/club/${ctx.slug}/gestion/suscripcion` : null,
    protectionHref: `/club/${ctx.slug}/proteccion`,
    items,
  };
}
