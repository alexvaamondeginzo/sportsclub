import { describe, expect, it } from "vitest";
import { attendanceRate } from "@/modules/training/catalog";
import { addDays, attendanceRange, isIsoDate, isoWeekday, localDate, localTime, minutesLabel, mondayOf, weekLabel } from "@/modules/training/time";

describe("club-local dates and times", () => {
  it("converts instants to the club's day and time", () => {
    // 23:30 UTC on 9 Nov is already 10 Nov in Madrid (UTC+1 in winter).
    expect(localDate("2026-11-09T23:30:00Z", "Europe/Madrid")).toBe("2026-11-10");
    expect(localTime("2026-11-09T23:30:00Z", "Europe/Madrid")).toBe("00:30");
    // Summer time: UTC+2.
    expect(localTime("2026-07-01T16:00:00Z", "Europe/Madrid")).toBe("18:00");
    expect(localTime("2026-11-10T17:00:00Z", "Atlantic/Canary")).toBe("17:00");
  });

  it("does calendar arithmetic across months, years and DST changes", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-10-24", 7)).toBe("2026-10-31"); // DST ends 25 Oct
  });

  it("finds ISO weekdays and the Monday of a week", () => {
    expect(isoWeekday("2026-11-09")).toBe(1);
    expect(isoWeekday("2026-11-15")).toBe(7);
    expect(mondayOf("2026-11-15")).toBe("2026-11-09");
    expect(mondayOf("2026-11-09")).toBe("2026-11-09");
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
  });

  it("validates ISO dates strictly", () => {
    expect(isIsoDate("2026-11-04")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-1-4")).toBe(false);
    expect(isIsoDate(["2026-11-04"])).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });

  it("labels weeks and durations in Spanish", () => {
    expect(weekLabel("2026-11-09")).toMatch(/^9–15 nov\.? 2026$/);
    expect(weekLabel("2026-11-30")).toMatch(/^30 nov\.? – 6 dic\.? 2026$/);
    expect(minutesLabel(90)).toBe("1 h 30 min");
    expect(minutesLabel(120)).toBe("2 h");
    expect(minutesLabel(45)).toBe("45 min");
  });
});

describe("attendance", () => {
  it("counts present and late over the recorded sessions", () => {
    expect(attendanceRate([])).toBeNull();
    expect(attendanceRate([{ status: "present" }, { status: "late" }, { status: "absent" }, { status: "excused" }])).toBe(50);
    expect(attendanceRate([{ status: "present" }, { status: "present" }, { status: "absent" }])).toBe(67);
  });

  it("reads a date range from the query, with safe defaults", () => {
    expect(attendanceRange({}, "2026-11-04")).toEqual({ from: "2026-10-06", to: "2026-11-04" });
    expect(attendanceRange({ desde: "2026-11-01", hasta: "2026-09-01" }, "2026-11-04")).toEqual({ from: "2026-09-01", to: "2026-11-01" });
    expect(attendanceRange({ desde: "2020-01-01", hasta: "2026-11-04" }, "2026-11-04").from).toBe("2025-11-04");
    expect(attendanceRange({ desde: "nope" }, "2026-11-04").from).toBe("2026-10-06");
  });
});
