import type { CSSProperties } from "react";
import { isHexColor, readableForeground } from "./contrast";

export const DEFAULT_BRAND = {
  primary: "#0f6e5c",
  secondary: "#142233",
} as const;

export type BrandColors = {
  primary: string;
  secondary: string;
};

/**
 * CSS custom properties for a club's brand, to set on the club layout
 * root (style={brandStyle(club)}). Invalid colours fall back to the
 * platform default instead of breaking the page.
 */
export function brandStyle(brand: Partial<BrandColors> | null | undefined): CSSProperties {
  const primary = brand?.primary && isHexColor(brand.primary) ? brand.primary : DEFAULT_BRAND.primary;
  const secondary = brand?.secondary && isHexColor(brand.secondary) ? brand.secondary : DEFAULT_BRAND.secondary;

  return {
    "--brand-primary": primary,
    "--brand-primary-foreground": readableForeground(primary).color,
    "--brand-secondary": secondary,
    "--brand-secondary-foreground": readableForeground(secondary).color,
  } as CSSProperties;
}
