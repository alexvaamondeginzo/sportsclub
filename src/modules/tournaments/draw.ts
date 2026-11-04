/**
 * Tournament draws, standings and scores. Pure functions (no I/O), so
 * every format is unit-tested; the server action stores the result with
 * public.save_draw, which checks permissions and that every side belongs
 * to the tournament.
 */

export type Rng = () => number;

export type DrawMatch = {
  key: string;
  stage: "knockout" | "group" | "league" | "americano";
  round: number;
  position: number;
  group_no?: number | null;
  entry_a?: string | null;
  entry_b?: string | null;
  players_a?: [string, string];
  players_b?: [string, string];
  status?: "pending" | "bye";
  winner?: "a" | "b" | null;
  next_key?: string | null;
  next_slot?: "a" | "b" | null;
};

export type Seeded = { id: string; seed?: number | null };

/** Fisher–Yates with an injectable random source (tests pass a fixed one). */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const nextPow2 = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(2, n)));

/**
 * Seed numbers in bracket order, so that 1 and 2 can only meet in the
 * final, 1–4 in the semis, and so on: size 8 → [1,8,4,5,2,7,3,6].
 */
export function bracketOrder(size: number): number[] {
  let order = [1, 2];
  while (order.length < size) {
    const n = order.length * 2 + 1;
    order = order.flatMap((s) => [s, n - s]);
  }
  return order;
}

/** Seeded entries first (by seed), then the rest in random order. */
export function seedOrder(entries: readonly Seeded[], rng: Rng = Math.random): string[] {
  const seeded = entries.filter((e) => e.seed != null).sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0));
  const rest = shuffle(
    entries.filter((e) => e.seed == null),
    rng,
  );
  return [...seeded, ...rest].map((e) => e.id);
}

export const ROUND_NAMES: Record<number, string> = { 1: "Final", 2: "Semifinales", 4: "Cuartos de final", 8: "Octavos de final", 16: "Dieciseisavos" };

/** "Final", "Semifinales"… for a round of a bracket with `rounds` rounds. */
export function roundName(round: number, rounds: number): string {
  const matches = 2 ** (rounds - round);
  return ROUND_NAMES[matches] ?? `Ronda ${round}`;
}

/**
 * Single-elimination bracket. `ordered` is the list of entry ids from
 * best to worst seed. Top seeds get the byes; a bye already puts its
 * player in the next round.
 */
export function knockoutDraw(ordered: readonly string[], keyPrefix = "k"): DrawMatch[] {
  if (ordered.length < 2) throw new Error("A bracket needs at least two entries.");
  const size = nextPow2(ordered.length);
  const rounds = Math.log2(size);
  const slots = bracketOrder(size).map((seedNo) => ordered[seedNo - 1] ?? null);
  const key = (r: number, p: number) => `${keyPrefix}-${r}-${p}`;
  const matches: DrawMatch[] = [];
  for (let r = 1; r <= rounds; r++) {
    const count = size / 2 ** r;
    for (let p = 1; p <= count; p++) {
      matches.push({
        key: key(r, p),
        stage: "knockout",
        round: r,
        position: p,
        entry_a: null,
        entry_b: null,
        next_key: r < rounds ? key(r + 1, Math.ceil(p / 2)) : null,
        next_slot: r < rounds ? (p % 2 === 1 ? "a" : "b") : null,
      });
    }
  }
  const byKey = new Map(matches.map((m) => [m.key, m]));
  for (let p = 1; p <= size / 2; p++) {
    const m = byKey.get(key(1, p))!;
    const a = slots[2 * (p - 1)];
    const b = slots[2 * (p - 1) + 1];
    m.entry_a = a;
    m.entry_b = b;
    if (a === null || b === null) {
      // With fewer than half byes, a match never has two empty sides.
      m.status = "bye";
      m.winner = a !== null ? "a" : "b";
      const next = m.next_key ? byKey.get(m.next_key) : undefined;
      if (next) next[m.next_slot === "a" ? "entry_a" : "entry_b"] = a ?? b;
    }
  }
  return matches;
}

/** Round robin by the circle method: every pair meets once; odd counts get a rest each round. */
export function roundRobin<T>(items: readonly T[]): Array<Array<[T, T]>> {
  const list: Array<T | null> = [...items];
  if (list.length % 2 === 1) list.push(null);
  const n = list.length;
  const rounds: Array<Array<[T, T]>> = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: Array<[T, T]> = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== null && b !== null) pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    // Keep the first fixed, rotate the rest.
    list.splice(1, 0, list.pop()!);
  }
  return rounds;
}

export function leagueDraw(ids: readonly string[]): DrawMatch[] {
  if (ids.length < 2) throw new Error("A league needs at least two entries.");
  return roundRobin(ids).flatMap((pairs, r) =>
    pairs.map(([a, b], i) => ({ key: `l-${r + 1}-${i + 1}`, stage: "league" as const, round: r + 1, position: i + 1, group_no: 1, entry_a: a, entry_b: b })),
  );
}

/** Snake distribution (1→A, 2→B, …, then back) so seeds spread across groups. */
export function splitGroups(ordered: readonly string[], groups: number): string[][] {
  const out: string[][] = Array.from({ length: groups }, () => []);
  ordered.forEach((id, i) => {
    const lap = Math.floor(i / groups);
    const g = lap % 2 === 0 ? i % groups : groups - 1 - (i % groups);
    out[g].push(id);
  });
  return out;
}

/** Group stage: a round robin inside each group. Returns matches and each entry's group. */
export function groupsDraw(ordered: readonly string[], groups: number): { matches: DrawMatch[]; groupOf: Record<string, number> } {
  if (groups < 1 || ordered.length < groups * 2) throw new Error("Each group needs at least two entries.");
  const split = splitGroups(ordered, groups);
  const groupOf: Record<string, number> = {};
  const counter = new Map<number, number>();
  const matches: DrawMatch[] = [];
  split.forEach((ids, gi) => {
    ids.forEach((id) => (groupOf[id] = gi + 1));
    roundRobin(ids).forEach((pairs, r) => {
      for (const [a, b] of pairs) {
        const pos = (counter.get(r + 1) ?? 0) + 1;
        counter.set(r + 1, pos);
        matches.push({ key: `g-${gi + 1}-${r + 1}-${pos}`, stage: "group", round: r + 1, position: pos, group_no: gi + 1, entry_a: a, entry_b: b });
      }
    });
  });
  return { matches, groupOf };
}

/**
 * Knockout after the groups: winners first (group A, B, …), then the
 * runners-up from the last group back, so the two from one group sit in
 * opposite halves as far as the bracket allows.
 */
export function qualifiersOrder(rankedByGroup: readonly (readonly string[])[], perGroup: number): string[] {
  const out: string[] = [];
  for (let place = 0; place < perGroup; place++) {
    const row = rankedByGroup.map((g) => g[place]).filter((x): x is string => !!x);
    out.push(...(place % 2 === 0 ? row : row.reverse()));
  }
  return out;
}

/**
 * Americano (padel): individuals, partners rotate so everyone partners
 * everyone once. Each round the partner pairs face each other two by two.
 * Needs a multiple of 4 players.
 */
export function americanoDraw(playerIds: readonly string[]): DrawMatch[] {
  if (playerIds.length < 4 || playerIds.length % 4 !== 0 || playerIds.length > 32) {
    throw new Error("An americano needs 4, 8, 12… players (up to 32).");
  }
  return roundRobin(playerIds).flatMap((pairs, r) => {
    const out: DrawMatch[] = [];
    for (let i = 0; i + 1 < pairs.length; i += 2) {
      out.push({
        key: `a-${r + 1}-${i / 2 + 1}`,
        stage: "americano",
        round: r + 1,
        position: i / 2 + 1,
        players_a: [pairs[i][0], pairs[i][1]],
        players_b: [pairs[i + 1][0], pairs[i + 1][1]],
      });
    }
    return out;
  });
}

// ------------------------------------------------------------------ scores

/** "6-4 3-6 10-8" (also "6/4, 3/6") → [[6,4],[3,6],[10,8]]; null when it is not a score. */
export function parseScore(text: string): Array<[number, number]> | null {
  const parts = text.trim().split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0 || parts.length > 5) return null;
  const sets: Array<[number, number]> = [];
  for (const p of parts) {
    const m = p.match(/^(\d{1,2})[-/:](\d{1,2})$/);
    if (!m) return null;
    sets.push([Number(m[1]), Number(m[2])]);
  }
  return sets;
}

export const scoreText = (sets: ReadonlyArray<readonly [number, number]> | null | undefined) => (sets ?? []).map(([a, b]) => `${a}-${b}`).join(" ");

/** Who wins a set list: more sets; null on a tie. */
export function setsWinner(sets: ReadonlyArray<readonly [number, number]>): "a" | "b" | null {
  const a = sets.filter(([x, y]) => x > y).length;
  const b = sets.filter(([x, y]) => y > x).length;
  return a > b ? "a" : b > a ? "b" : null;
}

// ------------------------------------------------------------------ standings

export type PlayedMatch = {
  entry_a: string | null;
  entry_b: string | null;
  players_a?: string[] | null;
  players_b?: string[] | null;
  sets: Array<[number, number]> | null;
  winner: "a" | "b" | null;
  status: "pending" | "played" | "walkover" | "bye";
};

export type Standing = {
  id: string;
  played: number;
  won: number;
  lost: number;
  setsFor: number;
  setsAgainst: number;
  gamesFor: number;
  gamesAgainst: number;
  points: number;
};

/** League / group table: points, then set difference, then game difference. */
export function standings(ids: readonly string[], matches: readonly PlayedMatch[], points = { win: 3, loss: 0 }): Standing[] {
  const t = new Map<string, Standing>(
    ids.map((id) => [id, { id, played: 0, won: 0, lost: 0, setsFor: 0, setsAgainst: 0, gamesFor: 0, gamesAgainst: 0, points: 0 }]),
  );
  for (const m of matches) {
    if ((m.status !== "played" && m.status !== "walkover") || !m.entry_a || !m.entry_b) continue;
    const a = t.get(m.entry_a);
    const b = t.get(m.entry_b);
    if (!a || !b) continue;
    a.played++;
    b.played++;
    const [w, l] = m.winner === "a" ? [a, b] : [b, a];
    w.won++;
    w.points += points.win;
    l.lost++;
    l.points += points.loss;
    for (const [x, y] of m.sets ?? []) {
      a.gamesFor += x;
      a.gamesAgainst += y;
      b.gamesFor += y;
      b.gamesAgainst += x;
      if (x > y) {
        a.setsFor++;
        b.setsAgainst++;
      } else if (y > x) {
        b.setsFor++;
        a.setsAgainst++;
      }
    }
  }
  return [...t.values()].sort(
    (x, y) =>
      y.points - x.points ||
      y.setsFor - y.setsAgainst - (x.setsFor - x.setsAgainst) ||
      y.gamesFor - y.gamesAgainst - (x.gamesFor - x.gamesAgainst) ||
      y.won - x.won,
  );
}

export type AmericanoStanding = { id: string; played: number; won: number; gamesFor: number; gamesAgainst: number };

/** Americano table: games won (each player's own pair), then matches won. */
export function americanoStandings(playerIds: readonly string[], matches: readonly PlayedMatch[]): AmericanoStanding[] {
  const t = new Map<string, AmericanoStanding>(playerIds.map((id) => [id, { id, played: 0, won: 0, gamesFor: 0, gamesAgainst: 0 }]));
  for (const m of matches) {
    if (m.status !== "played" || !m.sets?.length || !m.players_a || !m.players_b) continue;
    const [ga, gb] = m.sets.reduce(([x, y], [a, b]) => [x + a, y + b], [0, 0]);
    for (const [side, mine, theirs] of [
      [m.players_a, ga, gb],
      [m.players_b, gb, ga],
    ] as const) {
      for (const id of side) {
        const s = t.get(id);
        if (!s) continue;
        s.played++;
        s.gamesFor += mine;
        s.gamesAgainst += theirs;
        if (mine > theirs) s.won++;
      }
    }
  }
  return [...t.values()].sort((x, y) => y.gamesFor - x.gamesFor || y.won - x.won || x.gamesAgainst - y.gamesAgainst);
}

/** True when every group match has a result (the knockout can be drawn). */
export const groupStageDone = (matches: readonly { stage: string; status: string }[]) =>
  matches.some((m) => m.stage === "group") && matches.filter((m) => m.stage === "group").every((m) => m.status !== "pending");
