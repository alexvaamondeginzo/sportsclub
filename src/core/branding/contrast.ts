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

/*
 * Dark theme. The app background is near-black, so a club's brand colour
 * may be too dark to see on it (navy, bottle green). We keep the hue and
 * lift it towards white just enough to reach the target contrast.
 */
export const CANVAS = "#121212";
export const BLACK = "#000000";
/** Brand colour as text or icon on the canvas: WCAG AA for normal text. */
export const ON_CANVAS_TARGET = 4.5;

function toHex(n: number): string {
  return Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");
}

function parse(hex: string): [number, number, number] {
  const m = HEX.exec(hex);
  if (!m) throw new Error(`Invalid colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function toHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rr ? (gg - bb) / d + (gg < bb ? 6 : 0) : max === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4;
  return [h / 6, s, l];
}

function fromHsl([h, s, l]: [number, number, number]): string {
  if (s === 0) return `#${[l, l, l].map((v) => toHex(v * 255)).join("")}`;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    const x = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return `#${[hue(h + 1 / 3), hue(h), hue(h - 1 / 3)].map((v) => toHex(v * 255)).join("")}`;
}

/**
 * The brand colour as shown on the dark canvas: the original if it is
 * already visible enough, otherwise the same hue and saturation with
 * just enough extra lightness to reach the target contrast.
 */
export function adaptForDark(hex: string, background: string = CANVAS, target: number = ON_CANVAS_TARGET): string {
  const base = hex.toLowerCase();
  if (contrastRatio(base, background) >= target) return base;
  const [h, s, l] = toHsl(parse(base));
  for (let lift = l + 0.01; lift <= 1; lift += 0.01) {
    const tint = fromHsl([h, s, lift]);
    if (contrastRatio(tint, background) >= target) return tint;
  }
  return WHITE;
}

/** Contrast a filled control (button) needs against the canvas: WCAG non-text 3:1. */
export const FILL_TARGET = 3;

/** Text colour for a filled brand surface in the dark theme (white or black). */
export function readableOnFill(background: string): Foreground {
  const onWhite = contrastRatio(background, WHITE);
  const onBlack = contrastRatio(background, BLACK);
  const color = onWhite >= onBlack ? WHITE : BLACK;
  const ratio = Math.max(onWhite, onBlack);
  return { color, ratio, meetsAA: ratio >= WCAG_AA_NORMAL };
}

/*
 * Light theme (public websites). The page is near-white, so a pale brand
 * colour (yellow, sky blue) would vanish and white text on it would not
 * read. Same hue and saturation, darkened just enough to reach AA against
 * white, which also makes white text on it readable.
 */
export const LIGHT_CANVAS = "#ffffff";

export function adaptForLight(hex: string, target: number = WCAG_AA_NORMAL): string {
  const base = hex.toLowerCase();
  if (contrastRatio(base, LIGHT_CANVAS) >= target) return base;
  const [h, s, l] = toHsl(parse(base));
  for (let drop = l - 0.01; drop >= 0; drop -= 0.01) {
    const shade = fromHsl([h, s, drop]);
    if (contrastRatio(shade, LIGHT_CANVAS) >= target) return shade;
  }
  return "#000000";
}

/** A very dark version of the colour, for the far end of brand gradients. */
export function deepShade(hex: string): string {
  const [h, s] = toHsl(parse(hex.toLowerCase()));
  return fromHsl([h, Math.min(s, 0.45), 0.07]);
}
