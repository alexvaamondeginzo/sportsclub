import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MODULES, type ModuleKey, type Role } from "@/core/auth/roles";
import type { SportFamily } from "@/core/sports";
import { tutorialSteps } from "@/modules/tutorials/steps";

const steps = (roles: Role[], family: SportFamily = "team", modules: readonly ModuleKey[] = MODULES) =>
  tutorialSteps({ roles, modules: new Set(modules), terms: { family } });

describe("the app's tutorial", () => {
  it("is short for every profile, and every picture exists", () => {
    for (const role of ["admin", "coach", "player", "guardian"] as const) {
      const list = steps([role]);
      expect(list.length).toBeGreaterThan(4);
      expect(list.length).toBeLessThan(10);
      for (const s of list) {
        expect(existsSync(`public/tutorials/${s.image}`), s.image).toBe(true);
        const [x, y, w, h] = s.box;
        expect(x + w).toBeLessThanOrEqual(1);
        expect(y + h).toBeLessThanOrEqual(1);
      }
    }
  });

  it("with several roles, shows the one that covers the most", () => {
    expect(steps(["guardian", "admin"])).toEqual(steps(["admin"]));
    expect(steps(["player", "coach"])).toEqual(steps(["coach"]));
  });

  it("leaves out what the club does not use", () => {
    const titles = (s: { title: string }[]) => s.map((x) => x.title);
    expect(titles(steps(["guardian"], "team", ["training"]))).not.toContain("Pagos");
    expect(titles(steps(["admin"], "racket"))).not.toContain("Partidos");
    expect(titles(steps(["admin"], "team"))).toContain("Partidos");
  });
});
