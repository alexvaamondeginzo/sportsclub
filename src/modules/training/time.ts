/**
 * Calendar helpers in the club's timezone, without a date library.
 * Sessions are stored as timestamptz; screens group and show them by the
 * club's local day and time.
 */

export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;

function parts(value: string | Date, timeZone: string) {
  const d = typeof value === "string" ? new Date(value) : value;
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** "2026-11-10" in the club's timezone. */
export const localDate = (value: string | Date, tz: string) => parts(value, tz).date;
/** "18:00" in the club's timezone. */
export const localTime = (value: string | Date, tz: string) => parts(value, tz).time;

/** Calendar arithmetic on ISO dates (no timezone involved). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** ISO weekday 1 (Monday) … 7 (Sunday). */
export function isoWeekday(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

export const mondayOf = (iso: string) => addDays(iso, 1 - isoWeekday(iso));

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** "martes 10 nov" */
export function dayLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/** "10–16 nov 2026" */
export function weekLabel(monday: string): string {
  const sunday = addDays(monday, 6);
  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat("es-ES", { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
  };
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7);
  return sameMonth
    ? `${fmt(monday, { day: "numeric" })}–${fmt(sunday, { day: "numeric", month: "short", year: "numeric" })}`
    : `${fmt(monday, { day: "numeric", month: "short" })} – ${fmt(sunday, { day: "numeric", month: "short", year: "numeric" })}`;
}

export function minutesLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : h === 0 ? `${m} min` : `${h} h ${m} min`;
}

export type AttendanceRange = { from: string; to: string };

/** Reads ?desde/?hasta (local dates). Defaults to the last 30 days; at most a year. */
export function attendanceRange(sp: Record<string, string | string[] | undefined>, today: string): AttendanceRange {
  let to = isIsoDate(sp.hasta) ? sp.hasta : today;
  let from = isIsoDate(sp.desde) ? sp.desde : addDays(to, -29);
  if (from > to) [from, to] = [to, from];
  if (from < addDays(to, -365)) from = addDays(to, -365);
  return { from, to };
}
