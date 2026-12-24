import { describe, expect, it } from "vitest";
import { MODULES, type ModuleKey, type Role } from "@/core/auth/roles";
import { SPORTS, sportTerms, type Sport } from "@/core/sports";
import { tutorialFor } from "@/modules/tutorials/chapters";

const tutorial = (roles: Role[], sport: Sport = "futbol", modules: readonly ModuleKey[] = MODULES) =>
  tutorialFor({ roles, sport, modules: new Set(modules), terms: sportTerms(sport) });
const ids = (t: ReturnType<typeof tutorial>) => t.chapters.map((c) => c.id);
const kinds = (t: ReturnType<typeof tutorial>) => t.chapters.flatMap((c) => c.scenes.map((s) => s.practice.kind));

describe("the app's tutorial", () => {
  it("has a handful of short topics for every profile and sport", () => {
    for (const sport of SPORTS) {
      for (const role of ["admin", "coach", "player", "guardian"] as const) {
        const { chapters } = tutorial([role], sport);
        expect(chapters.length).toBeGreaterThan(3);
        expect(chapters.length).toBeLessThan(9);
        expect(new Set(chapters.map((c) => c.id)).size).toBe(chapters.length);
        for (const c of chapters) {
          expect(c.scenes.length).toBeGreaterThan(0);
          expect(c.scenes.length).toBeLessThan(3);
          for (const s of c.scenes) {
            if (s.practice.kind === "open") expect(s.practice.rows[s.practice.target]).toBeDefined();
            if (s.practice.kind === "explore") expect(s.practice.cards.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("with several roles, shows the one that covers the most", () => {
    expect(tutorial(["guardian", "admin"])).toEqual(tutorial(["admin"]));
    expect(tutorial(["player", "coach"])).toEqual(tutorial(["coach"]));
  });

  it("leaves out what the club does not use", () => {
    expect(ids(tutorial(["guardian"], "futbol", ["training"]))).not.toContain("pagos");
    expect(ids(tutorial(["admin"], "padel"))).not.toContain("partidos");
    expect(kinds(tutorial(["admin"], "padel"))).toContain("book");
    expect(kinds(tutorial(["admin"], "futbol"))).toContain("live");
  });

  it("uses the words of the sport", () => {
    expect(tutorial(["coach"], "baloncesto").words.score.map((s) => s.label)).toContain("Triple");
    expect(tutorial(["coach"], "futbol").words.score.map((s) => s.label)).toEqual(["Gol"]);
  });
});
