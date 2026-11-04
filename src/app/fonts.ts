import localFont from "next/font/local";

/*
 * Self-hosted from @fontsource packages, so builds never depend on
 * Google Fonts. Latin subset only: it covers Spanish, Portuguese,
 * Catalan, Galician and the rest of Western Europe.
 *
 * Barlow Condensed: titles, navigation, buttons and figures, in capitals.
 * Barlow: running text, labels, tables.
 * (next/font needs every path written out literally.)
 */
export const barlowCondensed = localFont({
  variable: "--font-condensed",
  display: "swap",
  src: [
    { path: "../../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
});

export const barlow = localFont({
  variable: "--font-barlow",
  display: "swap",
  src: [
    { path: "../../node_modules/@fontsource/barlow/files/barlow-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/@fontsource/barlow/files/barlow-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../node_modules/@fontsource/barlow/files/barlow-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});
