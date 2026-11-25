export type SeasonLike = { id: string; name: string; starts_on: string; ends_on: string; is_current: boolean };
export type Period = { id: string | null; label: string; from: string; to: string };

/**
 * The period a report or list covers: the season asked for, the current
 * season, or (with no seasons) the calendar year of `today`.
 */
export function pickPeriod(seasons: readonly SeasonLike[], wanted: unknown, today: string): Period {
  const chosen = (typeof wanted === "string" && seasons.find((s) => s.id === wanted)) || seasons.find((s) => s.is_current) ||
    seasons.find((s) => s.starts_on <= today && today <= s.ends_on);
  if (chosen) return { id: chosen.id, label: chosen.name, from: chosen.starts_on, to: chosen.ends_on };
  const y = today.slice(0, 4);
  return { id: null, label: `Año ${y}`, from: `${y}-01-01`, to: `${y}-12-31` };
}
