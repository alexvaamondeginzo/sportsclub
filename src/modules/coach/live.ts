import type { SheetKind, StatColumn } from "@/modules/competitions/sport-rules";

export type LiveEvent = {
  id: string;
  minute: number;
  kind: string;
  side: string | null;
  points: number | null;
  player_id?: string | null;
  player_out_id?: string | null;
};

/** The score buttons of each sport: label and points. */
export function scoreButtons(kind: SheetKind): { label: string; points: number }[] {
  switch (kind) {
    case "basketball":
      return [
        { label: "Tiro libre", points: 1 },
        { label: "Canasta de 2", points: 2 },
        { label: "Triple", points: 3 },
      ];
    case "rugby":
      return [
        { label: "Ensayo", points: 5 },
        { label: "Conversión", points: 2 },
        { label: "Golpe o drop", points: 3 },
      ];
    case "volleyball":
      return [{ label: "Punto", points: 1 }];
    case "lucha":
      return [{ label: "Luchador tumbado", points: 1 }];
    default:
      return [{ label: "Gol", points: 1 }];
  }
}

export const hasLiveCards = (kind: SheetKind) => kind === "football" || kind === "rugby";

export function liveScore(events: Pick<LiveEvent, "kind" | "side" | "points">[]): { for: number; against: number } {
  let f = 0;
  let a = 0;
  for (const e of events) {
    if (e.kind !== "score" || !e.points) continue;
    if (e.side === "for") f += e.points;
    else a += e.points;
  }
  return { for: f, against: a };
}

/** Minutes since the start (0 before), capped at 200. */
export function liveMinute(startedAt: string | null, now: number): number {
  if (!startedAt) return 0;
  return Math.max(0, Math.min(200, Math.floor((now - new Date(startedAt).getTime()) / 60_000)));
}

/**
 * The match sheet of each player from the live events: what is written in
 * game_players when the match ends. Only the columns the sport uses.
 */
export function statsFromEvents(kind: SheetKind, events: LiveEvent[]): Map<string, Partial<Record<StatColumn, number>>> {
  const out = new Map<string, Partial<Record<StatColumn, number>>>();
  const add = (player: string, col: StatColumn, n = 1) => {
    const row = out.get(player) ?? {};
    row[col] = (row[col] ?? 0) + n;
    out.set(player, row);
  };
  for (const e of events) {
    if (!e.player_id) continue;
    if (e.kind === "yellow") add(e.player_id, "yellow_cards");
    if (e.kind === "red") add(e.player_id, "red_cards");
    if (e.kind !== "score" || e.side !== "for" || !e.points) continue;
    if (kind === "basketball") {
      add(e.player_id, e.points === 3 ? "points_3" : e.points === 2 ? "points_2" : "points_1");
      add(e.player_id, "goals", e.points);
    } else if (kind === "rugby") {
      add(e.player_id, e.points === 5 ? "tries" : e.points === 2 ? "conversions" : "penalty_goals");
      add(e.player_id, "goals", e.points);
    } else if (kind === "lucha") {
      add(e.player_id, "eliminated");
    } else {
      add(e.player_id, "goals", e.points);
    }
  }
  for (const row of out.values()) {
    if (row.yellow_cards !== undefined) row.yellow_cards = Math.min(2, row.yellow_cards);
    if (row.red_cards !== undefined) row.red_cards = Math.min(1, row.red_cards);
  }
  return out;
}

/** Columns the live sheet fills (zeroed for called-up players without events). */
export function liveColumns(kind: SheetKind): StatColumn[] {
  switch (kind) {
    case "basketball":
      return ["points_1", "points_2", "points_3", "goals"];
    case "rugby":
      return ["tries", "conversions", "penalty_goals", "goals", "yellow_cards", "red_cards"];
    case "lucha":
      return ["eliminated"];
    case "volleyball":
      return ["goals"];
    default:
      return ["goals", "yellow_cards", "red_cards"];
  }
}
