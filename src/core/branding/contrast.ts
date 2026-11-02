/**
 * Colour helpers for club white-labelling.
 *
 * A club picks any brand colour; the interface must stay readable. We
 * pick the text colour that goes on top (white or ink) by WCAG 2.x
 * contrast ratio, and report when neither reaches AA so the settings
 * screen can warn the admin.
 */

export const INK = "#142233";
export const WHITE = "#ffffff";
export const WCAG_AA_NORMAL = 4.5;

const HEX = /^#([0-9a-f]{6})$/i;

export function isHexColor(value: string): boolean {
  return HEX.test(value);
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a #rrggbb colour (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const m = HEX.exec(hex);
  if (!m) throw new Error(`Invalid colour: ${hex}`);
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 0xff;
  const g = (n >> 8) & 0xff;
  const b = n & 0xff;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export type Foreground = {
  color: string;
  ratio: number;
  meetsAA: boolean;
};

/** Best text colour (white or ink) to place on a background colour. */
export function readableForeground(background: string): Foreground {
  const onWhite = contrastRatio(background, WHITE);
  const onInk = contrastRatio(background, INK);
  const color = onWhite >= onInk ? WHITE : INK;
  const ratio = Math.max(onWhite, onInk);
  return { color, ratio, meetsAA: ratio >= WCAG_AA_NORMAL };
}
