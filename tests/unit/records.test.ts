import { describe, expect, it } from "vitest";
import { certificateValidUntil, documentPath, expiryOf, PATH_RE } from "@/modules/documents/catalog";
import { pickPeriod } from "@/lib/season";
import { expenseSchema } from "@/modules/treasury/expenses";

describe("documents", () => {
  it("knows when a document has expired or is about to", () => {
    expect(expiryOf(null, "2026-11-25")).toBe("none");
    expect(expiryOf("2026-11-24", "2026-11-25")).toBe("expired");
    expect(expiryOf("2026-12-20", "2026-11-25")).toBe("soon");
    expect(expiryOf("2027-06-30", "2026-11-25")).toBe("ok");
  });

  it("counts a background check for the club's months, even at the end of a month", () => {
    expect(certificateValidUntil("2026-01-15", 12)).toBe("2027-01-15");
    expect(certificateValidUntil("2026-08-31", 6)).toBe("2027-02-28");
  });

  it("keeps files in the club's own folder", () => {
    const p = documentPath("11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222", "pdf");
    expect(PATH_RE.test(p)).toBe(true);
    expect(PATH_RE.test("../x/evil.pdf")).toBe(false);
  });
});

describe("season period", () => {
  const seasons = [
    { id: "a", name: "Temporada 2025/26", starts_on: "2025-09-01", ends_on: "2026-06-30", is_current: false },
    { id: "b", name: "Temporada 2026/27", starts_on: "2026-09-01", ends_on: "2027-06-30", is_current: true },
  ];
  it("takes the season asked for, else the current one, else the calendar year", () => {
    expect(pickPeriod(seasons, "a", "2026-11-25").label).toBe("Temporada 2025/26");
    expect(pickPeriod(seasons, "zzz", "2026-11-25").from).toBe("2026-09-01");
    expect(pickPeriod([], undefined, "2026-11-25")).toEqual({ id: null, label: "Año 2026", from: "2026-01-01", to: "2026-12-31" });
  });
});

describe("expenses", () => {
  it("reads amounts the Spanish way and refuses nonsense", () => {
    const base = { slug: "x", spentOn: "2026-11-25", category: "equipment", concept: "Balones" };
    expect(expenseSchema.parse({ ...base, amount: "120,50" }).amount).toBe(12050);
    expect(expenseSchema.safeParse({ ...base, amount: "-3" }).success).toBe(false);
    expect(expenseSchema.safeParse({ ...base, amount: "abc" }).success).toBe(false);
  });
});
