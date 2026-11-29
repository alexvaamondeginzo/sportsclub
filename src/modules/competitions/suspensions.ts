/**
 * Sanciones por tarjetas (fútbol y fútbol sala), calculadas a partir de las
 * fichas de los partidos jugados:
 *
 *   - cada `cycle` amarillas acumuladas en una competición, 1 partido;
 *   - doble amarilla en un partido (expulsión), 1 partido, y esas dos
 *     amarillas no cuentan para el ciclo;
 *   - roja directa, 1 partido (el comité puede poner más; eso se apunta aparte).
 *
 * Una sanción se cumple en el siguiente partido jugado de la misma
 * competición y el mismo equipo. Es una ayuda para el entrenador: manda
 * siempre lo que diga la federación.
 */
export type CardLine = { playerId: string; gameId: string; yellow: number; red: number };
export type CardGame = { id: string; startsAt: string; competition: string | null; groupId: string | null; status: "scheduled" | "played" | "cancelled" };

export type Sanction = { gameId: string; startsAt: string; reason: "cycle" | "double_yellow" | "red"; servedIn: string | null };

export type PlayerCards = {
  playerId: string;
  competition: string | null;
  groupId: string | null;
  /** Amarillas que cuentan para el ciclo en esta competición. */
  yellows: number;
  /** Las que faltan para la próxima sanción. */
  untilNext: number;
  sanctions: Sanction[];
  /** Partidos de sanción aún sin cumplir. */
  pending: number;
};

export const SANCTION_LABELS: Record<Sanction["reason"], string> = {
  cycle: "Ciclo de amarillas",
  double_yellow: "Doble amarilla",
  red: "Roja directa",
};

const key = (competition: string | null, groupId: string | null) => `${competition ?? ""}|${groupId ?? ""}`;

export function cardSummary(lines: CardLine[], games: CardGame[], cycle: number): PlayerCards[] {
  const byId = new Map(games.map((g) => [g.id, g]));
  const played = games.filter((g) => g.status === "played").sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id));
  const buckets = new Map<string, { playerId: string; game: CardGame; yellow: number; red: number }[]>();
  for (const l of lines) {
    const game = byId.get(l.gameId);
    if (!game || game.status !== "played" || (l.yellow === 0 && l.red === 0)) continue;
    const k = `${l.playerId}#${key(game.competition, game.groupId)}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k)!.push({ playerId: l.playerId, game, yellow: l.yellow, red: l.red });
  }

  const out: PlayerCards[] = [];
  for (const rows of buckets.values()) {
    rows.sort((a, b) => a.game.startsAt.localeCompare(b.game.startsAt));
    const { playerId } = rows[0];
    const { competition, groupId } = rows[0].game;
    let yellows = 0;
    const sanctions: Sanction[] = [];
    for (const r of rows) {
      const add = (reason: Sanction["reason"]) => sanctions.push({ gameId: r.game.id, startsAt: r.game.startsAt, reason, servedIn: null });
      if (r.yellow >= 2) add("double_yellow");
      else if (r.yellow === 1) {
        yellows += 1;
        if (yellows % cycle === 0) add("cycle");
      }
      if (r.red >= 1) add("red");
    }
    // Each sanction is served in the next played game of the same competition and team.
    const later = played.filter((g) => key(g.competition, g.groupId) === key(competition, groupId));
    let i = 0;
    for (const s of sanctions) {
      while (i < later.length && later[i].startsAt <= s.startsAt) i++;
      if (i < later.length) s.servedIn = later[i++].id;
    }
    out.push({
      playerId,
      competition,
      groupId,
      yellows,
      untilNext: cycle - (yellows % cycle),
      sanctions,
      pending: sanctions.filter((s) => !s.servedIn).length,
    });
  }
  return out.sort((a, b) => b.pending - a.pending || b.yellows - a.yellows);
}

/** Players with a match still to serve for this competition and team. */
export function suspendedFor(summary: PlayerCards[], competition: string | null, groupId: string | null): Set<string> {
  return new Set(summary.filter((s) => s.pending > 0 && key(s.competition, s.groupId) === key(competition, groupId)).map((s) => s.playerId));
}
