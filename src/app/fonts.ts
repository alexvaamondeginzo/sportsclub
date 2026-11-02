import localFont from "next/font/local";

/**
 * Instrument Sans (variable: weight + width), self-hosted from the
 * @fontsource-variable package so builds never depend on Google Fonts.
 * The width axis powers the condensed "scoreboard" figures (.figure).
 */
export const instrumentSans = localFont({
  variable: "--font-instrument",
  display: "swap",
  src: [
    {
      path: "../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-standard-normal.woff2",
      weight: "400 700",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-ext-standard-normal.woff2",
      weight: "400 700",
      style: "normal",
    },
  ],
});
