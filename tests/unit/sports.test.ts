import { describe, expect, it } from "vitest";
import { concussionStatus, isMinorOn, returnOn } from "@/modules/competitions/concussion";
import { formatWind, gymTotal, parseWind, relayEvents, usesDE, usesWind, windLegal } from "@/modules/competitions/events";
import { basketballPoints, periodRule, rugbyPoints, scoreFromPeriods, sheetKind, volleyballSetDone } from "@/modules/competitions/sport-rules";
import { meetsStandard, standardsMet, type Standard } from "@/modules/competitions/standards";
import { cardSummary, suspendedFor, type CardGame } from "@/modules/competitions/suspensions";
import { expected, pairRanking, playerRanking, type RankMatch } from "@/modules/tournaments/ranking";

describe("sheets by sport", () => {
  it("picks the sheet of each sport", () => {
    expect(sheetKind("baloncesto")).toBe("basketball");
    expect(sheetKind("futbol_sala")).toBe("football");
    expect(sheetKind("lucha_canaria")).toBe("lucha");
    expect(periodRule("football")).toBeNull();
    expect(periodRule("basketball")?.name(5)).toBe("Prórroga 1");
  });
  it("counts points", () => {
    expect(basketballPoints({ points_1: 3, points_2: 5, points_3: 2 })).toBe(19);
    expect(rugbyPoints({ tries: 2, conversions: 1, penalty_goals: 1, drop_goals: 1 })).toBe(18);
  });
  it("turns periods into the final score", () => {
    const sets = [
      { period: 1, score_for: 25, score_against: 20 },
      { period: 2, score_for: 22, score_against: 25 },
      { period: 3, score_for: 25, score_against: 23 },
      { period: 4, score_for: 25, score_against: 18 },
    ];
    expect(scoreFromPeriods("volleyball", sets)).toEqual({ for: 3, against: 1 });
    expect(scoreFromPeriods("basketball", sets)).toEqual({ for: 97, against: 86 });
    expect(scoreFromPeriods("rugby", [])).toBeNull();
  });
  it("knows when a volleyball set is over", () => {
    expect(volleyballSetDone(1, 25, 23)).toBe(true);
    expect(volleyballSetDone(1, 25, 24)).toBe(false);
    expect(volleyballSetDone(5, 15, 12)).toBe(true);
    expect(volleyballSetDone(2, 27, 25)).toBe(true);
  });
});

describe("card suspensions", () => {
  const g = (id: string, day: number, status: CardGame["status"] = "played", competition: string | null = "Liga"): CardGame => ({
    id,
    startsAt: `2026-10-${String(day).padStart(2, "0")}T10:00:00Z`,
    competition,
    groupId: "g1",
    status,
  });
  const games = [g("a", 1), g("b", 8), g("c", 15), g("d", 22), g("e", 29, "scheduled"), g("x", 9, "played", "Copa")];

  it("suspends after the cycle and serves it in the next match", () => {
    const lines = ["a", "b", "c"].map((gameId) => ({ playerId: "p1", gameId, yellow: 1, red: 0 }));
    const [s] = cardSummary(lines, games, 3);
    expect(s.yellows).toBe(3);
    expect(s.sanctions).toEqual([{ gameId: "c", startsAt: games[2].startsAt, reason: "cycle", servedIn: "d" }]);
    expect(s.pending).toBe(0);
    expect(s.untilNext).toBe(3);
  });
  it("a double yellow suspends but does not count for the cycle", () => {
    const [s] = cardSummary([{ playerId: "p1", gameId: "d", yellow: 2, red: 0 }], games, 5);
    expect(s.yellows).toBe(0);
    expect(s.pending).toBe(1);
    expect(suspendedFor([s], "Liga", "g1").has("p1")).toBe(true);
    expect(suspendedFor([s], "Copa", "g1").has("p1")).toBe(false);
  });
  it("a red card is its own suspension, and competitions are separate", () => {
    const lines = [
      { playerId: "p2", gameId: "a", yellow: 1, red: 1 },
      { playerId: "p2", gameId: "x", yellow: 1, red: 0 },
    ];
    const out = cardSummary(lines, games, 5);
    const liga = out.find((s) => s.competition === "Liga")!;
    expect(liga.sanctions.map((x) => [x.reason, x.servedIn])).toEqual([["red", "b"]]);
    expect(liga.yellows).toBe(1);
    expect(out.find((s) => s.competition === "Copa")!.yellows).toBe(1);
  });
  it("ignores matches not played", () => {
    expect(cardSummary([{ playerId: "p1", gameId: "e", yellow: 0, red: 1 }], games, 5)).toEqual([]);
  });
});

describe("concussion return", () => {
  const adult = "1990-05-01";
  const kid = "2014-03-02";
  it("adults: 21 days and medical clearance", () => {
    expect(returnOn({ happened_on: "2026-11-01", symptoms_cleared_on: null, medical_clearance_on: "2026-11-10" }, adult)).toBe("2026-11-22");
    expect(returnOn({ happened_on: "2026-11-01", symptoms_cleared_on: null, medical_clearance_on: "2026-11-30" }, adult)).toBe("2026-11-30");
    expect(returnOn({ happened_on: "2026-11-01", symptoms_cleared_on: null, medical_clearance_on: null }, adult)).toBeNull();
  });
  it("minors: 14 days without symptoms as well", () => {
    expect(returnOn({ happened_on: "2026-11-01", symptoms_cleared_on: null, medical_clearance_on: "2026-11-25" }, kid)).toBeNull();
    expect(returnOn({ happened_on: "2026-11-01", symptoms_cleared_on: "2026-11-15", medical_clearance_on: "2026-11-20" }, kid)).toBe("2026-11-29");
    expect(isMinorOn(null, "2026-11-01")).toBe(true);
    expect(isMinorOn("2007-11-01", "2026-11-01")).toBe(false);
    expect(isMinorOn("2007-11-02", "2026-11-01")).toBe(true);
  });
  it("says what is missing", () => {
    const s = concussionStatus({ happened_on: "2026-11-01", symptoms_cleared_on: null, medical_clearance_on: null }, kid, "2026-11-29");
    expect(s.canPlay).toBe(false);
    expect(s.missing).toEqual(["el día en que dejó de tener síntomas", "el alta médica"]);
    expect(s.earliest).toBe("2026-11-22");
    expect(concussionStatus({ happened_on: "2026-11-01", symptoms_cleared_on: null, medical_clearance_on: "2026-11-05" }, adult, "2026-11-22").canPlay).toBe(true);
  });
});

describe("marks: wind, D + E, relays", () => {
  it("reads and judges the wind", () => {
    expect(parseWind("+1.8")).toBe(1.8);
    expect(parseWind("-0,4")).toBe(-0.4);
    expect(parseWind("−1,2 m/s")).toBe(-1.2);
    expect(parseWind("2")).toBe(2);
    expect(parseWind("viento")).toBeNull();
    expect(windLegal(2.0)).toBe(true);
    expect(windLegal(2.1)).toBe(false);
    expect(windLegal(null)).toBeNull();
    expect(formatWind(1.8)).toBe("+1,8 m/s");
    expect(formatWind(-0.4)).toBe("−0,4 m/s");
    expect(usesWind("100m")).toBe(true);
    expect(usesWind("400m")).toBe(false);
  });
  it("adds up a gymnastics score", () => {
    expect(gymTotal(5200, 8350, 100)).toBe(13450);
    expect(gymTotal(5000, 10500, 0)).toBeNull();
    expect(usesDE("suelo")).toBe(true);
    expect(usesDE("aro")).toBe(false);
  });
  it("lists relays", () => {
    expect(relayEvents("atletismo").map((e) => e.key)).toContain("4x100m");
    expect(relayEvents("gimnasia")).toEqual([]);
  });
});

describe("qualifying standards", () => {
  const std: Standard = { id: "s", label: "Canarias", event: "100m", sex: "female", category_id: null, pool_length: null, time_ms: 13800, distance_cm: null, score_milli: null, valid_until: "2027-06-30" };
  const r = { event: "100m", kind: "time" as const, value: 13700, poolLength: null, heldOn: "2026-12-01", sex: "female", categoryId: "c1" };
  it("matches by event, sex and dates", () => {
    expect(meetsStandard(r, std)).toBe(true);
    expect(meetsStandard({ ...r, value: 13900 }, std)).toBe(false);
    expect(meetsStandard({ ...r, sex: "male" }, std)).toBe(false);
    expect(meetsStandard({ ...r, heldOn: "2027-07-01" }, std)).toBe(false);
  });
  it("distances must reach the mark", () => {
    const jump = { ...std, event: "longitud", time_ms: null, distance_cm: 500, sex: null };
    expect(standardsMet({ ...r, event: "longitud", kind: "distance", value: 512 }, [jump, std])).toEqual(["Canarias"]);
  });
});

describe("racket ranking", () => {
  const m = (id: string, a: string[], b: string[], winner: "a" | "b", play = a.length === 2 ? "doubles" : "singles"): RankMatch => ({
    match_id: id,
    played_at: `2026-10-0${id}T10:00:00Z`,
    play,
    side_a: a,
    side_b: b,
    names_a: a.map((x) => x.toUpperCase()),
    names_b: b.map((x) => x.toUpperCase()),
    winner,
  });
  it("Elo: beating a stronger player is worth more", () => {
    expect(expected(1000, 1000)).toBe(0.5);
    const rows = playerRanking([m("1", ["a"], ["b"], "a"), m("2", ["a"], ["c"], "a"), m("3", ["c"], ["a"], "a")], "singles");
    expect(rows[0]).toMatchObject({ key: "a", played: 3, won: 2 });
    const c = rows.find((r) => r.key === "c")!;
    // c lost once and won once, but beat the leader: it ends above 1000.
    expect(c).toMatchObject({ won: 1, lost: 1 });
    expect(c.rating).toBeGreaterThan(1000);
    expect(rows.reduce((s, r) => s + r.rating, 0)).toBe(3000);
  });
  it("pairs keep their identity in any order", () => {
    const rows = pairRanking([m("1", ["a", "b"], ["c", "d"], "a"), m("2", ["b", "a"], ["d", "c"], "b"), m("3", ["a"], ["c"], "a", "doubles")]);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.played === 2)).toBe(true);
    expect(rows.map((r) => r.name).sort()).toEqual(["A / B", "C / D"]);
  });
});
