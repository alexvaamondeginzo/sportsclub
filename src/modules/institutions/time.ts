/** Island time for the school games (Lanzarote). */
export const CANARY_TZ = "Atlantic/Canary";

/**
 * A wall-clock date and time in a time zone («2026-11-28», «10:30») as
 * an ISO instant. Works across the daylight-saving change and midnight.
 */
export function zonedInstant(date: string, time: string | undefined, timeZone = CANARY_TZ): string {
  const t = time ?? "10:00";
  const guess = new Date(`${date}T${t}:00Z`);
  const local = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(guess);
  const [h, m] = local.split(":").map(Number);
  const [wh, wm] = t.split(":").map(Number);
  let diff = (h * 60 + m - (wh * 60 + wm) + 1440) % 1440;
  if (diff > 720) diff -= 1440;
  return new Date(guess.getTime() - diff * 60_000).toISOString();
}
