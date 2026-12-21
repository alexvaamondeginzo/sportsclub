import type { Role } from "@/core/auth/roles";
import type { Sport } from "@/core/sports";

/**
 * Which tutorial goes with which section. Each tutorial is a set of
 * screenshots in public/tutorials/<id>/ (see docs/DEMO.md, «Tutoriales»),
 * recorded for one profile: the club's board, a coach, or a player and their
 * family. A section shows the tutorial of the most complete profile the
 * person has, falling back to the next one when that profile has none.
 */
type Profile = "directiva" | "entrenador" | "familia";
type ByProfile = Partial<Record<Profile, string>>;

const SECTIONS: Record<string, ByProfile> = {
  "/mi-zona": { directiva: "directiva-inicio", entrenador: "entrenador-inicio", familia: "familia-inicio" },
  "/gestion/jugadores": { directiva: "directiva-jugadores", entrenador: "entrenador-jugadores" },
  "/entrenamientos": { directiva: "directiva-entrenamientos", entrenador: "entrenador-entrenamientos", familia: "familia-entrenamientos" },
  "/pagos": { directiva: "directiva-pagos", familia: "familia-pagos" },
  "/avisos": { directiva: "directiva-avisos", entrenador: "entrenador-avisos", familia: "familia-avisos" },
  "/fotos": { directiva: "directiva-fotos", entrenador: "entrenador-fotos", familia: "familia-fotos" },
  "/tienda": { directiva: "directiva-tienda", familia: "familia-tienda" },
  "/reservas": { directiva: "directiva-reservas", familia: "familia-reservas" },
  "/gestion/miembros": { directiva: "directiva-equipo" },
  "/gestion/panel": { directiva: "directiva-panel" },
  "/gestion/ajustes": { directiva: "directiva-ajustes" },
  "/mi-semana": { familia: "familia-misemana" },
  "/seguimiento": { familia: "familia-seguimiento" },
  "/proteccion": { familia: "familia-proteccion" },
  "/torneos": { directiva: "padel-torneos", entrenador: "padel-torneos" },
};

/** The competition section changes with the sport: matches with its own scoreboard, or competitions by event. */
function competition(sport: Sport | null): ByProfile {
  switch (sport) {
    case "baloncesto":
    case "voleibol":
    case "rugby":
      return { directiva: `${sport}-partidos`, entrenador: `${sport}-partidos`, familia: "familia-partidos" };
    case "futbol":
    case "futbol_sala":
    case "lucha_canaria":
      return { directiva: "directiva-partidos", entrenador: "entrenador-partidos", familia: "familia-partidos" };
    case "natacion":
    case "gimnasia":
      return { directiva: `${sport}-competiciones`, entrenador: `${sport}-competiciones` };
    default:
      return {};
  }
}

function profiles(roles: readonly Role[]): Profile[] {
  if (roles.includes("admin")) return ["directiva", "entrenador", "familia"];
  if (roles.includes("coach")) return ["entrenador", "familia"];
  return ["familia"];
}

/**
 * The tutorial for a page of the club app, or null. `path` is the part after
 * /club/<slug>; subpages share their section's tutorial.
 */
export function tutorialFor(path: string, roles: readonly Role[], sport: Sport | null): string | null {
  const sections: Record<string, ByProfile> = { ...SECTIONS, "/competicion": competition(sport) };
  const key = Object.keys(sections)
    .filter((k) => path === k || path.startsWith(`${k}/`))
    .sort((a, b) => b.length - a.length)[0];
  if (!key) return null;
  for (const p of profiles(roles)) {
    const id = sections[key][p];
    if (id) return id;
  }
  return null;
}

/** One tutorial as stored in public/tutorials/<id>/tutorial.json. */
export type Tutorial = {
  section: string;
  profile: string;
  steps: {
    /** Picture path under /tutorials/<id>/. */
    image: string;
    title: string;
    text: string;
    /** The part of the screen the text is about, as fractions of the picture (x, y, width, height). */
    box: [number, number, number, number] | null;
  }[];
};
