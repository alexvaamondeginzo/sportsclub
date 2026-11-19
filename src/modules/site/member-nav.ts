import "server-only";
import { cache } from "react";
import { ROLE_LABELS } from "@/core/auth/roles";
import { getSessionUser } from "@/core/auth/session";
import { createClient } from "@/core/db/server";
import { getTenantContext, type TenantContext } from "@/core/tenant/context";
import { visibleNav } from "@/modules/registry";
import type { HeaderMember } from "./components/club-header";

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
