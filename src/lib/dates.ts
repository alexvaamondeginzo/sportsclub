/** Dates are shown in the club's own timezone, never the server's. */
export function formatDate(value: string | Date, timeZone: string, locale = "es-ES"): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone }).format(date);
}
