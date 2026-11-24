import "server-only";
import { cacheLife } from "next/cache";
import { publicEnv } from "@/core/env";
import { parseForecast, parseGeocode, type Forecast, type Place } from "./weather-parse";

/**
 * Weather for Volcano: where a place is (OpenStreetMap Nominatim, then
 * Open-Meteo's own place search) and its forecast (Open-Meteo, free, no
 * key, European). Only a place name or address leaves the server, never
 * who asks. Both lookups are cached: places for a month, forecasts for
 * half an hour.
 */

const TIMEOUT_MS = 6000;

function userAgent(): string {
  let site = "";
  try {
    site = publicEnv().NEXT_PUBLIC_SITE_URL ?? "";
  } catch {
    // Not configured (tests): a generic name is enough.
  }
  return `MAGMA-Volcano/1.0${site ? ` (+${site})` : ""}`;
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { "user-agent": userAgent(), accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Coordinates of an address or place name, or null when nobody knows it. */
export async function geocode(query: string): Promise<Place | null> {
  "use cache";
  cacheLife({ stale: 86_400, revalidate: 86_400 * 30, expire: 86_400 * 60 });
  const q = query.trim().slice(0, 200);
  if (!q) return null;
  try {
    const osm = await getJson(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=es&q=${encodeURIComponent(q)}`,
    );
    const hit = parseGeocode("nominatim", osm);
    if (hit) return hit;
  } catch (e) {
    console.error("[volcano/geocode] nominatim", e instanceof Error ? e.message : e);
  }
  // Open-Meteo only knows towns: try the last parts of the address («…, Vigo, Pontevedra»).
  const parts = q.split(",").map((s) => s.trim()).filter(Boolean);
  const candidates = [...new Set([parts.at(-2), parts.at(-1), parts[0]].filter((s): s is string => !!s && !/^\d/.test(s)))];
  for (const name of candidates) {
    try {
      const om = await getJson(
        `https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&format=json&name=${encodeURIComponent(name)}`,
      );
      const hit = parseGeocode("open-meteo", om);
      if (hit) return hit;
    } catch (e) {
      console.error("[volcano/geocode] open-meteo", e instanceof Error ? e.message : e);
    }
  }
  return null;
}

/** Forecast for one day at a place (up to 16 days ahead). */
export async function forecast(lat: number, lon: number, day: string): Promise<Forecast | null> {
  "use cache";
  cacheLife({ stale: 600, revalidate: 1800, expire: 7200 });
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    timezone: "auto",
    start_date: day,
    end_date: day,
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max,sunrise,sunset",
    hourly: "temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m",
    wind_speed_unit: "kmh",
  });
  try {
    return parseForecast(await getJson(`https://api.open-meteo.com/v1/forecast?${params}`));
  } catch (e) {
    console.error("[volcano/forecast]", e instanceof Error ? e.message : e);
    return null;
  }
}
