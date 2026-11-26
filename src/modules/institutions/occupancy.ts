export type OccupancySlot = {
  space_id: string;
  weekday: number;
  starts_at: string; // "HH:MM" or "HH:MM:SS"
  ends_at: string;
  assigned_club: string | null;
  label: string | null;
  valid_from: string; // YYYY-MM-DD
  valid_to: string | null;
};

const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Slots in force on a given day (YYYY-MM-DD). */
export const activeOn = <S extends Pick<OccupancySlot, "valid_from" | "valid_to">>(slots: readonly S[], day: string) =>
  slots.filter((s) => s.valid_from <= day && (s.valid_to == null || s.valid_to >= day));

export type Occupancy = {
  /** Hours a week the facility is open, all spaces together. */
  openHours: number;
  /** Hours a week given to clubs or named uses. */
  usedHours: number;
  /** 0–100, rounded. */
  percent: number;
  bySpace: { spaceId: string; usedHours: number; percent: number }[];
  /** Weekly hours per club id (named uses under their label, prefixed «·»). */
  byUser: { key: string; hours: number }[];
};

/** Weekly occupancy of a facility from the slots in force. */
export function occupancy(
  facility: { opens_at: string; closes_at: string },
  spaceIds: readonly string[],
  slots: readonly OccupancySlot[],
): Occupancy {
  const dayMinutes = Math.max(0, minutes(facility.closes_at) - minutes(facility.opens_at));
  const perSpace = dayMinutes * 7;
  const used = new Map<string, number>(spaceIds.map((id) => [id, 0]));
  const users = new Map<string, number>();
  for (const s of slots) {
    if (!used.has(s.space_id)) continue;
    const m = Math.max(0, minutes(s.ends_at) - minutes(s.starts_at));
    used.set(s.space_id, (used.get(s.space_id) ?? 0) + m);
    const key = s.assigned_club ?? `·${s.label ?? "Otro uso"}`;
    users.set(key, (users.get(key) ?? 0) + m);
  }
  const usedTotal = [...used.values()].reduce((a, b) => a + b, 0);
  const openTotal = perSpace * spaceIds.length;
  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
  return {
    openHours: openTotal / 60,
    usedHours: usedTotal / 60,
    percent: pct(usedTotal, openTotal),
    bySpace: spaceIds.map((id) => ({ spaceId: id, usedHours: (used.get(id) ?? 0) / 60, percent: pct(used.get(id) ?? 0, perSpace) })),
    byUser: [...users.entries()].map(([key, m]) => ({ key, hours: m / 60 })).sort((a, b) => b.hours - a.hours),
  };
}

/** «12 h» / «1,5 h». */
export const hoursLabel = (h: number) => `${Number.isInteger(h) ? h : h.toFixed(1).replace(".", ",")} h`;
