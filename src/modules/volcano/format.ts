/**
 * Small pure helpers for Volcano's tools: dates in the club's time zone,
 * directions links and weather words. No server or React imports, so they
 * are unit-tested on their own.
 */

/** Date and time of an instant in the club's time zone: «sábado, 28 de noviembre de 2026, 10:30». */
export function longDateTime(value: string | Date, timeZone: string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(d);
}

/** A calendar day (yyyy-mm-dd) in words: «sábado, 28 de noviembre de 2026». */
export function longDate(isoDay: string): string {
  const d = new Date(`${isoDay}T12:00:00Z`);
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

/** yyyy-mm-dd of an instant in the club's time zone. */
export function dayIn(value: string | Date, timeZone: string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** hh:mm of an instant in the club's time zone. */
export function timeIn(value: string | Date, timeZone: string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }).format(d);
}

/** Whole days from one yyyy-mm-dd to another (negative when `to` is before). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** "Cómo llegar" in Google Maps for an address or place name. Nothing is sent anywhere until the person taps it. */
export function directionsUrl(place: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place.trim())}`;
}

/** Search a place in Google Maps (shows it on the map). */
export function mapUrl(place: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.trim())}`;
}

/** Cents → «1.234,50 €». */
export function euros(cents: number | null | undefined): string {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format((cents ?? 0) / 100);
}

/** «Pérez, Lucía» → «Lucía Pérez» (how some lists store names). */
export function naturalName(name: string): string {
  const parts = name.split(", ");
  return parts.length === 2 ? `${parts[1]} ${parts[0]}` : name;
}

/** Words for the WMO weather codes Open-Meteo returns. */
const WMO: Record<number, string> = {
  0: "despejado",
  1: "casi despejado",
  2: "parcialmente nublado",
  3: "cubierto",
  45: "niebla",
  48: "niebla con escarcha",
  51: "llovizna débil",
  53: "llovizna",
  55: "llovizna intensa",
  56: "llovizna helada débil",
  57: "llovizna helada",
  61: "lluvia débil",
  63: "lluvia",
  65: "lluvia fuerte",
  66: "lluvia helada débil",
  67: "lluvia helada",
  71: "nieve débil",
  73: "nieve",
  75: "nieve fuerte",
  77: "granizo menudo",
  80: "chubascos débiles",
  81: "chubascos",
  82: "chubascos muy fuertes",
  85: "chubascos de nieve",
  86: "chubascos de nieve fuertes",
  95: "tormenta",
  96: "tormenta con granizo",
  99: "tormenta fuerte con granizo",
};

export function weatherWords(code: number | null | undefined): string {
  return code === null || code === undefined ? "sin datos" : (WMO[code] ?? "sin datos");
}

/** Does this sky mean rain, snow or storm? */
export function isWet(code: number | null | undefined): boolean {
  return code !== null && code !== undefined && code >= 51;
}

/** Cuts a long text for the model (keeps whole words). */
export function clip(text: string | null | undefined, max = 400): string | null {
  if (!text) return null;
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 40))}…`;
}

/** A conversation title from the first question. */
export function chatTitle(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return "Nueva conversación";
  return t.length <= 60 ? t : `${t.slice(0, 57).trimEnd()}…`;
}
