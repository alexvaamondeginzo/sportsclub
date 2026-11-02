import { describe, expect, it } from "vitest";
import { contrastRatio, INK, readableForeground, relativeLuminance, WHITE } from "@/core/branding/contrast";
import { brandStyle, DEFAULT_BRAND } from "@/core/branding/theme";

describe("contrast", () => {
  it("matches the WCAG reference values", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#ffffff")).toBe(1);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("is symmetric", () => {
    expect(contrastRatio("#0f6e5c", WHITE)).toBeCloseTo(contrastRatio(WHITE, "#0f6e5c"), 10);
  });

  it("rejects malformed colours", () => {
    expect(() => relativeLuminance("red")).toThrow();
    expect(() => relativeLuminance("#fff")).toThrow();
  });

  it("puts white text on dark brands and ink on light ones", () => {
    expect(readableForeground("#0f6e5c")).toMatchObject({ color: WHITE, meetsAA: true });
    expect(readableForeground("#ffd400")).toMatchObject({ color: INK, meetsAA: true });
  });

  it("flags brand colours where no text colour reaches AA", () => {
    // A mid grey-red: best option still below 4.5:1.
    const fg = readableForeground("#e0503c");
    expect(fg.ratio).toBeLessThan(4.5);
    expect(fg.meetsAA).toBe(false);
  });

  it("keeps the platform default readable", () => {
    expect(readableForeground(DEFAULT_BRAND.primary).meetsAA).toBe(true);
    expect(contrastRatio(INK, "#f5f7f6")).toBeGreaterThan(12);
  });
});

describe("brandStyle", () => {
  it("emits the brand variables with a readable foreground", () => {
    expect(brandStyle({ primary: "#ffd400", secondary: "#142233" })).toEqual({
      "--brand-primary": "#ffd400",
      "--brand-primary-foreground": INK,
      "--brand-secondary": "#142233",
      "--brand-secondary-foreground": WHITE,
    });
  });

  it("falls back to the platform default for missing or invalid colours", () => {
    const style = brandStyle({ primary: "javascript:alert(1)" }) as Record<string, string>;
    expect(style["--brand-primary"]).toBe(DEFAULT_BRAND.primary);
    expect((brandStyle(null) as Record<string, string>)["--brand-secondary"]).toBe(DEFAULT_BRAND.secondary);
  });
});
