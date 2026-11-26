import { describe, expect, it } from "vitest";
import { competitionName } from "@/modules/institutions/catalog";
import { activeOn, hoursLabel, occupancy } from "@/modules/institutions/occupancy";
import { institutionPeriods, institutionReportSchema, pickInstitutionPeriod, shown, shownPct } from "@/modules/institutions/report";
import { enterTeamSchema, slotSchema } from "@/modules/institutions/schemas";
import { standings } from "@/modules/institutions/standings";
import { zonedInstant } from "@/modules/institutions/time";

describe("standings", () => {
  const teams = [
    { id: "a", name: "CEIP Arrecife" },
    { id: "b", name: "CEIP Teguise" },
    { id: "c", name: "Club Tías" },
  ];
  const pts = { win: 3, draw: 1, loss: 0 };

  it("counts points, goals and order", () => {
    const rows = standings(
      teams,
      [
        { home_team: "a", away_team: "b", home_score: 3, away_score: 1, status: "played" },
        { home_team: "b", away_team: "c", home_score: 2, away_score: 2, status: "played" },
        { home_team: "c", away_team: "a", home_score: 0, away_score: 1, status: "played" },
      ],
      pts,
    );
    expect(rows.map((r) => [r.name, r.points, r.played])).toEqual([
      ["CEIP Arrecife", 6, 2],
      ["Club Tías", 1, 2], // ties Teguise on points; better difference (2-3 vs 3-5)
      ["CEIP Teguise", 1, 2],
    ]);
  });

  it("breaks ties by goal difference, then goals scored, then name", () => {
    const rows = standings(
      teams,
      [
        { home_team: "a", away_team: "b", home_score: 1, away_score: 0, status: "played" },
        { home_team: "c", away_team: "b", home_score: 4, away_score: 3, status: "played" },
      ],
      pts,
    );
    expect(rows.map((r) => r.name)).toEqual(["Club Tías", "CEIP Arrecife", "CEIP Teguise"]);
  });

  it("ignores scheduled, cancelled and unknown-team matches", () => {
    const rows = standings(
      teams,
      [
        { home_team: "a", away_team: "b", home_score: null, away_score: null, status: "scheduled" },
        { home_team: "a", away_team: "b", home_score: 9, away_score: 0, status: "cancelled" },
        { home_team: "a", away_team: "zzz", home_score: 9, away_score: 0, status: "played" },
      ],
      pts,
    );
    expect(rows.every((r) => r.played === 0 && r.points === 0)).toBe(true);
  });

  it("uses the competition's own points", () => {
    const rows = standings(teams.slice(0, 2), [{ home_team: "a", away_team: "b", home_score: 1, away_score: 1, status: "played" }], { win: 2, draw: 1, loss: 1 });
    expect(rows.map((r) => r.points)).toEqual([1, 1]);
  });
});

describe("occupancy", () => {
  const facility = { opens_at: "08:00:00", closes_at: "22:00:00" }; // 14 h a day
  const slot = (space: string, weekday: number, from: string, to: string, club: string | null, label: string | null = null) => ({
    space_id: space,
    weekday,
    starts_at: from,
    ends_at: to,
    assigned_club: club,
    label,
    valid_from: "2026-09-01",
    valid_to: null,
  });

  it("adds the hours per space and per user", () => {
    const occ = occupancy(facility, ["p1", "p2"], [
      slot("p1", 1, "17:00", "19:00", "club-a"),
      slot("p1", 3, "17:00", "19:00", "club-a"),
      slot("p2", 2, "18:00", "21:30", "club-b"),
      slot("p2", 6, "09:00", "10:00", null, "Mantenimiento"),
    ]);
    expect(occ.openHours).toBe(14 * 7 * 2);
    expect(occ.usedHours).toBe(8.5);
    expect(occ.percent).toBe(Math.round((8.5 / 196) * 100));
    expect(occ.byUser).toEqual([
      { key: "club-a", hours: 4 },
      { key: "club-b", hours: 3.5 },
      { key: "·Mantenimiento", hours: 1 },
    ]);
    expect(occ.bySpace.find((s) => s.spaceId === "p1")?.usedHours).toBe(4);
  });

  it("ignores slots of other spaces and handles no spaces", () => {
    expect(occupancy(facility, [], [slot("x", 1, "10:00", "11:00", "c")])).toMatchObject({ openHours: 0, usedHours: 0, percent: 0 });
  });

  it("keeps only the slots in force on a day", () => {
    const s = [
      { valid_from: "2026-09-01", valid_to: null },
      { valid_from: "2026-09-01", valid_to: "2026-10-31" },
      { valid_from: "2027-01-08", valid_to: null },
    ];
    expect(activeOn(s, "2026-11-26")).toHaveLength(1);
    expect(activeOn(s, "2026-10-31")).toHaveLength(2);
  });

  it("labels hours", () => {
    expect(hoursLabel(12)).toBe("12 h");
    expect(hoursLabel(1.5)).toBe("1,5 h");
  });
});

describe("panel figures", () => {
  it("shows hidden cells as <3 and never a percentage of them", () => {
    expect(shown(-1)).toBe("<3");
    expect(shown(12)).toBe("12");
    expect(shownPct(-1, 100)).toBe("—");
    expect(shownPct(25, 100)).toBe("25 %");
    expect(shownPct(3, 0)).toBe("—");
  });

  it("offers the school year, this year and last year", () => {
    expect(institutionPeriods("2026-11-26").map((p) => [p.key, p.from, p.to])).toEqual([
      ["curso", "2026-09-01", "2027-06-30"],
      ["anio", "2026-01-01", "2026-12-31"],
      ["anterior", "2025-01-01", "2025-12-31"],
    ]);
    expect(institutionPeriods("2027-03-10")[0]).toMatchObject({ from: "2026-09-01", label: "Curso 2026/27" });
    expect(pickInstitutionPeriod("2026-11-26", "nope").key).toBe("curso");
    expect(pickInstitutionPeriod("2026-11-26", "anterior").from).toBe("2025-01-01");
  });

  it("validates what the database returns", () => {
    const ok = institutionReportSchema.safeParse({
      from: "2026-09-01",
      to: "2027-06-30",
      clubs_count: 1,
      players: { total: 19, female: 9, male: 10, other_or_unknown: 0, adapted: -1, minors: 19, joined: 19, left: 0, by_age: [], by_sport: [], by_municipality: [] },
      staff: { coaches: 1, certificates_valid: 0, clubs_with_delegate: 1 },
      activity: { sessions: 20, hours: 30, attendance_rate: null },
      competition: { games: 0, meets: 0, tournaments: 0 },
      clubs: [],
      subsidy: null,
    });
    expect(ok.success).toBe(true);
  });
});

describe("forms", () => {
  const slot = {
    slug: "cabildo",
    facilityId: "11111111-1111-4111-8111-111111111111",
    spaceId: "22222222-2222-4222-8222-222222222222",
    assignee: "33333333-3333-4333-8333-333333333333",
    weekday: "1",
    startsAt: "17:00",
    endsAt: "19:00",
    validFrom: "2026-09-01",
  };
  it("a slot ends after it starts and «otro» needs a label", () => {
    expect(slotSchema.safeParse(slot).success).toBe(true);
    expect(slotSchema.safeParse({ ...slot, endsAt: "16:00" }).success).toBe(false);
    expect(slotSchema.safeParse({ ...slot, assignee: "otro" }).success).toBe(false);
    expect(slotSchema.safeParse({ ...slot, assignee: "otro", label: "Mantenimiento" }).success).toBe(true);
    expect(slotSchema.safeParse({ ...slot, validTo: "2026-08-01" }).success).toBe(false);
  });

  it("a team names who enters it, and only counts pupils", () => {
    const base = { competitionId: slot.facilityId, name: "CEIP Prueba", femaleCount: "5", maleCount: "6" };
    expect(enterTeamSchema.safeParse({ ...base, entrant: `school:${slot.spaceId}` }).success).toBe(true);
    expect(enterTeamSchema.safeParse({ ...base, entrant: "club:demo-futbol" }).success).toBe(true);
    expect(enterTeamSchema.safeParse({ ...base, entrant: "club:../x" }).success).toBe(false);
    expect(enterTeamSchema.safeParse({ ...base, entrant: "school:1", femaleCount: "61" }).success).toBe(false);
  });

  it("names a competition", () => {
    expect(competitionName({ sport: "futbol_sala", category: "alevin", gender: "mixed" })).toBe("Fútbol sala · Alevín mixto");
  });
});

describe("island time", () => {
  it("turns Canary wall-clock time into the right instant, summer and winter", () => {
    expect(zonedInstant("2026-11-28", "10:30")).toBe("2026-11-28T10:30:00.000Z"); // WET = UTC
    expect(zonedInstant("2026-06-13", "10:30")).toBe("2026-06-13T09:30:00.000Z"); // WEST = UTC+1
    expect(zonedInstant("2026-06-13", "00:30")).toBe("2026-06-12T23:30:00.000Z"); // across midnight
    expect(zonedInstant("2026-06-13", "23:30")).toBe("2026-06-13T22:30:00.000Z");
  });
});
