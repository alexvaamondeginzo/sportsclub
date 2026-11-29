/**
 * Ranking de raqueta a partir de los partidos jugados en los torneos del
 * club. Sistema Elo: todos empiezan con 1000; ganar a alguien mejor
 * clasificado da más puntos que ganar a alguien peor. En dobles, cada
 * pareja vale la media de sus dos jugadores, y aparte hay un ranking de
 * parejas fijas.
 */
export type RankMatch = {
  match_id: string;
  played_at: string;
  play: string;
  side_a: string[];
  side_b: string[];
  names_a: string[];
  names_b: string[];
  winner: string;
};

export type RankRow = { key: string; ids: string[]; name: string; rating: number; played: number; won: number; lost: number };

export const START_RATING = 1000;
export const K_FACTOR = 32;

export const expected = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));

type Side = { key: string; ids: string[]; name: string }[];

function rank(matches: RankMatch[], sides: (m: RankMatch, s: "a" | "b") => Side): RankRow[] {
  const rows = new Map<string, RankRow>();
  const get = (e: { key: string; ids: string[]; name: string }) => {
    if (!rows.has(e.key)) rows.set(e.key, { ...e, rating: START_RATING, played: 0, won: 0, lost: 0 });
    return rows.get(e.key)!;
  };
  const ordered = [...matches].sort((x, y) => x.played_at.localeCompare(y.played_at) || x.match_id.localeCompare(y.match_id));
  for (const m of ordered) {
    if (m.winner !== "a" && m.winner !== "b") continue;
    const sideA = sides(m, "a");
    const sideB = sides(m, "b");
    if (!sideA.length || !sideB.length) continue;
    const a = sideA.map(get);
    const b = sideB.map(get);
    const avg = (r: RankRow[]) => r.reduce((s, x) => s + x.rating, 0) / r.length;
    const ea = expected(avg(a), avg(b));
    const sa = m.winner === "a" ? 1 : 0;
    const delta = K_FACTOR * (sa - ea);
    for (const r of a) {
      r.rating += delta;
      r.played++;
      if (sa) r.won++;
      else r.lost++;
    }
    for (const r of b) {
      r.rating -= delta;
      r.played++;
      if (sa) r.lost++;
      else r.won++;
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, rating: Math.round(r.rating) }))
    .sort((x, y) => y.rating - x.rating || y.won - x.won || x.name.localeCompare(y.name));
}

/** Individual ranking for singles or doubles. */
export function playerRanking(matches: RankMatch[], play: "singles" | "doubles"): RankRow[] {
  return rank(
    matches.filter((m) => m.play === play),
    (m, s) => {
      const ids = s === "a" ? m.side_a : m.side_b;
      const names = s === "a" ? m.names_a : m.names_b;
      return ids.map((id, i) => ({ key: id, ids: [id], name: names[i] ?? "Jugador" }));
    },
  );
}

/** Ranking of fixed doubles pairs (the same two players, in any order). */
export function pairRanking(matches: RankMatch[]): RankRow[] {
  return rank(
    matches.filter((m) => m.play === "doubles"),
    (m, s) => {
      const ids = s === "a" ? m.side_a : m.side_b;
      const names = s === "a" ? m.names_a : m.names_b;
      if (ids.length !== 2) return [];
      const order = ids[0] < ids[1] ? [0, 1] : [1, 0];
      return [{ key: order.map((i) => ids[i]).join("+"), ids: order.map((i) => ids[i]), name: order.map((i) => names[i] ?? "Jugador").join(" / ") }];
    },
  );
}
