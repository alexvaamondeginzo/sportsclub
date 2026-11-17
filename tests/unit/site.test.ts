import { describe, expect, it } from "vitest";
import { adaptForLight, contrastRatio, deepShade, LIGHT_CANVAS } from "@/core/branding/contrast";
import { dict, langFrom, withLang } from "@/modules/site/i18n";
import { capacitySchema, trialRequestSchema } from "@/modules/site/schemas";
import { paragraphs, slugify } from "@/modules/site/sections";

describe("slugify", () => {
  it("removes accents, ñ and punctuation", () => {
    expect(slugify("¡Gran victoria del Alevín en Arrecife!")).toBe("gran-victoria-del-alevin-en-arrecife");
    expect(slugify("Campeonas de España · 2026")).toBe("campeonas-de-espana-2026");
  });
  it("matches the database's slug rule and never comes out empty", () => {
    for (const t of ["   ", "¿¡!?", "a", "Lucha canaria — 3ª jornada", "x".repeat(200)]) {
      const s = slugify(t);
      expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(s.length).toBeLessThanOrEqual(80);
    }
    expect(slugify("¿¡!?")).toBe("noticia");
  });
});

describe("paragraphs", () => {
  it("splits on blank lines and keeps single line breaks", () => {
    expect(paragraphs("Uno\r\ndos\n\n\nTres\n")).toEqual([["Uno", "dos"], ["Tres"]]);
    expect(paragraphs("  \n\n ")).toEqual([]);
  });
});

describe("site languages", () => {
  it("uses English only when the club turned it on", () => {
    expect(langFrom("en", true)).toBe("en");
    expect(langFrom("en", false)).toBe("es");
    expect(langFrom(["en", "es"], true)).toBe("en");
    expect(langFrom("fr", true)).toBe("es");
    expect(langFrom(undefined, true)).toBe("es");
  });
  it("keeps the language in internal links, before the anchor", () => {
    expect(withLang("/club/x/escuela#prueba", "es")).toBe("/club/x/escuela#prueba");
    expect(withLang("/club/x/escuela#prueba", "en")).toBe("/club/x/escuela?lang=en#prueba");
    expect(withLang("/club/x/escuela?grupo=1", "en")).toBe("/club/x/escuela?grupo=1&lang=en");
  });
  it("has the same texts in both languages", () => {
    expect(Object.keys(dict("en")).sort()).toEqual(Object.keys(dict("es")).sort());
    expect(dict("es").freePlaces(1)).toBe("Queda 1 plaza");
    expect(dict("en").freePlaces(3)).toBe("3 places left");
  });
});

describe("brand colour on the light site", () => {
  it("darkens light brand colours until text on white passes AA", () => {
    for (const c of ["#ffd400", "#7fd1ff", "#00ff88", "#ffffff", "#e30613", "#0b3d91"]) {
      expect(contrastRatio(adaptForLight(c), LIGHT_CANVAS)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("keeps colours that already pass", () => {
    expect(adaptForLight("#0B3D91")).toBe("#0b3d91");
  });
  it("gives a deep shade for the hero gradient that white text reads on", () => {
    expect(contrastRatio(deepShade("#ffd400"), "#ffffff")).toBeGreaterThanOrEqual(7);
  });
});

describe("trial request form", () => {
  const base = { slug: "club", playerName: "Nico Prueba", email: "nico@example.test", consent: "on" };
  it("needs consent and a valid e-mail", () => {
    expect(trialRequestSchema.safeParse(base).success).toBe(true);
    expect(trialRequestSchema.safeParse({ ...base, consent: undefined }).success).toBe(false);
    expect(trialRequestSchema.safeParse({ ...base, email: "no" }).success).toBe(false);
  });
  it("rejects a filled honeypot and impossible years", () => {
    expect(trialRequestSchema.safeParse({ ...base, website: "http://spam" }).success).toBe(false);
    expect(trialRequestSchema.safeParse({ ...base, birthYear: "3000" }).success).toBe(false);
    expect(trialRequestSchema.parse({ ...base, birthYear: "2016", groupId: "" })).toMatchObject({ birthYear: 2016, groupId: null });
  });
});

describe("group places", () => {
  it("allows an empty capacity (no limit) but not zero", () => {
    const g = { slug: "c", groupId: "6f1c1a1e-7a0b-4c55-9e3f-2a9f5f0e4b11", showOnSite: true };
    expect(capacitySchema.parse({ ...g, capacity: "" }).capacity).toBeNull();
    expect(capacitySchema.parse({ ...g, capacity: "12" }).capacity).toBe(12);
    expect(capacitySchema.safeParse({ ...g, capacity: "0" }).success).toBe(false);
  });
});

describe("countdown", () => {
  it("splits a span into days, hours and minutes, never negative", async () => {
    const { splitSpan } = await import("@/modules/site/time");
    expect(splitSpan(((2 * 24 + 3) * 60 + 4) * 60_000 + 59_000)).toEqual([2, 3, 4]);
    expect(splitSpan(-5000)).toEqual([0, 0, 0]);
  });
});
