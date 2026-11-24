import { cn } from "@/lib/utils";
import { MAGMA_G_VIEWBOX, MAGMA_PATHS, MAGMA_VIEWBOX, MAGMA_VIEWBOX_TAGLINE, MAGMA_VOLCANO_STROKE } from "./magma-paths";

/** The brand colours of MAGMA (see the project's «logo definitivo»). */
export const MAGMA_COLORS = {
  orange: "#ff6a1a",
  white: "#f7f6f3",
  black: "#0b0b0c",
  grey: "#8e8e93",
  greyOnLight: "#6e6e73",
} as const;

export type MagmaTone = "dark" | "light";

/**
 * The MAGMA logo as a vector: white (or black) letters, the mirrored G in
 * orange with the volcano on its bar. "dark" for dark backgrounds, "light"
 * for white ones. `tagline` adds «gestión de clubes deportivos» below.
 * `mark` draws only the G (small logo). `animate` plays the entrance once
 * (the letters rise from the ground, the G turns, the volcano draws itself);
 * "inview" waits until it is on screen (needs <MagmaInView> around it).
 */
export function MagmaLogo({
  tone = "dark",
  tagline = false,
  mark = false,
  animate = false,
  className,
  title = "MAGMA",
}: {
  tone?: MagmaTone;
  tagline?: boolean;
  mark?: boolean;
  animate?: boolean | "inview";
  className?: string;
  /** Accessible name; pass null when a visible text already names it. */
  title?: string | null;
}) {
  const letters = tone === "dark" ? MAGMA_COLORS.white : MAGMA_COLORS.black;
  const grey = tone === "dark" ? MAGMA_COLORS.grey : MAGMA_COLORS.greyOnLight;
  const o = MAGMA_COLORS.orange;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={mark ? MAGMA_G_VIEWBOX : tagline ? MAGMA_VIEWBOX_TAGLINE : MAGMA_VIEWBOX}
      role={title ? "img" : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      className={cn("magma-logo h-auto overflow-visible", animate === true && "magma-play", className)}
    >
      {mark ? null : (
        <>
          <path className="magma-l magma-l1" fill={letters} d={MAGMA_PATHS.m1} />
          <path className="magma-l magma-l2" fill={letters} d={MAGMA_PATHS.a1} />
        </>
      )}
      <g className="magma-g">
        <path fill={o} d={MAGMA_PATHS.g} />
        <path
          className="magma-volcano"
          fill="none"
          stroke={o}
          strokeWidth={MAGMA_VOLCANO_STROKE}
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          d={MAGMA_PATHS.volcano}
        />
      </g>
      {mark ? null : (
        <>
          <path className="magma-l magma-l3" fill={letters} d={MAGMA_PATHS.m2} />
          <path className="magma-l magma-l4" fill={letters} d={MAGMA_PATHS.a2} />
        </>
      )}
      {tagline && !mark ? <path className="magma-tagline" fill={grey} d={MAGMA_PATHS.tagline} /> : null}
    </svg>
  );
}
