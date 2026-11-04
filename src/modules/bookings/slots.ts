/** Pure helpers for the booking grid (shared by server and client). */

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Start times of the slots between opening and closing: 08:00, 09:00 … (last one ends at closing). */
export function buildSlots(open: string, close: string, slotMinutes: number): string[] {
  const out: string[] = [];
  for (let t = toMin(open); t + slotMinutes <= toMin(close); t += slotMinutes) out.push(toHHMM(t));
  return out;
}

/** Lengths a booking can have: multiples of the slot up to the maximum (and until closing). */
export function durationOptions(start: string, close: string, slotMinutes: number, maxMinutes: number): number[] {
  const out: number[] = [];
  for (let d = slotMinutes; d <= maxMinutes && toMin(start) + d <= toMin(close); d += slotMinutes) out.push(d);
  return out;
}

export const isHHMM = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Offset (ms) of a time zone at an instant: local wall clock minus UTC. */
function offsetAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - instant;
}

/** The instant (ISO, UTC) of a wall-clock time on a day in a time zone, DST included. */
export function zonedToUtc(day: string, hhmm: string, timeZone: string): string {
  const [y, mo, d] = day.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let guess = wall - offsetAt(wall, timeZone);
  guess = wall - offsetAt(guess, timeZone);
  return new Date(guess).toISOString();
}

export const minutesText = (m: number) => (m % 60 === 0 ? `${m / 60} h` : m > 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
