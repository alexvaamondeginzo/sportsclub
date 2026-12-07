import type { ModuleKey, Permission } from "@/core/auth/roles";
import type { Sport, SportTerms } from "@/core/sports";
import { fantasySport } from "@/modules/fantasy/catalog";

/**
 * Navigation of a club, built from data: an entry shows only when the
 * club has its module AND the member has one of its permissions.
 * `built: false` keeps planned screens out of the menu until they exist.
 * Everything sits in one top bar; club settings live in the account menu.
 * (The same checks run again on the server for every page and action.)
 */
export type NavEntry = {
  id: string;
  label: string;
  path: string; // relative to /club/[club]
  icon: "home" | "users" | "layers" | "user-cog" | "calendar" | "wallet" | "megaphone" | "settings" | "court" | "trophy" | "gamepad" | "sticker" | "chart" | "shirt" | "camera";
  module?: ModuleKey;
  anyPermission?: Permission[];
  built: boolean;
  /**
   * "bar": the top bar; "account": the account menu (club settings);
   * "training": a button on the Entrenamientos page (in the bar only when
   * the club has no training module).
   */
  place: "bar" | "account" | "training";
};

export const NAV: NavEntry[] = [
  { id: "home", label: "Inicio", path: "/mi-zona", icon: "home", built: true, place: "bar" },
  {
    id: "players",
    label: "Jugadores",
    path: "/gestion/jugadores",
    icon: "users",
    module: "players",
    anyPermission: ["players.read.all", "players.read.assigned"],
    built: true,
    place: "bar",
  },
  {
    id: "training",
    label: "Entrenamientos",
    path: "/entrenamientos",
    icon: "calendar",
    module: "training",
    built: true,
    place: "bar",
  },
  // R5: «Partidos» (equipo) o «Competiciones» (natación, atletismo, gimnasia). Los deportes de raqueta usan Torneos.
  { id: "competitions", label: "Competición", path: "/competicion", icon: "trophy", module: "competitions", built: true, place: "bar" },
  // Liga fantasy entre clubes (de momento, fútbol y fútbol sala).
  { id: "fantasy", label: "Fantasy", path: "/fantasy", icon: "gamepad", module: "fantasy", built: true, place: "bar" },
  // Álbum de cromos con sobres semanales según la jornada del Fantasy.
  { id: "stickers", label: "Cromos", path: "/cromos", icon: "sticker", module: "stickers", built: true, place: "bar" },
  { id: "tournaments", label: "Torneos", path: "/torneos", icon: "trophy", module: "tournaments", built: true, place: "bar" },
  { id: "bookings", label: "Reservas", path: "/reservas", icon: "court", module: "bookings", built: true, place: "bar" },
  {
    id: "treasury",
    label: "Pagos",
    path: "/pagos",
    icon: "wallet",
    module: "treasury",
    anyPermission: ["treasury.read.all"],
    built: true,
    place: "bar",
  },
  { id: "comms", label: "Avisos", path: "/avisos", icon: "megaphone", module: "comms", built: true, place: "bar" },
  // Equipaciones: las familias piden; quien lleva los pagos gestiona prendas y pedidos.
  // Álbumes de fotos y vídeos de cada equipo y del club.
  { id: "photos", label: "Fotos", path: "/fotos", icon: "camera", module: "photos", built: true, place: "bar" },
  { id: "shop", label: "Tienda", path: "/tienda", icon: "shirt", module: "treasury", built: true, place: "bar" },
  {
    id: "groups",
    label: "Grupos",
    path: "/gestion/grupos",
    icon: "layers",
    module: "players",
    anyPermission: ["groups.manage", "groups.roster.assigned", "players.read.assigned", "players.read.all"],
    built: true,
    place: "training",
  },
  {
    id: "members",
    label: "Equipo",
    path: "/gestion/miembros",
    icon: "user-cog",
    anyPermission: ["members.manage"],
    built: true,
    place: "bar",
  },
  {
    id: "panel",
    label: "Panel del club",
    path: "/gestion/panel",
    icon: "chart",
    anyPermission: ["club.manage"],
    built: true,
    place: "account",
  },
  {
    id: "settings",
    label: "Ajustes del club",
    path: "/gestion/ajustes",
    icon: "settings",
    anyPermission: ["club.manage"],
    built: true,
    place: "account",
  },
];

/**
 * Sections still in progress (they need photos and data we do not have yet).
 * Only platform admins can open them; everyone else sees them with a lock
 * and «Próximamente». Remove an id from here to open it to everybody.
 */
export const PREVIEW_SECTIONS: ReadonlySet<string> = new Set(["fantasy", "stickers"]);

export function visibleNav(ctx: {
  permissions: ReadonlySet<Permission>;
  modules: ReadonlySet<ModuleKey>;
  terms?: Pick<SportTerms, "family">;
  sport?: Sport | null;
}): NavEntry[] {
  return NAV.filter(
    (e) =>
      e.built &&
      // Raqueta: su competición son los Torneos.
      (e.id !== "competitions" || (ctx.terms?.family ?? "racket") !== "racket") &&
      ((e.id !== "fantasy" && e.id !== "stickers") || fantasySport(ctx.sport ?? null)) &&
      (e.id !== "stickers" || ctx.modules.has("fantasy")) &&
      (!e.module || ctx.modules.has(e.module)) &&
      (!e.anyPermission || e.anyPermission.some((p) => ctx.permissions.has(p))),
  );
}

/** The sport's words in the menu: «Equipos»/«Grupos», «Partidos»/«Competiciones». */
export function navLabel(e: NavEntry, terms: Pick<SportTerms, "groups" | "competition">): string {
  if (e.id === "groups") return terms.groups;
  if (e.id === "competitions") return terms.competition;
  return e.label;
}
