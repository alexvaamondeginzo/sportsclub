import { describe, expect, it } from "vitest";
import { centsToInput, formatEuros, formatIban, isMonth, isValidIban, monthLabel, monthRange, parseEuros, shiftMonth } from "@/modules/treasury/money";
import { assignFeeSchema, discountRulesSchema, feePlanSchema, settingsSchema } from "@/modules/treasury/schemas";

const nb = (s: string) => s.replace(/ /g, " ");

describe("euros", () => {
  it("reads what people type", () => {
    expect(parseEuros("25")).toBe(2500);
    expect(parseEuros("25,5")).toBe(2550);
    expect(parseEuros("25.50")).toBe(2550);
    expect(parseEuros("25,50 €")).toBe(2550);
    expect(parseEuros("1.234,56")).toBe(123456);
    expect(parseEuros("1,234.56")).toBe(123456);
    expect(parseEuros("1.234")).toBe(123400);
    expect(parseEuros("0")).toBe(0);
  });

  it("rejects what is not an amount", () => {
    for (const bad of ["", "abc", "-5", "25,555", "1,2,3", "12.3.4", "€", undefined]) expect(parseEuros(bad as string)).toBeNull();
  });

  it("shows amounts the Spanish way", () => {
    expect(nb(formatEuros(2550))).toBe("25,50 €");
    expect(nb(formatEuros(123456))).toBe("1234,56 €");
    expect(nb(formatEuros(1234567))).toBe("12.345,67 €");
    expect(nb(formatEuros(BigInt(500)))).toBe("5,00 €");
    expect(centsToInput(3000)).toBe("30");
    expect(centsToInput(2505)).toBe("25,05");
    expect(parseEuros(centsToInput(2505))).toBe(2505);
  });
});

describe("IBAN", () => {
  it("checks the control digits", () => {
    expect(isValidIban("ES91 2100 0418 4502 0005 1332")).toBe(true);
    expect(isValidIban("ES9121000418450200051333")).toBe(false);
    expect(isValidIban("not an iban")).toBe(false);
    expect(formatIban("es9121000418450200051332")).toBe("ES91 2100 0418 4502 0005 1332");
  });

  it("is normalised before saving", () => {
    const r = settingsSchema.safeParse({ slug: "x", dueDay: "5", seasonStartMonth: "9", iban: "es91 2100 0418 4502 0005 1332" });
    expect(r.success && r.data.iban).toBe("ES9121000418450200051332");
    expect(r.success && r.data.autoCharges).toBe(false);
    expect(settingsSchema.safeParse({ slug: "x", dueDay: "5", seasonStartMonth: "9", iban: "ES00 1234" }).success).toBe(false);
  });
});

describe("months", () => {
  it("knows month ranges, including leap years", () => {
    expect(monthRange("2026-11")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(monthRange("2028-02")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthLabel("2026-11")).toBe("noviembre 2026");
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("2026-09")).toBe(true);
  });
});

describe("discounts and instalments", () => {
  it("reads percentages, empty as no discount", () => {
    const r = discountRulesSchema.safeParse({ slug: "c", siblingSecondPct: "10", siblingThirdPct: "", largeFamilyPct: "15 %" });
    expect(r.success && r.data).toMatchObject({ siblingSecondPct: 10, siblingThirdPct: 0, largeFamilyPct: 15 });
  });
  it("rejects percentages out of range or with decimals", () => {
    expect(discountRulesSchema.safeParse({ slug: "c", siblingSecondPct: "120" }).success).toBe(false);
    expect(discountRulesSchema.safeParse({ slug: "c", siblingSecondPct: "7,5" }).success).toBe(false);
    expect(discountRulesSchema.safeParse({ slug: "c", siblingSecondPct: "-5" }).success).toBe(false);
  });
  it("a fee plan admits discounts only when the box is ticked, and is paid at once by default", () => {
    const base = { slug: "c", name: "Matrícula", kind: "one_off", periodicity: "one_off", amount: "90" };
    const plain = feePlanSchema.safeParse(base);
    expect(plain.success && plain.data).toMatchObject({ discountsApply: false, installments: 1 });
    const split = feePlanSchema.safeParse({ ...base, discountsApply: "on", installments: "3" });
    expect(split.success && split.data).toMatchObject({ discountsApply: true, installments: 3 });
    expect(feePlanSchema.safeParse({ ...base, installments: "13" }).success).toBe(false);
  });
  it("a player's assignment keeps the plan's instalments unless one is chosen", () => {
    const base = { slug: "c", playerId: "6f1c1c55-0000-4000-8000-000000000001", feePlanId: "6f1c1c55-0000-4000-8000-000000000002", startsOn: "2026-09-01" };
    const keep = assignFeeSchema.safeParse({ ...base, installments: "" });
    expect(keep.success && keep.data.installments).toBe(null);
    const own = assignFeeSchema.safeParse({ ...base, installments: "10" });
    expect(own.success && own.data.installments).toBe(10);
  });
});
