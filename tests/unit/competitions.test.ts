import { describe, expect, it } from "vitest";
import { formatDistance, formatScore, formatTime, isBetter, parseDistance, parseScore, parseTime, sportEvents } from "@/modules/competitions/events";
import { isPersonalBest, personalBests, playerTotals, streakText, teamRecord, type ResultRow } from "@/modules/competitions/stats";

describe("marks", () => {
  it("reads times written the usual ways", () => {
    expect(parseTime("34.56")).toBe(34560);
    expect(parseTime("34,56")).toBe(34560);
    expect(parseTime("1:02.34")).toBe(62340);
    expect(parseTime("1.02.34")).toBe(62340);
    expect(parseTime(`1'02"34`)).toBe(62340);
    expect(parseTime("12:05")).toBe(725000);
    expect(parseTime("1:02:05.5")).toBe(3725500);
    expect(parseTime("59")).toBe(59000);
  });

  it("rejects what is not a time", () => {
    for (const bad of ["", "abc", "1:75.00", "75.00", "1:2:3:4", "-3"]) expect(parseTime(bad)).toBeNull();
  });

  it("writes times like a results sheet", () => {
    expect(formatTime(34560)).toBe("34.56");
    expect(formatTime(62340)).toBe("1:02.34");
    expect(formatTime(3725000)).toBe("1:02:05.00");
  });

  it("reads and writes distances", () => {
    expect(parseDistance("5.42")).toBe(542);
    expect(parseDistance("5,4 m")).toBe(540);
    expect(parseDistance("542 cm")).toBe(542);
    expect(parseDistance("cinco")).toBeNull();
    expect(formatDistance(542)).toBe("5,42 m");
    expect(formatDistance(1205)).toBe("12,05 m");
  });

  it("has events for swimming, athletics and gymnastics", () => {
    expect(sportEvents("natacion").some((e) => e.key === "100_libre")).toBe(true);
    expect(sportEvents("atletismo").find((e) => e.key === "longitud")?.kind).toBe("distance");
    expect(sportEvents("gimnasia").find((e) => e.key === "suelo")?.kind).toBe("score");
    expect(sportEvents("futbol")).toEqual([]);
  });

  it("reads and writes gymnastics scores; the higher one is better", () => {
    expect(parseScore("13,450")).toBe(13450);
    expect(parseScore("13.45")).toBe(13450);
    expect(parseScore("9,8")).toBe(9800);
    expect(parseScore("abc")).toBeNull();
    expect(parseScore("0")).toBeNull();
    expect(formatScore(13450)).toBe("13,450");
    expect(isBetter({ time_ms: null, distance_cm: null, score_milli: 13500 }, { time_ms: null, distance_cm: null, score_milli: 13450 })).toBe(true);
  });
});

describe("team season", () => {
  const g = (day: number, f: number, a: number) => ({ id: `g${day}`, starts_at: `2026-10-${String(day).padStart(2, "0")}T10:00:00Z`, score_for: f, score_against: a });

  it("counts results, goals and streaks", () => {
    const r = teamRecord([g(5, 1, 2), g(1, 3, 0), g(2, 2, 1), g(3, 1, 1), g(8, 4, 0), g(9, 2, 0), g(10, 1, 0)]);
    expect([r.played, r.wins, r.draws, r.losses]).toEqual([7, 5, 1, 1]);
    expect([r.scored, r.conceded]).toEqual([14, 4]);
    expect(r.current).toEqual({ outcome: "win", length: 3 });
    expect(r.unbeaten).toBe(3);
    expect(r.bestWinStreak).toBe(3);
    expect(r.form).toEqual(["draw", "loss", "win", "win", "win"]);
    expect(streakText(r.current)).toBe("3 victorias seguidas");
    expect(streakText(teamRecord([]).current)).toBe("Sin partidos jugados");
  });

  it("adds up each player's stats from played games only", () => {
    const lines = [
      { player_id: "p1", game_id: "a", starter: true, minutes: 60, goals: 2, assists: 0, yellow_cards: 1, red_cards: 0 },
      { player_id: "p1", game_id: "b", starter: false, minutes: 20, goals: 1, assists: 1, yellow_cards: 0, red_cards: 0 },
      { player_id: "p1", game_id: "future", starter: true, minutes: null, goals: 0, assists: 0, yellow_cards: 0, red_cards: 0 },
    ];
    expect(playerTotals(lines, new Set(["a", "b"]))).toEqual([
      { player_id: "p1", calledUp: 2, starts: 1, minutes: 80, goals: 3, assists: 1, yellow: 1, red: 0 },
    ]);
  });
});

describe("personal bests", () => {
  const r = (id: string, ms: number, pool: number, day: string): ResultRow => ({
    id, player_id: "p", event: "100_libre", meet_id: id, held_on: day, pool_length: pool, time_ms: ms, distance_cm: null,
  });

  it("keeps the fastest time per event and pool length", () => {
    const rows = [r("a", 70000, 25, "2026-10-01"), r("b", 68000, 25, "2026-11-01"), r("c", 71000, 50, "2026-11-10")];
    const bests = personalBests(rows, true);
    expect(isPersonalBest(rows[1], bests, true)).toBe(true);
    expect(isPersonalBest(rows[0], bests, true)).toBe(false);
    expect(isPersonalBest(rows[2], bests, true)).toBe(true); // 50 m pool is compared apart
    expect(isPersonalBest(rows[2], personalBests(rows, false), false)).toBe(false);
  });
});
