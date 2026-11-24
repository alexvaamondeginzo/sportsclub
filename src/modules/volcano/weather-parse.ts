import { isWet, weatherWords } from "./format";

/**
 * Pure parsing of the weather services' answers (unit-tested). Anything
 * unexpected becomes null instead of an exception: Volcano then says it
 * could not get the forecast.
 */

export type Place = { lat: number; lon: number; label: string };

export type HourForecast = {
  time: string; // "18:00" local time at the place
  temperature: number | null;
  feelsLike: number | null;
  rainChance: number | null; // %
  rainMm: number | null;
  sky: string;
  windKmh: number | null;
  gustsKmh: number | null;
};

export type Forecast = {
  day: string; // yyyy-mm-dd
  timezone: string;
  sky: string;
  wet: boolean;
  min: number | null;
  max: number | null;
  rainChance: number | null;
  rainMm: number | null;
  windKmh: number | null;
  gustsKmh: number | null;
  uv: number | null;
  sunrise: string | null;
  sunset: string | null;
  hours: HourForecast[];
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export function parseGeocode(source: "nominatim" | "open-meteo", json: unknown): Place | null {
  if (source === "nominatim") {
    const first = obj(arr(json)[0]);
    const lat = Number(first.lat);
    const lon = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat, lon, label: str(first.display_name) ?? "" };
  }
  const first = obj(arr(obj(json).results)[0]);
  const lat = num(first.latitude);
  const lon = num(first.longitude);
  if (lat === null || lon === null) return null;
  const label = [str(first.name), str(first.admin1), str(first.country)].filter(Boolean).join(", ");
  return { lat, lon, label };
}

export function parseForecast(json: unknown): Forecast | null {
  const root = obj(json);
  const daily = obj(root.daily);
  const day = str(arr(daily.time)[0]);
  if (!day) return null;
  const at = (key: string) => num(arr(daily[key])[0]);
  const code = at("weather_code");
  const hourly = obj(root.hourly);
  const times = arr(hourly.time);
  const h = (key: string, i: number) => num(arr(hourly[key])[i]);
  const hours: HourForecast[] = times.flatMap((t, i) => {
    const s = str(t);
    if (!s) return [];
    return [
      {
        time: s.slice(11, 16),
        temperature: h("temperature_2m", i),
        feelsLike: h("apparent_temperature", i),
        rainChance: h("precipitation_probability", i),
        rainMm: h("precipitation", i),
        sky: weatherWords(h("weather_code", i)),
        windKmh: h("wind_speed_10m", i),
        gustsKmh: h("wind_gusts_10m", i),
      },
    ];
  });
  return {
    day,
    timezone: str(root.timezone) ?? "UTC",
    sky: weatherWords(code),
    wet: isWet(code),
    min: at("temperature_2m_min"),
    max: at("temperature_2m_max"),
    rainChance: at("precipitation_probability_max"),
    rainMm: at("precipitation_sum"),
    windKmh: at("wind_speed_10m_max"),
    gustsKmh: at("wind_gusts_10m_max"),
    uv: at("uv_index_max"),
    sunrise: str(arr(daily.sunrise)[0])?.slice(11, 16) ?? null,
    sunset: str(arr(daily.sunset)[0])?.slice(11, 16) ?? null,
    hours,
  };
}

/** The hours around an event (from one hour before to three after), or every 3 hours of the day when there is no time. */
export function hoursAround(f: Forecast, time: string | null): HourForecast[] {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return f.hours.filter((_, i) => i % 3 === 0 && i >= 6);
  const hour = Number(time.slice(0, 2));
  return f.hours.filter((x) => {
    const hh = Number(x.time.slice(0, 2));
    return hh >= hour - 1 && hh <= hour + 3;
  });
}
