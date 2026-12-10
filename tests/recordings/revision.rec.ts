import { mkdirSync } from "node:fs";
import { devices, expect, test, type Browser } from "@playwright/test";
import { DEMO, OUT, PASSWORD, readIds } from "./demo";

/**
 * Design review: a full-page JPEG of every page, for each profile, on a phone
 * and (for the admin) on a computer. Writes revision/<profile>-<page>.jpg.
 */
test.setTimeout(1_500_000);
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, userAgent: devices["iPhone 13"].userAgent, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const COMMON = { locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" as const };

const STATIC = [
  "/mi-zona", "/mi-semana", "/avisos", "/avisos/new", "/entrenamientos", "/entrenamientos/attendance", "/entrenamientos/hours", "/entrenamientos/calendar",
  "/entrenamientos/biblioteca", "/entrenamientos/evaluaciones", "/entrenamientos/lesiones", "/entrenamientos/pizarra", "/entrenamientos/new",
  "/competicion", "/competicion/estadisticas", "/competicion/sanciones", "/competicion/nuevo", "/seguimiento", "/carnet", "/fotos", "/tienda",
  "/reservas", "/torneos", "/escolares", "/proteccion", "/cromos", "/fantasy",
  "/pagos", "/pagos/charges", "/pagos/charges/new", "/pagos/fees", "/pagos/gastos", "/pagos/online", "/pagos/remesas", "/pagos/settings",
  "/gestion/panel", "/gestion/empezar", "/gestion/jugadores", "/gestion/jugadores/new", "/gestion/jugadores/import", "/gestion/grupos",
  "/gestion/miembros", "/gestion/miembros/activity", "/gestion/inscripciones", "/gestion/instituciones", "/gestion/memoria", "/gestion/suscripcion",
  "/gestion/ajustes", "/gestion/ajustes/catalog",
];
const withIds = () => {
  const ids = readIds();
  return [
    `/entrenamientos/${ids.sessionId}`, `/competicion/partido/${ids.playedGameId}`, `/competicion/partido/${ids.liveGameId}`,
    `/gestion/grupos/${ids.groupId}`, `/gestion/jugadores/${ids.playerId}`, `/pagos/players/${ids.playerId}`,
  ];
};

async function shoot(browser: Browser, who: string, email: string, device: object, paths: string[]) {
  const ctx = await browser.newContext({ ...device, ...COMMON });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  mkdirSync(`${OUT}/revision`, { recursive: true });
  const all = [...paths.map((p) => `/club/${DEMO.slug}${p}`), "/account"];
  for (const url of all) {
    const name = `${who}${url.replace(`/club/${DEMO.slug}`, "").replace(/[^a-z0-9]+/gi, "-").replace(/-[0-9a-f]{8}-[0-9a-f-]{27}/g, "-id")}`.replace(/-+$/, "");
    try {
      const res = await page.goto(url);
      if (res && res.status() === 404) continue;
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/revision/${name}.jpg`, fullPage: true, type: "jpeg", quality: 70 });
    } catch (e) {
      console.log("revision: could not shoot", name, String(e).slice(0, 200));
    }
  }
  await ctx.close();
}

test("admin móvil", async ({ browser }) => {
  await shoot(browser, "admin", DEMO.admin.email, PHONE, [...STATIC, ...withIds()]);
});
test("admin ordenador", async ({ browser }) => {
  await shoot(browser, "pc", DEMO.admin.email, DESKTOP, [...STATIC, ...withIds()]);
});
test("entrenador", async ({ browser }) => {
  await shoot(browser, "coach", DEMO.coach.email, PHONE, [...STATIC, ...withIds()]);
});
test("jugador", async ({ browser }) => {
  await shoot(browser, "player", DEMO.player.email, PHONE, STATIC);
});
