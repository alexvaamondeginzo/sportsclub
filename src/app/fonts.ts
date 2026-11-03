import localFont from "next/font/local";

/*
 * Self-hosted from @fontsource-variable packages, so builds never depend
 * on Google Fonts.
 *
 * Montserrat (weights 100–900): headings, the club name, scoreboard figures.
 * Inter (weights 100–900): everything else; built for small sizes on screen.
 */
export const montserrat = localFont({
  variable: "--font-montserrat",
  display: "swap",
  src: [
    { path: "../../node_modules/@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    { path: "../../node_modules/@fontsource-variable/montserrat/files/montserrat-latin-ext-wght-normal.woff2", weight: "100 900", style: "normal" },
  ],
});

export const inter = localFont({
  variable: "--font-inter",
  display: "swap",
  src: [
    { path: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", weight: "100 900", style: "normal" },
    { path: "../../node_modules/@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2", weight: "100 900", style: "normal" },
  ],
});
