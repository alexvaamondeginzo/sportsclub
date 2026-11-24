import type { Sport } from "@/core/sports";

/** Lo que se cuenta en cada deporte de equipo. */
export function gameWords(sport: Sport | null): { score: string; cards: boolean } {
  switch (sport) {
    case "baloncesto":
    case "voleibol":
      return { score: "Puntos", cards: false };
    case "rugby":
      return { score: "Puntos", cards: true };
    default:
      return { score: "Goles", cards: true };
  }
}

export const GAME_STATUS_LABELS = { scheduled: "Por jugar", played: "Jugado", cancelled: "Suspendido" } as const;

/** Fecha y hora del club → «2026-11-28» y «10:30» para los formularios. */
export function zonedParts(iso: string, timeZone: string): { day: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return { day: `${p("year")}-${p("month")}-${p("day")}`, time: `${p("hour")}:${p("minute")}` };
}

/** «Lucía Pérez». */
export const fullName = (p: { first_name: string; last_name: string | null }) => `${p.first_name} ${p.last_name ?? ""}`.trim();
