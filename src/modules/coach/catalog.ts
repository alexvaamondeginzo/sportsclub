import { isSport, SPORT_TERMS, type Sport } from "@/core/sports";

export const PHASES = ["warmup", "main", "cooldown"] as const;
export type Phase = (typeof PHASES)[number];
export const PHASE_LABELS: Record<Phase, string> = { warmup: "Calentamiento", main: "Parte principal", cooldown: "Vuelta a la calma" };

export const CATEGORIES = ["tecnica", "tactica", "fisico", "juego", "coordinacion"] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  tecnica: "Técnica",
  tactica: "Táctica",
  fisico: "Físico",
  juego: "Juego",
  coordinacion: "Coordinación",
};

export const INJURY_KINDS = ["muscle", "ligament", "tendon", "bone", "contusion", "other"] as const;
export type InjuryKind = (typeof INJURY_KINDS)[number];
export const INJURY_LABELS: Record<InjuryKind, string> = {
  muscle: "Muscular",
  ligament: "Ligamento o articulación",
  tendon: "Tendón",
  bone: "Ósea",
  contusion: "Golpe o contusión",
  other: "Otra",
};

export type Criterion = { key: string; label: string };

const c = (key: string, label: string): Criterion => ({ key, label });

/** What a coach scores each term (1 to 5), by sport. */
export function criteriaFor(sport: string | null): Criterion[] {
  if (sport === "lucha_canaria") {
    return [c("tecnica", "Mañas y técnica"), c("fuerza", "Fuerza y condición física"), c("tactica", "Lectura de la agarrada"), c("actitud", "Actitud y esfuerzo"), c("respeto", "Respeto y deportividad")];
  }
  const family = isSport(sport) ? SPORT_TERMS[sport as Sport].family : "team";
  if (family === "individual") {
    return [c("tecnica", "Técnica"), c("fisico", "Condición física"), c("constancia", "Constancia en los entrenos"), c("actitud", "Actitud y esfuerzo"), c("progresion", "Mejora de marcas")];
  }
  if (family === "racket") {
    return [c("tecnica", "Técnica de golpeo"), c("tactica", "Táctica y lectura del punto"), c("fisico", "Condición física"), c("actitud", "Actitud y esfuerzo"), c("competicion", "Mentalidad competitiva")];
  }
  return [c("tecnica", "Técnica"), c("tactica", "Táctica"), c("fisico", "Condición física"), c("actitud", "Actitud y esfuerzo"), c("equipo", "Trabajo en equipo")];
}

export const SCORE_LABELS: Record<number, string> = { 1: "A mejorar", 2: "En progreso", 3: "Bien", 4: "Muy bien", 5: "Excelente" };

export const TERMS = [1, 2, 3] as const;
export const TERM_LABELS: Record<number, string> = {
  1: "1.er trimestre (sep–dic)",
  2: "2.º trimestre (ene–mar)",
  3: "3.er trimestre (abr–jun)",
};

/** The school term of a day: Sept–Dec, Jan–Mar, Apr–Aug. */
export function termOf(day: string): 1 | 2 | 3 {
  const m = Number(day.slice(5, 7));
  return m >= 9 ? 1 : m <= 3 ? 2 : 3;
}

/** Average of the scores, one decimal. */
export function average(scores: Record<string, number>): number | null {
  const v = Object.values(scores);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}
