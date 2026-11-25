import type { Sport } from "@/core/sports";

/** Sports with a fantasy league today. The rest are proposed in docs/FANTASY.md. */
export const FANTASY_SPORTS = ["futbol", "futbol_sala"] as const;
export const fantasySport = (sport: Sport | null): boolean => !!sport && (FANTASY_SPORTS as readonly string[]).includes(sport);

export type FantasyPosition = "gk" | "def" | "mid" | "fwd";
export const POSITIONS: { key: FantasyPosition; label: string; short: string }[] = [
  { key: "gk", label: "Portero", short: "POR" },
  { key: "def", label: "Defensa", short: "DEF" },
  { key: "mid", label: "Centrocampista", short: "MED" },
  { key: "fwd", label: "Delantero", short: "DEL" },
];
export const positionLabel = (p: string | null | undefined) => POSITIONS.find((x) => x.key === p)?.label ?? "—";

/** The scoring table, as shown to players (same numbers as private.fantasy_breakdown). */
export const SCORING: { label: string; values: [number | string, number | string, number | string, number | string] }[] = [
  { label: "Gol", values: ["+10", "+6", "+4", "+3"] },
  { label: "Portería a cero (si juega)", values: ["+5", "+4", "+2", "+1"] },
  { label: "Cada 2 goles en contra (si juega)", values: ["−4", "−3", "−2", "−1"] },
];
export const SCORING_COMMON = [
  "Jugar desde 60 minutos (20 en fútbol sala): +2 · menos: +1 · no jugar: 0",
  "Amarilla: −1 · doble amarilla: −2 · roja directa: −3",
];

export const BREAKDOWN_LABELS: Record<string, string> = {
  goals: "Goles",
  clean_sheet: "Portería a cero",
  conceded: "Goles en contra",
  minutes: "Minutos",
  cards: "Tarjetas",
};

/** «Lucía Pérez», dorsal 10 → «LP10». */
export function suggestAlias(firstName: string, lastName: string | null, dorsal?: number | null): string {
  const clean = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z]/g, "");
  const ini = (clean(firstName).slice(0, 1) + clean(lastName ?? "").slice(0, 1)).toUpperCase() || "JG";
  const base = dorsal !== null && dorsal !== undefined ? `${ini}${dorsal}` : ini;
  return base.length >= 3 ? base : `${base}${Math.floor(10 + Math.random() * 89)}`;
}

export const ALIAS_RE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9._-]{3,20}$/;
