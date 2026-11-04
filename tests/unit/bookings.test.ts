import { describe, expect, it } from "vitest";
import { buildSlots, durationOptions, isHHMM, minutesText, zonedToUtc } from "@/modules/bookings/slots";

describe("booking slots", () => {
  it("fills the opening hours with whole slots", () => {
    expect(buildSlots("08:00", "11:00", 60)).toEqual(["08:00", "09:00", "10:00"]);
    expect(buildSlots("09:00", "12:00", 90)).toEqual(["09:00", "10:30"]);
    expect(buildSlots("08:00:00", "09:00:00", 30)).toEqual(["08:00", "08:30"]);
  });

  it("offers lengths up to the maximum and never past closing", () => {
    expect(durationOptions("10:00", "23:00", 30, 90)).toEqual([30, 60, 90]);
    expect(durationOptions("22:00", "23:00", 30, 90)).toEqual([30, 60]);
    expect(minutesText(90)).toBe("1 h 30 min");
    expect(minutesText(60)).toBe("1 h");
    expect(minutesText(45)).toBe("45 min");
  });

  it("validates times", () => {
    expect(isHHMM("09:30")).toBe(true);
    expect(isHHMM("24:00")).toBe(false);
    expect(isHHMM("9:30")).toBe(false);
  });
});

describe("club time zone", () => {
  it("turns the club's wall clock into an instant, summer and winter", () => {
    expect(zonedToUtc("2026-11-10", "18:00", "Europe/Madrid")).toBe("2026-11-10T17:00:00.000Z");
    expect(zonedToUtc("2026-07-10", "18:00", "Europe/Madrid")).toBe("2026-07-10T16:00:00.000Z");
    expect(zonedToUtc("2026-11-10", "18:00", "Atlantic/Canary")).toBe("2026-11-10T18:00:00.000Z");
    // The day the clocks go back (25 Oct 2026): 10:00 is already winter time.
    expect(zonedToUtc("2026-10-25", "10:00", "Europe/Madrid")).toBe("2026-10-25T09:00:00.000Z");
    expect(zonedToUtc("2026-03-29", "10:00", "Europe/Madrid")).toBe("2026-03-29T08:00:00.000Z");
  });
});
