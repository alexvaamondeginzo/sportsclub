import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { dayIn, daysBetween, directionsUrl, longDate } from "../format";
import { safely, type VolcanoScope } from "../scope";
import { forecast, geocode } from "../weather";
import { hoursAround } from "../weather-parse";

/**
 * Forecast for a day and place (Open-Meteo, up to 16 days ahead). When no
 * place is given it uses the club's address.
 */
export function weatherTool(scope: VolcanoScope) {
  const tz = scope.kind === "club" ? scope.ctx.timezone : "Europe/Madrid";
  const fallbackPlace = scope.kind === "club" ? scope.ctx.branding.address : null;
  return tool({
    description:
      "Previsión del tiempo (lluvia, temperatura, viento, UV) para un día y lugar, hasta 16 días vista. Pasa la dirección o el lugar del evento (del calendario) y la hora si la sabes; sin lugar usa la dirección del club. Úsala para «¿lloverá?», «¿hará frío?», «¿qué ropa llevo?», «¿se suspenderá por lluvia?».",
    inputSchema: z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Día (yyyy-mm-dd)."),
      time: z.string().regex(/^\d{2}:\d{2}$/).optional().describe("Hora local del evento (hh:mm)."),
      place: z.string().min(2).max(200).optional().describe("Dirección, instalación o localidad."),
    }),
    execute: ({ date, time, place }) =>
      safely("weather", async () => {
        const today = dayIn(scope.now, tz);
        const ahead = daysBetween(today, date);
        if (ahead < 0) return { error: "Solo doy previsiones de hoy en adelante, no el tiempo que hizo." };
        if (ahead > 15) {
          return { error: `Aún no hay previsión fiable para el ${longDate(date)} (faltan ${ahead} días). Se puede consultar a partir de 16 días antes.` };
        }
        const where = place?.trim() || fallbackPlace;
        if (!where) return { error: "No sé dónde es: el club no tiene dirección guardada. Dime la localidad o la instalación." };
        const spot = await geocode(where);
        if (!spot) return { error: `No encuentro «${where}» en el mapa. Prueba con la localidad.` };
        const f = await forecast(spot.lat, spot.lon, date);
        if (!f) return { error: "El servicio del tiempo no responde ahora mismo. Inténtalo en unos minutos." };
        return {
          place: where,
          foundAs: spot.label,
          day: longDate(date),
          daysAhead: ahead,
          reliability: ahead <= 3 ? "alta" : ahead <= 7 ? "media" : "baja (tendencia)",
          summary: {
            sky: f.sky,
            rainLikely: f.wet || (f.rainChance ?? 0) >= 50,
            minC: f.min,
            maxC: f.max,
            rainChancePct: f.rainChance,
            rainMm: f.rainMm,
            windKmh: f.windKmh,
            gustsKmh: f.gustsKmh,
            uvMax: f.uv,
            sunrise: f.sunrise,
            sunset: f.sunset,
          },
          hours: hoursAround(f, time ?? null),
          directions: directionsUrl(where),
          source: "Open-Meteo",
        };
      }),
  });
}
