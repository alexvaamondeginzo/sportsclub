import { describe, expect, it } from "vitest";
import { TIERS, packWeekStart } from "@/modules/stickers/catalog";
import { visibleNav } from "@/modules/registry";

describe("stickers", () => {
  it("the pack belongs to the last closed jornada (Monday to Sunday, Canary time)", () => {
    expect(packWeekStart(new Date("2026-11-27T10:00:00Z"))).toBe("2026-11-16"); // Friday → week before
    expect(packWeekStart(new Date("2026-11-30T00:30:00Z"))).toBe("2026-11-23"); // Monday just after the close
    expect(packWeekStart(new Date("2026-11-29T23:30:00Z"))).toBe("2026-11-16"); // still Sunday
  });

  it("has five packs, better ones with more stickers", () => {
    expect(TIERS.map((t) => t.count)).toEqual([6, 5, 5, 4, 3]);
  });

  it("shows Cromos only with the Fantasy, in football", () => {
    const ids = (modules: string[], sport: "futbol" | "badminton") =>
      visibleNav({ permissions: new Set(), modules: new Set(modules as never[]), terms: { family: "team" }, sport }).map((e) => e.id);
    expect(ids(["fantasy", "stickers"], "futbol")).toContain("stickers");
    expect(ids(["stickers"], "futbol")).not.toContain("stickers");
    expect(ids(["fantasy", "stickers"], "badminton")).not.toContain("stickers");
  });
});
