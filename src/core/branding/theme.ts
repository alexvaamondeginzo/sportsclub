import type { CSSProperties } from "react";
import { adaptForDark, adaptForLight, deepShade, FILL_TARGET, isHexColor, readableOnFill } from "./contrast";

export const DEFAULT_BRAND = {
  primary: "#0f6e5c",
  secondary: "#142233",
} as const;

export type BrandColors = {
  primary: string;
  secondary: string;
};

export type BrandPalette = {
  /** Brand as text, icons, focus rings and highlights on the dark canvas (≥ 4.5:1). */
  accent: string;
  /** Brand as a filled surface: buttons, badges (≥ 3:1 against the canvas). */
  fill: string;
  /** Text on the fill: white or black, whichever reads better. */
  fillForeground: string;
  /** Secondary colour as chosen; used for glows and large colour fields. */
  secondary: string;
  secondaryForeground: string;
};

/**
 * Derives what the interface actually paints from the two colours a club
 * chose. Invalid colours fall back to the platform default.
 */
export function brandPalette(brand: Partial<BrandColors> | null | undefined): BrandPalette {
  const primary = brand?.primary && isHexColor(brand.primary) ? brand.primary : DEFAULT_BRAND.primary;
  const secondary = brand?.secondary && isHexColor(brand.secondary) ? brand.secondary : DEFAULT_BRAND.secondary;
  const fill = adaptForDark(primary, undefined, FILL_TARGET);
  return {
    accent: adaptForDark(primary),
    fill,
    fillForeground: readableOnFill(fill).color,
    secondary: secondary.toLowerCase(),
    secondaryForeground: readableOnFill(secondary).color,
  };
}

/** CSS custom properties for a club's brand (style={brandStyle(club)} or :root). */
export function brandStyle(brand: Partial<BrandColors> | null | undefined): CSSProperties {
  const p = brandPalette(brand);
  return {
    "--brand-primary": p.accent,
    "--brand-fill": p.fill,
    "--brand-fill-foreground": p.fillForeground,
    "--brand-secondary": p.secondary,
    "--brand-secondary-foreground": p.secondaryForeground,
  } as CSSProperties;
}

/**
 * The brand on the light public website: --site-brand reads as text on
 * white and carries white text when filled (both at least 4.5:1);
 * --site-brand-deep closes the hero gradients.
 */
export function siteBrandVars(brand: Partial<BrandColors> | null | undefined): Record<string, string> {
  const primary = brand?.primary && isHexColor(brand.primary) ? brand.primary : DEFAULT_BRAND.primary;
  const strong = adaptForLight(primary);
  // --site-brand-light: the same colour, readable on the website's dark bands.
  return { "--site-brand": strong, "--site-brand-deep": deepShade(strong), "--site-brand-light": adaptForDark(primary, "#0b0d10") };
}
