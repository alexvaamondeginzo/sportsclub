import { useId } from "react";
import { cn } from "@/lib/utils";
import { GNZ_BALL, GNZ_PATHS, GNZ_TRANSFORM, GNZ_VIEWBOX, GNZ_VIEWBOX_COMPACT } from "./gnz-paths";

/** The brand colours of GNZ. */
export const GNZ_COLORS = {
  burgundy: "#3b121b",
  burgundyDeep: "#2d0b12",
  gold: "#d2bb91",
  cream: "#f2e8dc",
  /** Gold and burgundy that read on white (3:1 or more, for graphics). */
  goldOnLight: "#8a6a3a",
  burgundyOnLight: "#4a1622",
} as const;

export type GnzTone = "dark" | "light";

/**
 * The GNZ logo as a vector. "dark" for burgundy or dark backgrounds (gold G,
 * cream N and Z, as in the brand film), "light" for white backgrounds.
 * `animate` plays the brand animation once (the ball bounces in, the letters
 * drop, the ball becomes the dot); "inview" waits until it is on screen
 * (needs <GnzInView> around it). Without motion preferences it is static.
 */
export function GnzLogo({
  tone = "dark",
  tagline = false,
  animate = false,
  className,
  title = "GNZ",
}: {
  tone?: GnzTone;
  tagline?: boolean;
  animate?: boolean | "inview";
  className?: string;
  /** Accessible name; pass null when a visible text already names it. */
  title?: string | null;
}) {
  const id = useId().replace(/:/g, "");
  const g = tone === "dark" ? GNZ_COLORS.gold : GNZ_COLORS.goldOnLight;
  const letters = tone === "dark" ? GNZ_COLORS.cream : GNZ_COLORS.burgundyOnLight;
  return (
    <svg
      viewBox={tagline ? GNZ_VIEWBOX : GNZ_VIEWBOX_COMPACT}
      className={cn("gnz-logo block h-auto", animate === true && "gnz-play", animate === "inview" && "gnz-wait", className)}
      role={title ? "img" : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <radialGradient id={`ball-${id}`} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#fbf3e2" />
          <stop offset=".55" stopColor="#e2cda4" />
          <stop offset="1" stopColor="#a98a5a" />
        </radialGradient>
      </defs>
      <g className="gnz-g">
        <g transform={GNZ_TRANSFORM}>
          <path fill={g} d={GNZ_PATHS.g} />
        </g>
      </g>
      <g className="gnz-n">
        <g transform={GNZ_TRANSFORM}>
          <path fill={letters} d={GNZ_PATHS.n} />
        </g>
      </g>
      <g className="gnz-z">
        <g transform={GNZ_TRANSFORM}>
          <path fill={letters} d={GNZ_PATHS.z} />
        </g>
      </g>
      {tagline ? (
        <>
          <g className="gnz-line-l">
            <g transform={GNZ_TRANSFORM}>
              <path fill={letters} d={GNZ_PATHS.lineLeft} />
            </g>
          </g>
          <g className="gnz-line-r">
            <g transform={GNZ_TRANSFORM}>
              <path fill={g} d={GNZ_PATHS.lineRight} />
            </g>
          </g>
          <g className="gnz-tagline">
            <g transform={GNZ_TRANSFORM}>
              <path fill={letters} d={GNZ_PATHS.tagline} />
            </g>
          </g>
        </>
      ) : null}
      <g className="gnz-ball">
        <circle cx={GNZ_BALL.cx} cy={GNZ_BALL.cy} r={GNZ_BALL.r} fill={tone === "dark" ? `url(#ball-${id})` : g} />
      </g>
    </svg>
  );
}
