import { describe, expect, it } from "vitest";
import {
  americanoDraw,
  americanoStandings,
  bracketOrder,
  groupsDraw,
  knockoutDraw,
  leagueDraw,
  nextPow2,
  parseScore,
  qualifiersOrder,
  roundName,
  roundRobin,
  scoreText,
  seedOrder,
  setsWinner,
  shuffle,
  splitGroups,
  standings,
  type PlayedMatch,
} from "@/modules/tournaments/draw";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `e${i + 1}`);
const fixed = () => 0.42;

describe("knockout", () => {
  it("places seeds so the best two can only meet in the final", () => {
    expect(bracketOrder(2)).toEqual([1, 2]);
    expect(bracketOrder(4)).toEqual([1, 4, 2, 3]);
    expect(bracketOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    expect(nextPow2(5)).toBe(8);
    expect(nextPow2(8)).toBe(8);
    expect(nextPow2(1)).toBe(2);
  });

  it("builds every round and links each match to the next", () => {
    const m = knockoutDraw(ids(8));
    expect(m).toHaveLength(7);
    expect(m.filter((x) => x.round === 1)).toHaveLength(4);
    expect(m.find((x) => x.round === 3)?.next_key).toBeNull();
    const r1 = m.filter((x) => x.round === 1);
    expect(r1.map((x) => [x.entry_a, x.entry_b])).toEqual([
      ["e1", "e8"],
      ["e4", "e5"],
      ["e2", "e7"],
      ["e3", "e6"],
    ]);
    expect(r1.map((x) => `${x.next_key}/${x.next_slot}`)).toEqual(["k-2-1/a", "k-2-1/b", "k-2-2/a", "k-2-2/b"]);
  });

  it("gives the byes to the top seeds and moves them on", () => {
    const m = knockoutDraw(ids(5));
    const byes = m.filter((x) => x.status === "bye");
    expect(byes).toHaveLength(3);
    expect(byes.map((x) => (x.winner === "a" ? x.entry_a : x.entry_b)).sort()).toEqual(["e1", "e2", "e3"]);
    const semis = m.filter((x) => x.round === 2);
    expect(semis.flatMap((x) => [x.entry_a, x.entry_b]).filter(Boolean).sort()).toEqual(["e1", "e2", "e3"]);
    // Nobody plays twice in round one, and nobody is lost.
    const r1 = m.filter((x) => x.round === 1).flatMap((x) => [x.entry_a, x.entry_b]).filter(Boolean);
    expect(new Set(r1).size).toBe(5);
  });

  it("refuses a bracket of one", () => {
    expect(() => knockoutDraw(["e1"])).toThrow();
  });

  it("names rounds", () => {
    expect(roundName(3, 3)).toBe("Final");
    expect(roundName(2, 3)).toBe("Semifinales");
    expect(roundName(1, 3)).toBe("Cuartos de final");
  });

  it("orders seeds first and the rest at random", () => {
    const order = seedOrder(
      [
        { id: "x", seed: null },
        { id: "s2", seed: 2 },
        { id: "y" },
        { id: "s1", seed: 1 },
      ],
      fixed,
    );
    expect(order.slice(0, 2)).toEqual(["s1", "s2"]);
    expect(order.slice(2).sort()).toEqual(["x", "y"]);
    expect(shuffle([1, 2, 3, 4], fixed).sort()).toEqual([1, 2, 3, 4]);
  });
});

describe("league and groups", () => {
  it("pairs everyone once", () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) {
      const rounds = roundRobin(ids(n));
      const pairs = rounds.flat().map(([a, b]) => [a, b].sort().join("-"));
      expect(new Set(pairs).size).toBe((n * (n - 1)) / 2);
      expect(pairs).toHaveLength((n * (n - 1)) / 2);
      // Nobody plays twice in a round.
      for (const r of rounds) expect(new Set(r.flat()).size).toBe(r.length * 2);
    }
  });

  it("a league is one round robin", () => {
    const m = leagueDraw(ids(4));
    expect(m).toHaveLength(6);
    expect(new Set(m.map((x) => x.round))).toEqual(new Set([1, 2, 3]));
  });

  it("spreads seeds across groups (snake)", () => {
    expect(splitGroups(ids(8), 2)).toEqual([
      ["e1", "e4", "e5", "e8"],
      ["e2", "e3", "e6", "e7"],
    ]);
    const { matches, groupOf } = groupsDraw(ids(8), 2);
    expect(matches).toHaveLength(12);
    expect(groupOf.e1).toBe(1);
    expect(groupOf.e2).toBe(2);
    // Positions never clash inside a round.
    const keys = matches.map((x) => `${x.round}-${x.position}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(() => groupsDraw(ids(3), 2)).toThrow();
  });

  it("qualifiers: winners first, runners-up in reverse group order", () => {
    expect(
      qualifiersOrder(
        [
          ["a1", "a2"],
          ["b1", "b2"],
          ["c1", "c2"],
        ],
        2,
      ),
    ).toEqual(["a1", "b1", "c1", "c2", "b2", "a2"]);
  });
});

describe("americano", () => {
  it("everyone partners everyone once, four per match", () => {
    const m = americanoDraw(ids(8));
    expect(m).toHaveLength(14);
    const partners = m.flatMap((x) => [x.players_a!, x.players_b!]).map((p) => [...p].sort().join("+"));
    expect(new Set(partners).size).toBe(28);
    for (const x of m) expect(new Set([...x.players_a!, ...x.players_b!]).size).toBe(4);
    expect(() => americanoDraw(ids(6))).toThrow();
  });

  it("ranks by games won", () => {
    const players = ["p1", "p2", "p3", "p4"];
    const played: PlayedMatch[] = [
      { entry_a: null, entry_b: null, players_a: ["p1", "p2"], players_b: ["p3", "p4"], sets: [[16, 8]], winner: "a", status: "played" },
      { entry_a: null, entry_b: null, players_a: ["p1", "p3"], players_b: ["p2", "p4"], sets: [[10, 14]], winner: "b", status: "played" },
    ];
    const s = americanoStandings(players, played);
    expect(s.map((x) => [x.id, x.gamesFor])).toEqual([
      ["p2", 30],
      ["p1", 26],
      ["p4", 22],
      ["p3", 18],
    ]);
  });
});

describe("scores and tables", () => {
  it("reads scores as people write them", () => {
    expect(parseScore("6-4 3-6 10-8")).toEqual([
      [6, 4],
      [3, 6],
      [10, 8],
    ]);
    expect(parseScore("6/4, 7/6")).toEqual([
      [6, 4],
      [7, 6],
    ]);
    expect(parseScore("21-15 21:19")).toEqual([
      [21, 15],
      [21, 19],
    ]);
    expect(parseScore("")).toBeNull();
    expect(parseScore("seis-cuatro")).toBeNull();
    expect(scoreText([[6, 4], [7, 5]])).toBe("6-4 7-5");
    expect(setsWinner([[6, 4], [3, 6], [10, 8]])).toBe("a");
    expect(setsWinner([[6, 4], [4, 6]])).toBeNull();
  });

  it("ranks a league by points, then sets, then games", () => {
    const m = (a: string, b: string, sets: Array<[number, number]>): PlayedMatch => ({ entry_a: a, entry_b: b, sets, winner: setsWinner(sets), status: "played" });
    const table = standings(
      ["A", "B", "C"],
      [
        m("A", "B", [[6, 4], [6, 4]]),
        m("B", "C", [[6, 0], [6, 0]]),
        m("C", "A", [[6, 4], [3, 6], [6, 4]]),
      ],
    );
    // Everyone 1–1 on points; sets: A 3–2, B 2–2, C 2–3.
    expect(table.map((x) => x.points)).toEqual([3, 3, 3]);
    expect(table.map((x) => x.id)).toEqual(["A", "B", "C"]);
    expect(table.find((x) => x.id === "A")).toMatchObject({ played: 2, won: 1, lost: 1, setsFor: 3, setsAgainst: 2 });
  });
});
