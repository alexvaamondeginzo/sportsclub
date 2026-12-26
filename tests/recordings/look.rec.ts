import { mkdirSync } from "node:fs";
import { devices, expect, test, type Browser } from "@playwright/test";
import { DEMO, OUT, PASSWORD, readIds } from "./demo";

/**
 * Look check: a few pages of the admin in dark and light mode, on a phone
 * and on a computer. Writes look/<theme>-<device>-<page>.jpg.
 */
test.setTimeout(900_000);
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, userAgent: devices["iPhone 13"].userAgent, isMobile: true, hasTouch: true };
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const COMMON = { locale: "es-ES", timezoneId: "Europe/Madrid", reducedMotion: "reduce" as const };

const pages = () => {
  const ids = readIds();
  return [
    "/mi-zona",
    "/gestion/panel",
    `/gestion/jugadores/${ids.playerId}`,
    `/entrenamientos/${ids.sessionId}`,
    `/competicion/partido/${ids.playedGameId}`,
    "/entrenamientos",
    "/avisos",
    "/pagos",
    "/competicion/estadisticas",
  ];
};

async function shoot(browser: Browser, theme: "dark" | "light", device: "phone" | "pc") {
  const ctx = await browser.newContext({ ...(device === "phone" ? PHONE : DESKTOP), ...COMMON });
  if (theme === "light") await ctx.addInitScript(() => localStorage.setItem("magma-theme", "light"));
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(DEMO.admin.email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  mkdirSync(`${OUT}/look`, { recursive: true });
  for (const p of pages()) {
    const name = `${theme}-${device}${p.replace(/[^a-z0-9]+/gi, "-").replace(/-[0-9a-f]{8}-[0-9a-f-]{27}/g, "-id")}`.replace(/-+$/, "");
    try {
      await page.goto(`/club/${DEMO.slug}${p}`);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/look/${name}.jpg`, fullPage: true, type: "jpeg", quality: 72 });
    } catch (e) {
      console.log("look: could not shoot", name, String(e).slice(0, 200));
    }
  }
  if (device === "pc") {
    // The account menu with the appearance choice.
    await page.goto(`/club/${DEMO.slug}/mi-zona`);
    await page.getByRole("button", { name: /Mi cuenta/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/look/${theme}-pc-menu.jpg`, type: "jpeg", quality: 72 });
  }
  await ctx.close();
}

test("oscuro móvil", async ({ browser }) => shoot(browser, "dark", "phone"));
test("claro móvil", async ({ browser }) => shoot(browser, "light", "phone"));
test("oscuro ordenador", async ({ browser }) => shoot(browser, "dark", "pc"));
test("claro ordenador", async ({ browser }) => shoot(browser, "light", "pc"));
