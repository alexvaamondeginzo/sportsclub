import { describe, expect, it } from "vitest";
import {
  adaptForDark,
  BLACK,
  CANVAS,
  contrastRatio,
  FILL_TARGET,
  INK,
  ON_CANVAS_TARGET,
  readableForeground,
  readableOnFill,
  relativeLuminance,
  WHITE,
} from "@/core/branding/contrast";
import { brandPalette, brandStyle, DEFAULT_BRAND } from "@/core/branding/theme";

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

describe("dark theme adaptation", () => {
  it("leaves colours that already read on the canvas untouched", () => {
    expect(adaptForDark("#ffd400")).toBe("#ffd400");
  });

  it("lifts dark brand colours until they reach the target, keeping the hue", () => {
    for (const colour of ["#0f6e5c", "#0f7028", "#ad1aa3", "#142233", "#b4232a", "#000000"]) {
      const accent = adaptForDark(colour);
      expect(contrastRatio(accent, CANVAS)).toBeGreaterThanOrEqual(ON_CANVAS_TARGET);
      // Not washed out to white: the lift is the minimum needed.
      expect(contrastRatio(accent, CANVAS)).toBeLessThan(ON_CANVAS_TARGET + 0.6);
    }
    // Green stays green: the green channel still dominates.
    const g = adaptForDark("#0f7028");
    expect(parseInt(g.slice(3, 5), 16)).toBeGreaterThan(parseInt(g.slice(1, 3), 16));
  });

  it("picks white or black text for filled buttons", () => {
    expect(readableOnFill("#0f7028").color).toBe(WHITE);
    expect(readableOnFill("#ffd400").color).toBe(BLACK);
  });
});

describe("brandPalette / brandStyle", () => {
  it("keeps every painted colour readable on the dark canvas", () => {
    for (const primary of ["#0f6e5c", "#0f7028", "#ad1aa3", "#142233", "#ffd400", "#ffffff", "#000000"]) {
      const p = brandPalette({ primary, secondary: "#142233" });
      expect(contrastRatio(p.accent, CANVAS)).toBeGreaterThanOrEqual(ON_CANVAS_TARGET);
      expect(contrastRatio(p.fill, CANVAS)).toBeGreaterThanOrEqual(FILL_TARGET);
      expect(contrastRatio(p.fill, p.fillForeground)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("emits the brand variables", () => {
    expect(brandStyle({ primary: "#ffd400", secondary: "#142233" })).toEqual({
      "--brand-primary": "#ffd400",
      "--brand-fill": "#ffd400",
      "--brand-fill-foreground": BLACK,
      "--brand-secondary": "#142233",
      "--brand-secondary-foreground": WHITE,
    });
  });

  it("falls back to the platform default for missing or invalid colours", () => {
    const style = brandStyle({ primary: "javascript:alert(1)" }) as Record<string, string>;
    expect(style["--brand-fill"]).toBe(DEFAULT_BRAND.primary);
    expect(style["--brand-primary"]).toBe(adaptForDark(DEFAULT_BRAND.primary));
    expect((brandStyle(null) as Record<string, string>)["--brand-secondary"]).toBe(DEFAULT_BRAND.secondary);
  });

  it("matches the defaults hard-coded in globals.css", () => {
    const p = brandPalette(null);
    expect(p.accent).toBe("#138d76");
    expect(p.fill).toBe("#0f6e5c");
  });
});
