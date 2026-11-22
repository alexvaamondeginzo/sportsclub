/**
 * Where each part of a club lives, under /club/<slug> (the club's private
 * app). The old app addresses (/c/<slug>/…) redirect here.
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
} as const;

/** The club's root (it opens «Inicio»; also the revalidation root for everything in the club). */
export const clubRoot = (slug: string) => `/club/${slug}`;

/** The home of a club: «Inicio». */
export const clubHome = (slug: string) => `/club/${slug}/mi-zona`;

/**
 * New address for an old /c/<slug>/<section>/… path, or null when the
 * path is not one. Unknown sections land on «Inicio».
 */
export function legacyClubPath(pathname: string): string | null {
  // Clubs have no public website any more: its old pages (and the bare club address) open «Inicio».
  const site = /^\/club\/([a-z0-9-]+)(?:\/(?:escuela|noticias(?:\/[^/]*)?|privacidad))?\/?$/.exec(pathname);
  if (site) return clubHome(site[1]);
  const m = /^\/c\/([a-z0-9-]+)(?:\/([^/]+))?(\/.*)?$/.exec(pathname);
  if (!m) return null;
  const [, slug, section, rest = ""] = m;
  if (!section) return clubHome(slug);
  const target = CLUB_SECTIONS[section as keyof typeof CLUB_SECTIONS];
  return target ? `/club/${slug}/${target}${rest}` : clubHome(slug);
}
