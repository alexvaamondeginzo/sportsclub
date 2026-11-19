/**
 * Where each part of a club lives. Everything sits under the club's own
 * website (/club/<slug>): the public pages, the members' area and, for
 * staff, «Gestión». The old app addresses (/c/<slug>/…) redirect here.
 */
export const CLUB_SECTIONS = {
  training: "entrenamientos",
  announcements: "avisos",
  bookings: "reservas",
  tournaments: "torneos",
  treasury: "pagos",
  players: "gestion/jugadores",
  groups: "gestion/grupos",
  members: "gestion/miembros",
  settings: "gestion/ajustes",
  web: "gestion/web",
} as const;

/** The club's website root (also the revalidation root for everything in the club). */
export const clubRoot = (slug: string) => `/club/${slug}`;

/** The signed-in home of a club: «Mi zona». */
export const clubHome = (slug: string) => `/club/${slug}/mi-zona`;

/**
 * New address for an old /c/<slug>/<section>/… path, or null when the
 * path is not one. Unknown sections land on «Mi zona».
 */
export function legacyClubPath(pathname: string): string | null {
  const m = /^\/c\/([a-z0-9-]+)(?:\/([^/]+))?(\/.*)?$/.exec(pathname);
  if (!m) return null;
  const [, slug, section, rest = ""] = m;
  if (!section) return clubHome(slug);
  const target = CLUB_SECTIONS[section as keyof typeof CLUB_SECTIONS];
  return target ? `/club/${slug}/${target}${rest}` : clubHome(slug);
}
