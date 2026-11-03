/** Dates are shown in the club's own timezone, never the server's. */
export function formatDate(value: string | Date, timeZone: string, locale = "es-ES"): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone }).format(date);
}

/** Date and time in the club's time zone, e.g. "3 nov 2026, 18:40". */
export function formatDateTime(value: string | Date, timeZone: string, locale = "es-ES"): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(date);
}
