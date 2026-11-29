import type { Sport } from "@/core/sports";

/**
 * The sheet each team sport fills in after a match: which stats per
 * player and how the score is split (quarters, sets, halves).
 */
export type SheetKind = "football" | "basketball" | "volleyball" | "rugby" | "lucha";

export function sheetKind(sport: Sport | null): SheetKind {
  switch (sport) {
    case "baloncesto":
      return "basketball";
    case "voleibol":
      return "volleyball";
    case "rugby":
      return "rugby";
    case "lucha_canaria":
      return "lucha";
    default:
      return "football";
  }
}

export type PeriodRule = { label: string; regular: number; max: number; name: (n: number) => string };

/** How the score is split, or null when it is not (football, lucha canaria). */
export function periodRule(kind: SheetKind): PeriodRule | null {
  switch (kind) {
    case "basketball":
      return { label: "Cuartos", regular: 4, max: 8, name: (n) => (n <= 4 ? `${n}.º cuarto` : `Prórroga ${n - 4}`) };
    case "volleyball":
      return { label: "Sets", regular: 5, max: 5, name: (n) => `Set ${n}` };
    case "rugby":
      return { label: "Partes", regular: 2, max: 2, name: (n) => (n === 1 ? "1.ª parte" : "2.ª parte") };
    default:
      return null;
  }
}

export type Period = { period: number; score_for: number; score_against: number };

/**
 * The final score from the periods: sets won in volleyball, the sum of
 * points elsewhere. Null when there are no periods.
 */
export function scoreFromPeriods(kind: SheetKind, periods: Period[]): { for: number; against: number } | null {
  if (!periods.length) return null;
  if (kind === "volleyball") {
    return {
      for: periods.filter((p) => p.score_for > p.score_against).length,
      against: periods.filter((p) => p.score_against > p.score_for).length,
    };
  }
  return periods.reduce((acc, p) => ({ for: acc.for + p.score_for, against: acc.against + p.score_against }), { for: 0, against: 0 });
}

/** A volleyball set: to 25 (15 in the fifth), two points clear. */
export function volleyballSetDone(n: number, a: number, b: number): boolean {
  const target = n === 5 ? 15 : 25;
  return Math.max(a, b) >= target && Math.abs(a - b) >= 2;
}

export type SheetStats = {
  points_1: number;
  points_2: number;
  points_3: number;
  tries: number;
  conversions: number;
  penalty_goals: number;
  drop_goals: number;
};

export const basketballPoints = (s: Pick<SheetStats, "points_1" | "points_2" | "points_3">) => s.points_1 + 2 * s.points_2 + 3 * s.points_3;

/** Rugby union: try 5, conversion 2, penalty goal 3, drop goal 3. */
export const rugbyPoints = (s: Pick<SheetStats, "tries" | "conversions" | "penalty_goals" | "drop_goals">) =>
  5 * s.tries + 2 * s.conversions + 3 * s.penalty_goals + 3 * s.drop_goals;

/** FIBA: five personal fouls and the player is out of the game. */
export const BASKETBALL_FOUL_OUT = 5;

/** «Goles», «Puntos», «Luchadores»: what the final score counts. */
export function scoreWord(kind: SheetKind): string {
  return kind === "football" ? "Goles" : kind === "volleyball" ? "Sets" : kind === "lucha" ? "Luchadores" : "Puntos";
}

/** Football and futsal: cards and suspensions. Rugby has cards too, but not accumulation here. */
export const hasCards = (kind: SheetKind) => kind === "football" || kind === "rugby";
export const hasSuspensions = (kind: SheetKind) => kind === "football";

// ------------------------------------------------------------------ fields of the sheet

export type StatColumn =
  | "minutes"
  | "goals"
  | "assists"
  | "yellow_cards"
  | "red_cards"
  | "points_1"
  | "points_2"
  | "points_3"
  | "fouls"
  | "tries"
  | "conversions"
  | "penalty_goals"
  | "drop_goals"
  | "agarradas"
  | "eliminated";

/** One input per player: form key prefix, column, maximum and labels. */
export type SheetField = { key: string; column: StatColumn; max: number; label: string; short: string };

const f = (key: string, column: StatColumn, max: number, label: string, short = label): SheetField => ({ key, column, max, label, short });
const MINUTES = f("min", "minutes", 300, "Minutos");

export const SHEET_FIELDS: Record<SheetKind, SheetField[]> = {
  football: [MINUTES, f("gol", "goals", 200, "Goles"), f("asi", "assists", 200, "Asistencias", "Asist."), f("ama", "yellow_cards", 2, "Amarillas"), f("roj", "red_cards", 1, "Roja")],
  basketball: [
    MINUTES,
    f("t1", "points_1", 200, "Tiros libres anotados", "T1"),
    f("t2", "points_2", 200, "Canastas de 2", "T2"),
    f("t3", "points_3", 200, "Triples", "T3"),
    f("asi", "assists", 200, "Asistencias", "Asist."),
    f("fal", "fouls", 6, "Faltas personales", "Faltas"),
  ],
  volleyball: [MINUTES, f("gol", "goals", 200, "Puntos")],
  rugby: [
    MINUTES,
    f("ens", "tries", 50, "Ensayos"),
    f("con", "conversions", 50, "Conversiones", "Conv."),
    f("gcs", "penalty_goals", 50, "Golpes de castigo", "Golpes"),
    f("drp", "drop_goals", 50, "Drops"),
    f("ama", "yellow_cards", 2, "Amarillas"),
    f("roj", "red_cards", 1, "Roja"),
  ],
  lucha: [f("aga", "agarradas", 50, "Agarradas ganadas", "Agarradas"), f("tum", "eliminated", 24, "Luchadores tumbados", "Tumbados")],
};

export type StatLine = Record<StatColumn, number | null>;

/**
 * Basketball and rugby keep the points each player scored in `goals` too,
 * so the season charts (top scorers) work the same for every sport.
 */
export function derivedGoals(kind: SheetKind, s: Partial<StatLine>): number | null {
  const n = (k: StatColumn) => s[k] ?? 0;
  if (kind === "basketball") return basketballPoints({ points_1: n("points_1"), points_2: n("points_2"), points_3: n("points_3") });
  if (kind === "rugby") return rugbyPoints({ tries: n("tries"), conversions: n("conversions"), penalty_goals: n("penalty_goals"), drop_goals: n("drop_goals") });
  return null;
}
