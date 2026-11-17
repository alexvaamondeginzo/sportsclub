/** Days, hours and minutes in a span of milliseconds (never negative). Shared by server and browser. */
export function splitSpan(ms: number): [number, number, number] {
  const m = Math.max(0, Math.floor(ms / 60_000));
  return [Math.floor(m / 1440), Math.floor((m % 1440) / 60), m % 60];
}
