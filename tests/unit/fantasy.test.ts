import { describe, expect, it } from "vitest";
import { ALIAS_RE, fantasySport, suggestAlias } from "@/modules/fantasy/catalog";
import { visibleNav } from "@/modules/registry";

describe("fantasy", () => {
  it("suggests initials and dorsal as alias", () => {
    expect(suggestAlias("Lucía", "Pérez", 10)).toBe("LP10");
    expect(suggestAlias("Ñoño", "Álvarez", 7)).toBe("NA7");
    expect(ALIAS_RE.test(suggestAlias("Iker", "Cabrera"))).toBe(true);
  });

  it("is only for football and futsal for now", () => {
    expect(fantasySport("futbol")).toBe(true);
    expect(fantasySport("futbol_sala")).toBe(true);
    expect(fantasySport("badminton")).toBe(false);
    const ids = (sport: "futbol" | "badminton") =>
      visibleNav({ permissions: new Set(), modules: new Set(["fantasy"]), terms: { family: "team" }, sport }).map((e) => e.id);
    expect(ids("futbol")).toContain("fantasy");
    expect(ids("badminton")).not.toContain("fantasy");
  });
});
