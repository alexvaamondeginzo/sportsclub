import { describe, expect, it } from "vitest";
import { boardDataSchema, playersPerSide, startingPieces, surfaceFor } from "@/modules/coach/board";
import { average, criteriaFor, termOf } from "@/modules/coach/catalog";
import { liveColumns, liveMinute, liveScore, scoreButtons, statsFromEvents } from "@/modules/coach/live";
import { byPhase, moved, totalMinutes } from "@/modules/coach/plan";

describe("session plan", () => {
  const items = [
    { id: "a", position: 1, phase: "warmup", minutes: 8, name: "Movilidad", description: null },
    { id: "b", position: 2, phase: "main", minutes: 20, name: "Rondo", description: null },
    { id: "c", position: 3, phase: "main", minutes: 15, name: "Partido", description: null },
    { id: "d", position: 4, phase: "cooldown", minutes: 6, name: "Estiramientos", description: null },
  ];
  it("adds up the minutes and groups by part", () => {
    expect(totalMinutes(items)).toBe(49);
    const groups = byPhase(items);
    expect(groups.map((g) => [g.phase, g.minutes])).toEqual([
      ["warmup", 8],
      ["main", 35],
      ["cooldown", 6],
    ]);
  });
  it("moves an item up or down", () => {
    expect(moved(items, "c", -1)).toEqual([
      { id: "c", position: 2 },
      { id: "b", position: 3 },
    ]);
    expect(moved(items, "a", -1)).toEqual([]);
    expect(moved(items, "d", 1)).toEqual([]);
  });
});

describe("evaluations", () => {
  it("has five criteria for each kind of sport", () => {
    expect(criteriaFor("futbol").map((c) => c.key)).toContain("equipo");
    expect(criteriaFor("tenis").map((c) => c.key)).toContain("competicion");
    expect(criteriaFor("natacion").map((c) => c.key)).toContain("progresion");
    expect(criteriaFor("lucha_canaria").map((c) => c.key)).toContain("respeto");
    expect(criteriaFor(null)).toHaveLength(5);
  });
  it("knows the term and the average", () => {
    expect(termOf("2026-11-29")).toBe(1);
    expect(termOf("2027-02-10")).toBe(2);
    expect(termOf("2027-05-03")).toBe(3);
    expect(average({ a: 4, b: 5, c: 3 })).toBe(4);
    expect(average({ a: 4, b: 5 })).toBe(4.5);
    expect(average({})).toBeNull();
  });
});

describe("live match", () => {
  const events = [
    { id: "1", minute: 5, kind: "score", side: "for", points: 3, player_id: "p1" },
    { id: "2", minute: 7, kind: "score", side: "for", points: 2, player_id: "p1" },
    { id: "3", minute: 9, kind: "score", side: "against", points: 2, player_id: null },
    { id: "4", minute: 12, kind: "yellow", side: null, points: null, player_id: "p2" },
    { id: "5", minute: 30, kind: "yellow", side: null, points: null, player_id: "p2" },
    { id: "6", minute: 31, kind: "yellow", side: null, points: null, player_id: "p2" },
    { id: "7", minute: 40, kind: "score", side: "for", points: 1, player_id: "p3" },
  ];
  it("adds up the score", () => {
    expect(liveScore(events)).toEqual({ for: 6, against: 2 });
  });
  it("fills the basketball sheet by type of basket", () => {
    const s = statsFromEvents("basketball", events);
    expect(s.get("p1")).toMatchObject({ points_3: 1, points_2: 1, goals: 5 });
    expect(s.get("p3")).toMatchObject({ points_1: 1, goals: 1 });
    expect(s.get("p2")).toMatchObject({ yellow_cards: 2 });
  });
  it("football goals and rugby tries", () => {
    expect(statsFromEvents("football", events).get("p1")).toMatchObject({ goals: 5 });
    const rugby = statsFromEvents("rugby", [
      { id: "a", minute: 1, kind: "score", side: "for", points: 5, player_id: "p1" },
      { id: "b", minute: 2, kind: "score", side: "for", points: 2, player_id: "p1" },
      { id: "c", minute: 3, kind: "score", side: "for", points: 3, player_id: "p4" },
    ]);
    expect(rugby.get("p1")).toMatchObject({ tries: 1, conversions: 1, goals: 7 });
    expect(rugby.get("p4")).toMatchObject({ penalty_goals: 1, goals: 3 });
    expect(statsFromEvents("lucha", [{ id: "x", minute: 1, kind: "score", side: "for", points: 1, player_id: "p9" }]).get("p9")).toEqual({ eliminated: 1 });
  });
  it("buttons and columns by sport", () => {
    expect(scoreButtons("basketball").map((b) => b.points)).toEqual([1, 2, 3]);
    expect(scoreButtons("football")).toEqual([{ label: "Gol", points: 1 }]);
    expect(liveColumns("football")).toEqual(["goals", "yellow_cards", "red_cards"]);
  });
  it("counts the minute from the start", () => {
    const start = "2026-11-29T10:00:00Z";
    expect(liveMinute(start, Date.parse("2026-11-29T10:23:40Z"))).toBe(23);
    expect(liveMinute(start, Date.parse("2026-11-29T09:00:00Z"))).toBe(0);
    expect(liveMinute(null, Date.now())).toBe(0);
  });
});

describe("tactic board", () => {
  it("starts with a line-up per sport", () => {
    const p = startingPieces(playersPerSide("futbol_sala"));
    expect(p.filter((x) => x.team === "us")).toHaveLength(5);
    expect(p.filter((x) => x.team === "ball")).toHaveLength(1);
    expect(boardDataSchema.safeParse({ pieces: p, arrows: [] }).success).toBe(true);
  });
  it("rejects pieces outside the board", () => {
    expect(boardDataSchema.safeParse({ pieces: [{ id: "u1", team: "us", label: "1", x: 120, y: 5 }], arrows: [] }).success).toBe(false);
  });
  it("draws the right surface", () => {
    expect(surfaceFor("baloncesto", "team")).toBe("court");
    expect(surfaceFor("voleibol", "team")).toBe("net");
    expect(surfaceFor("padel", "racket")).toBe("net");
    expect(surfaceFor("futbol", "team")).toBe("field");
    expect(surfaceFor("lucha_canaria", "team")).toBe("plain");
  });
});
