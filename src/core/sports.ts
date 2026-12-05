/**
 * The sports MAGMA supports (mirrors the check on clubs.sport). Each club
 * has one; it picks the app's words and, from R5, whether the club plays
 * matches (team sports) or enters tournaments/competitions.
 */
export const SPORTS = ["futbol", "futbol_sala", "baloncesto", "voleibol", "rugby", "lucha_canaria", "badminton", "padel", "tenis", "atletismo", "gimnasia", "natacion"] as const;
export type Sport = (typeof SPORTS)[number];

/** team: matches with call-ups · racket: tournaments, courts to book · individual: competitions by event, marks. */
export type SportFamily = "team" | "racket" | "individual";

export type SportTerms = {
  label: string;
  family: SportFamily;
  /** Where they train and play: «campo», «pista», «pabellón»… (lower case, singular). */
  place: string;
  places: string;
  /** «Equipo» for team sports, «Grupo» for the rest. */
  group: string;
  groups: string;
  /** The competition section, from R5. */
  competition: "Partidos" | "Torneos" | "Competiciones";
};

const team = (label: string, place: string, places: string): SportTerms => ({ label, family: "team", place, places, group: "Equipo", groups: "Equipos", competition: "Partidos" });
const racket = (label: string): SportTerms => ({ label, family: "racket", place: "pista", places: "pistas", group: "Grupo", groups: "Grupos", competition: "Torneos" });

export const SPORT_TERMS: Record<Sport, SportTerms> = {
  futbol: team("Fútbol", "campo", "campos"),
  futbol_sala: team("Fútbol sala", "pista", "pistas"),
  baloncesto: team("Baloncesto", "pista", "pistas"),
  voleibol: team("Voleibol", "pista", "pistas"),
  rugby: team("Rugby", "campo", "campos"),
  lucha_canaria: team("Lucha canaria", "terrero", "terreros"),
  badminton: racket("Bádminton"),
  padel: racket("Pádel"),
  tenis: racket("Tenis"),
  atletismo: { label: "Atletismo", family: "individual", place: "pista", places: "pistas", group: "Grupo", groups: "Grupos", competition: "Competiciones" },
  gimnasia: { label: "Gimnasia", family: "individual", place: "gimnasio", places: "gimnasios", group: "Grupo", groups: "Grupos", competition: "Competiciones" },
  natacion: { label: "Natación", family: "individual", place: "piscina", places: "piscinas", group: "Grupo", groups: "Grupos", competition: "Competiciones" },
};

/** Words for a club whose sport is not chosen yet: neutral ones. */
export const DEFAULT_TERMS: SportTerms = { label: "Sin elegir", family: "racket", place: "pista", places: "pistas", group: "Grupo", groups: "Grupos", competition: "Torneos" };

export function isSport(value: unknown): value is Sport {
  return typeof value === "string" && (SPORTS as readonly string[]).includes(value);
}

export function sportTerms(sport: string | null | undefined): SportTerms {
  return isSport(sport) ? SPORT_TERMS[sport] : DEFAULT_TERMS;
}

/** The place with its article: «el campo», «la pista», «la piscina». */
export const placeWithArticle = (place: string) => `${["pista", "piscina"].includes(place) ? "la" : "el"} ${place}`;

/** «pista» → «Pista». */
export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
