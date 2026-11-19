import type { ModuleKey, Permission } from "@/core/auth/roles";

/**
 * Navigation of a club, built from data: an entry shows only when the
 * club has its module AND the member has one of its permissions.
 * `built: false` keeps planned screens out of the menu until they exist.
 * (The same checks run again on the server for every page and action.)
 */
export type NavEntry = {
  id: string;
  label: string;
  path: string; // relative to /club/[club]; "/gestion/…" entries form the staff area
  icon: "home" | "users" | "layers" | "user-cog" | "calendar" | "wallet" | "megaphone" | "settings" | "court" | "trophy" | "globe";
  module?: ModuleKey;
  anyPermission?: Permission[];
  built: boolean;
  section: "club" | "admin";
};

export const NAV: NavEntry[] = [
  { id: "home", label: "Inicio", path: "/mi-zona", icon: "home", built: true, section: "club" },
  {
    id: "players",
    label: "Jugadores",
    path: "/gestion/jugadores",
    icon: "users",
    module: "players",
    anyPermission: ["players.read.all", "players.read.assigned"],
    built: true,
    section: "club",
  },
  {
    id: "groups",
    label: "Grupos",
    path: "/gestion/grupos",
    icon: "layers",
    module: "players",
    anyPermission: ["groups.manage", "groups.roster.assigned", "players.read.assigned", "players.read.all"],
    built: true,
    section: "club",
  },
  {
    id: "training",
    label: "Entrenamientos",
    path: "/entrenamientos",
    icon: "calendar",
    module: "training",
    built: true,
    section: "club",
  },
  {
    id: "treasury",
    label: "Tesorería",
    path: "/pagos",
    icon: "wallet",
    module: "treasury",
    anyPermission: ["treasury.read.all"],
    built: true,
    section: "club",
  },
  { id: "comms", label: "Avisos", path: "/avisos", icon: "megaphone", module: "comms", built: true, section: "club" },
  { id: "bookings", label: "Reservas", path: "/reservas", icon: "court", module: "bookings", built: true, section: "club" },
  { id: "tournaments", label: "Torneos", path: "/torneos", icon: "trophy", module: "tournaments", built: true, section: "club" },
  {
    id: "site",
    label: "Web del club",
    path: "/gestion/web",
    icon: "globe",
    anyPermission: ["site.manage"],
    built: true,
    section: "admin",
  },
  {
    id: "members",
    label: "Miembros",
    path: "/gestion/miembros",
    icon: "user-cog",
    anyPermission: ["members.manage"],
    built: true,
    section: "admin",
  },
  {
    id: "settings",
    label: "Ajustes del club",
    path: "/gestion/ajustes",
    icon: "settings",
    anyPermission: ["club.manage"],
    built: true,
    section: "admin",
  },
];

export function visibleNav(ctx: { permissions: ReadonlySet<Permission>; modules: ReadonlySet<ModuleKey> }): NavEntry[] {
  return NAV.filter(
    (e) =>
      e.built &&
      (!e.module || ctx.modules.has(e.module)) &&
      (!e.anyPermission || e.anyPermission.some((p) => ctx.permissions.has(p))),
  );
}
