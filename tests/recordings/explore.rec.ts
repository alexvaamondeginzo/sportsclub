import { mkdirSync } from "node:fs";
import { devices, expect, test, type Browser } from "@playwright/test";
import { DEMO, OTHER_CLUBS, OUT, PASSWORD, readIds } from "./demo";

/**
 * A look around before scripting a video: a full-page still of each page
 * the tour could visit, for each profile (admin, coach, player) and the
 * home page of the other demo clubs. Writes explore/<profile>-<page>.png.
 */
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: devices["iPhone 13"].userAgent, locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" as const };

async function shoot(browser: Browser, who: string, email: string, slug: string, paths: string[]) {
  const ctx = await browser.newContext(PHONE);
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  mkdirSync(`${OUT}/explore`, { recursive: true });
  for (const p of paths) {
    const name = `${who}${p.replace(/[^a-z0-9]+/gi, "-").replace(/-[0-9a-f]{8}-[0-9a-f-]{27}/g, "-id")}`.replace(/-+$/, "");
    try {
      await page.goto(`/club/${slug}${p}`);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/explore/${name}.png`, fullPage: true });
    } catch (e) {
      console.log("explore: could not shoot", name, String(e).slice(0, 200));
    }
  }
  // The menu, open.
  try {
    await page.goto(`/club/${slug}/mi-zona`);
    await page.getByRole("button", { name: /menú/i }).first().click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/explore/${who}-menu.png` });
  } catch (e) {
    console.log("explore: no menu", who, String(e).slice(0, 200));
  }
  await ctx.close();
}

test("admin", async ({ browser }) => {
  const ids = readIds();
  await shoot(browser, "admin", DEMO.admin.email, DEMO.slug, [
    "/mi-zona", "/gestion/panel", "/pagos", "/gestion/jugadores", "/gestion/grupos", `/gestion/grupos/${ids.groupId}`, "/entrenamientos", "/competicion",
    "/gestion/miembros", "/gestion/ajustes", "/entrenamientos/attendance", "/competicion/estadisticas", "/fotos", "/tienda",
  ]);
});

test("coach", async ({ browser }) => {
  const ids = readIds();
  await shoot(browser, "coach", DEMO.coach.email, DEMO.slug, [
    "/mi-zona", "/mi-semana", "/entrenamientos", `/entrenamientos/${ids.sessionId}`, "/competicion", `/competicion/partido/${ids.liveGameId}`,
    `/competicion/partido/${ids.liveGameId}/directo`, `/competicion/partido/${ids.playedGameId}`, "/entrenamientos/pizarra", "/entrenamientos/evaluaciones",
    "/entrenamientos/calendar", "/entrenamientos/biblioteca",
  ]);
});

test("player", async ({ browser }) => {
  await shoot(browser, "player", DEMO.player.email, DEMO.slug, ["/mi-zona", "/mi-semana", "/carnet", "/competicion", "/pagos", "/cromos", "/fantasy"]);
});

test("other clubs", async ({ browser }) => {
  for (const o of OTHER_CLUBS) await shoot(browser, o.slug, o.admin.email, o.slug, ["/mi-zona", "/entrenamientos"]);
});
