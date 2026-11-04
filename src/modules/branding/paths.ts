/** The club a "next" path points into (/c/slug/… or /club/slug), if any. */
export function slugFromPath(path: string | undefined): string | null {
  const m = path?.match(/^\/(?:c|club)\/([a-z0-9-]{3,48})(?:\/|$|\?)/);
  return m ? m[1] : null;
}
