import { isBetter, type Mark } from "./events";

// ------------------------------------------------------------------ partidos

export type Outcome = "win" | "draw" | "loss";
export type PlayedGame = { id: string; starts_at: string; score_for: number; score_against: number };

export const OUTCOME_LABELS: Record<Outcome, string> = { win: "Victoria", draw: "Empate", loss: "Derrota" };
export const OUTCOME_SHORT: Record<Outcome, string> = { win: "V", draw: "E", loss: "D" };

export function outcome(g: { score_for: number; score_against: number }): Outcome {
  return g.score_for > g.score_against ? "win" : g.score_for < g.score_against ? "loss" : "draw";
}

export type TeamRecord = {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  scored: number;
  conceded: number;
  /** The run the team is on now: «3 victorias seguidas», «2 sin perder»… */
  current: { outcome: Outcome; length: number } | null;
  /** Unbeaten games in a row up to today. */
  unbeaten: number;
  /** Longest run of wins this season. */
  bestWinStreak: number;
  /** Last five results, oldest first. */
  form: Outcome[];
};

/** Season summary from played games (any order). */
export function teamRecord(games: PlayedGame[]): TeamRecord {
  const sorted = [...games].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const outcomes = sorted.map(outcome);
  let bestWinStreak = 0;
  let run = 0;
  for (const o of outcomes) {
    run = o === "win" ? run + 1 : 0;
    bestWinStreak = Math.max(bestWinStreak, run);
  }
  let current: TeamRecord["current"] = null;
  if (outcomes.length) {
    const last = outcomes[outcomes.length - 1];
    let n = 0;
    for (let i = outcomes.length - 1; i >= 0 && outcomes[i] === last; i--) n++;
    current = { outcome: last, length: n };
  }
  let unbeaten = 0;
  for (let i = outcomes.length - 1; i >= 0 && outcomes[i] !== "loss"; i--) unbeaten++;
  return {
    played: sorted.length,
    wins: outcomes.filter((o) => o === "win").length,
    draws: outcomes.filter((o) => o === "draw").length,
    losses: outcomes.filter((o) => o === "loss").length,
    scored: sorted.reduce((s, g) => s + g.score_for, 0),
    conceded: sorted.reduce((s, g) => s + g.score_against, 0),
    current,
    unbeaten,
    bestWinStreak,
    form: outcomes.slice(-5),
  };
}

/** «3 victorias seguidas», «1 derrota», «2 empates seguidos». */
export function streakText(c: TeamRecord["current"]): string {
  if (!c) return "Sin partidos jugados";
  const words: Record<Outcome, [string, string]> = {
    win: ["victoria", "victorias"],
    draw: ["empate", "empates"],
    loss: ["derrota", "derrotas"],
  };
  const [one, many] = words[c.outcome];
  if (c.length === 1) return `1 ${one}`;
  return `${c.length} ${many} ${c.outcome === "win" ? "seguidas" : c.outcome === "loss" ? "seguidas" : "seguidos"}`;
}

export type StatLine = {
  player_id: string;
  game_id: string;
  starter: boolean;
  minutes: number | null;
  goals: number;
  assists: number;
  yellow_cards: number;
  red_cards: number;
};

export type PlayerTotals = {
  player_id: string;
  calledUp: number;
  starts: number;
  minutes: number;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
};

/** Season totals per player, from the rows of played games only. */
export function playerTotals(lines: StatLine[], playedGameIds: ReadonlySet<string>): PlayerTotals[] {
  const by = new Map<string, PlayerTotals>();
  for (const l of lines) {
    if (!playedGameIds.has(l.game_id)) continue;
    const t = by.get(l.player_id) ?? { player_id: l.player_id, calledUp: 0, starts: 0, minutes: 0, goals: 0, assists: 0, yellow: 0, red: 0 };
    t.calledUp++;
    if (l.starter) t.starts++;
    t.minutes += l.minutes ?? 0;
    t.goals += l.goals;
    t.assists += l.assists;
    t.yellow += l.yellow_cards;
    t.red += l.red_cards;
    by.set(l.player_id, t);
  }
  return [...by.values()];
}

// ------------------------------------------------------------------ marcas

export type ResultRow = Mark & {
  id: string;
  player_id: string;
  event: string;
  meet_id: string;
  held_on: string;
  pool_length: number | null;
};

/** Best mark of each player in each event (and pool, for swimming). Key: `${player}|${event}|${pool}`. */
export function personalBests<T extends ResultRow>(rows: T[], byPool: boolean): Map<string, T> {
  const best = new Map<string, T>();
  for (const r of rows) {
    const key = `${r.player_id}|${r.event}|${byPool ? (r.pool_length ?? "") : ""}`;
    const prev = best.get(key);
    // Same mark: the earliest one counts.
    if (!prev || isBetter(r, prev) || (!isBetter(prev, r) && r.held_on < prev.held_on)) best.set(key, r);
  }
  return best;
}

/** Is this result the player's best (so far, in its event and pool)? */
export function isPersonalBest(r: ResultRow, bests: Map<string, ResultRow>, byPool: boolean): boolean {
  return bests.get(`${r.player_id}|${r.event}|${byPool ? (r.pool_length ?? "") : ""}`)?.id === r.id;
}
