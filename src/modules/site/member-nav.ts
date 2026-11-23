import "server-only";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import type { TenantContext } from "@/core/tenant/context";
import { visibleNav } from "@/modules/registry";
import type { HeaderMember } from "./components/club-header";

/** The one top bar of a club for this person: only the sections they can open, plus club settings in the account menu. */
export async function headerMember(ctx: TenantContext): Promise<HeaderMember> {
  const supabase = await createClient();
  const [user, { data: myClubs }, { data: unread }] = await Promise.all([
    getSessionUser(),
    supabase.rpc("my_clubs"),
    ctx.modules.has("comms") ? supabase.rpc("my_unread_announcements", { p_club: ctx.clubId }) : Promise.resolve({ data: 0 }),
  ]);
  const nav = visibleNav(ctx);
  const settings = nav.find((e) => e.place === "account");
  return {
    userLabel: user?.fullName || user?.email || "",
    roleLabel: ctx.roles.map((r) => ROLE_LABELS[r]).join(" · "),
    multipleClubs: (myClubs?.length ?? 0) > 1,
    settingsHref: settings ? `/club/${ctx.slug}${settings.path}` : null,
    items: nav
      // Groups live inside Entrenamientos; without that module they keep a place in the bar.
      .filter((e) => e.place === "bar" || (e.place === "training" && !ctx.modules.has("training")))
      .map((e) => ({
        id: e.id,
        // The sport's word: «Equipos» for team sports, «Grupos» for the rest.
        label: e.id === "groups" ? ctx.terms.groups : e.label,
        href: `/club/${ctx.slug}${e.path}`,
        icon: e.icon,
        badge: e.id === "comms" ? (unread ?? 0) : undefined,
      })),
  };
}
