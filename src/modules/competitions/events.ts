import type { Sport } from "@/core/sports";

/**
 * Pruebas de los deportes de marca. La clave se guarda en
 * meet_results.event; el nombre solo se muestra. «time»: gana el menor
 * tiempo; «distance»: gana la mayor distancia o altura.
 */
export type EventKind = "time" | "distance";
export type SportEvent = { key: string; label: string; kind: EventKind };

const t = (key: string, label: string): SportEvent => ({ key, label, kind: "time" });
const d = (key: string, label: string): SportEvent => ({ key, label, kind: "distance" });

const SWIM: SportEvent[] = [
  t("50_libre", "50 libre"),
  t("100_libre", "100 libre"),
  t("200_libre", "200 libre"),
  t("400_libre", "400 libre"),
  t("800_libre", "800 libre"),
  t("1500_libre", "1500 libre"),
  t("50_espalda", "50 espalda"),
  t("100_espalda", "100 espalda"),
  t("200_espalda", "200 espalda"),
  t("50_braza", "50 braza"),
  t("100_braza", "100 braza"),
  t("200_braza", "200 braza"),
  t("50_mariposa", "50 mariposa"),
  t("100_mariposa", "100 mariposa"),
  t("200_mariposa", "200 mariposa"),
  t("100_estilos", "100 estilos"),
  t("200_estilos", "200 estilos"),
  t("400_estilos", "400 estilos"),
];

const ATHLETICS: SportEvent[] = [
  t("60m", "60 m"),
  t("80m", "80 m"),
  t("100m", "100 m"),
  t("150m", "150 m"),
  t("200m", "200 m"),
  t("300m", "300 m"),
  t("400m", "400 m"),
  t("600m", "600 m"),
  t("800m", "800 m"),
  t("1000m", "1000 m"),
  t("1500m", "1500 m"),
  t("3000m", "3000 m"),
  t("5000m", "5000 m"),
  t("10000m", "10 000 m"),
  t("60m_vallas", "60 m vallas"),
  t("80m_vallas", "80 m vallas"),
  t("100m_vallas", "100 m vallas"),
  t("110m_vallas", "110 m vallas"),
  t("400m_vallas", "400 m vallas"),
  t("2000m_obstaculos", "2000 m obstáculos"),
  t("3000m_obstaculos", "3000 m obstáculos"),
  t("cross", "Cross"),
  t("marcha_3km", "3 km marcha"),
  t("marcha_5km", "5 km marcha"),
  d("longitud", "Salto de longitud"),
  d("triple", "Triple salto"),
  d("altura", "Salto de altura"),
  d("pertiga", "Salto con pértiga"),
  d("peso", "Lanzamiento de peso"),
  d("disco", "Lanzamiento de disco"),
  d("jabalina", "Lanzamiento de jabalina"),
  d("martillo", "Lanzamiento de martillo"),
];

const BY_SPORT: Partial<Record<Sport, SportEvent[]>> = { natacion: SWIM, atletismo: ATHLETICS };

/** The events of a sport (empty when it has no marks yet, e.g. gymnastics). */
export function sportEvents(sport: Sport | null): SportEvent[] {
  return (sport && BY_SPORT[sport]) || [];
}

export function findEvent(sport: Sport | null, key: string): SportEvent | undefined {
  return sportEvents(sport).find((e) => e.key === key);
}

/** Swimming marks only compare within the same pool length. */
export const usesPool = (sport: Sport | null) => sport === "natacion";

// ------------------------------------------------------------------ marks

/**
 * «34.56», «34,56», «1:02.34», «1.02.34», «1'02"34», «12:05» (mm:ss) →
 * milliseconds. Null when it is not a time.
 */
export function parseTime(input: string): number | null {
  let s = input.trim().replace(/"/g, ".").replace(/[’']/g, ":").replace(/,/g, ".").replace(/\s+/g, "").replace(/[:.]+$/, "");
  if (!s) return null;
  // «1.02.34» → «1:02.34»
  if (!s.includes(":") && (s.match(/\./g) ?? []).length === 2) s = s.replace(".", ":");
  const parts = s.split(":");
  if (parts.length > 3) return null;
  const last = parts.pop()!;
  const sm = /^(\d{1,2})(?:\.(\d{1,3}))?$/.exec(last);
  if (!sm || !parts.every((p) => /^\d{1,3}$/.test(p))) return null;
  const sec = Number(sm[1]);
  const frac = sm[2] ? Number(sm[2].padEnd(3, "0")) : 0;
  const [h, min] = parts.length === 2 ? parts.map(Number) : [0, parts.length === 1 ? Number(parts[0]) : 0];
  if (sec >= 60) return null;
  if (parts.length === 2 && min >= 60) return null;
  const ms = ((h * 60 + min) * 60 + sec) * 1000 + frac;
  return ms > 0 && ms <= 36_000_000 ? ms : null;
}

/** 62340 → «1:02.34»; 34560 → «34.56»; 3725000 → «1:02:05.00». */
export function formatTime(ms: number): string {
  const cents = Math.round(ms / 10);
  const hundredths = cents % 100;
  const totalSec = Math.floor(cents / 100);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  const hh = String(hundredths).padStart(2, "0");
  if (h > 0) return `${h}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${hh}`;
  if (min > 0) return `${min}:${String(sec).padStart(2, "0")}.${hh}`;
  return `${sec}.${hh}`;
}

/** «5.42», «5,42», «5,42 m», «542 cm» → centimetres. */
export function parseDistance(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/,/g, ".").replace(/\s+/g, "");
  const cm = /^(\d{1,5})cm$/.exec(s);
  if (cm) return Number(cm[1]) || null;
  const m = /^(\d{1,4})(?:\.(\d{1,2}))?m?$/.exec(s);
  if (!m) return null;
  const v = Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
  return v > 0 && v <= 100_000 ? v : null;
}

/** 542 → «5,42 m». */
export function formatDistance(cm: number): string {
  return `${Math.floor(cm / 100)},${String(cm % 100).padStart(2, "0")} m`;
}

export type Mark = { time_ms: number | null; distance_cm: number | null };

export function formatMark(m: Mark): string {
  if (m.time_ms !== null) return formatTime(m.time_ms);
  if (m.distance_cm !== null) return formatDistance(m.distance_cm);
  return "—";
}

/** Is `a` better than `b`? Times: lower; distances: higher. */
export function isBetter(a: Mark, b: Mark): boolean {
  if (a.time_ms !== null && b.time_ms !== null) return a.time_ms < b.time_ms;
  if (a.distance_cm !== null && b.distance_cm !== null) return a.distance_cm > b.distance_cm;
  return false;
}
