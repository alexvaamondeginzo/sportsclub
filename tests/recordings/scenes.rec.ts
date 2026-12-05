import { mkdirSync, writeFileSync } from "node:fs";
import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import { DEMO, OUT, PASSWORD, readIds } from "./demo";

/**
 * Scenes for the social videos, recorded on a phone-sized screen at 3×.
 * Each scene writes <name>/NNNN.jpg (back-to-back screenshots at full
 * resolution, about 8 a second), <name>/frames.json (when each was taken),
 * stills <name>-N.png and <name>.json with the moment of each step.
 * Playwright's video and Chrome's screencast both record at the window's CSS
 * size (390 px wide), too soft for a 1080p video.
 */
// A phone-sized window (the app's mobile layout). Not Chromium's mobile emulation: with it,
// taps land off target when the page zooms.
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, userAgent: devices["iPhone 13"].userAgent, locale: "es-ES", timezoneId: "Europe/Madrid" };

// A soft circle wherever the screen is touched, so the viewer sees the taps.
const TOUCHES = `addEventListener('pointerdown', (e) => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:46px;height:46px;border-radius:50%;' +
    'left:' + (e.clientX - 23) + 'px;top:' + (e.clientY - 23) + 'px;background:rgba(255,255,255,.35);border:3px solid #fff;' +
    'box-shadow:0 0 0 2px rgba(0,0,0,.25);transition:transform .45s ease-out,opacity .45s ease-out;transform:scale(.6)';
  document.documentElement.appendChild(d);
  requestAnimationFrame(() => { d.style.transform = 'scale(1.25)'; d.style.opacity = '0'; });
  setTimeout(() => d.remove(), 600);
}, true);`;

async function signedIn(browser: Browser, email: string) {
  const ctx = await browser.newContext(PHONE);
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  const state = await ctx.storageState();
  await ctx.close();
  return state;
}

async function scene(browser: Browser, name: string, email: string, run: (page: Page, mark: (label: string) => Promise<void>) => Promise<void>) {
  const storageState = await signedIn(browser, email);
  const ctx = await browser.newContext({ ...PHONE, storageState });
  const page = await ctx.newPage();
  await page.addInitScript(TOUCHES);
  mkdirSync(`${OUT}/${name}`, { recursive: true });
  const frames: { file: string; t: number }[] = [];
  const t0 = Date.now();
  let filming = true;
  const camera = (async () => {
    while (filming) {
      const t = (Date.now() - t0) / 1000;
      const buf = await page.screenshot({ type: "jpeg", quality: 90 }).catch(() => null);
      if (!buf) continue;
      const file = `${String(frames.length).padStart(4, "0")}.jpg`;
      frames.push({ file, t });
      writeFileSync(`${OUT}/${name}/${file}`, buf);
    }
  })();
  const marks: { t: number; label: string }[] = [];
  let shot = 0;
  const mark = async (label: string) => {
    marks.push({ t: (Date.now() - t0) / 1000, label });
    await page.screenshot({ path: `${OUT}/${name}-${++shot}.png` });
  };
  await run(page, mark);
  await page.waitForTimeout(800);
  filming = false;
  await camera;
  frames.push({ file: "", t: (Date.now() - t0) / 1000 });
  await ctx.close();
  writeFileSync(`${OUT}/${name}/frames.json`, JSON.stringify(frames));
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(marks, null, 2));
}

test("01 · sin cobertura en el pabellón", async ({ browser }) => {
  const { sessionId } = readIds();
  await scene(browser, "01-sin-cobertura", DEMO.coach.email, async (page, mark) => {
    await page.goto(`/club/${DEMO.slug}/entrenamientos/${sessionId}`);
    const hugo = page.getByRole("group", { name: "Asistencia de Hugo García" });
    await hugo.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -140));
    await page.waitForTimeout(1200);
    await mark("lista");
    await page.context().setOffline(true);
    await page.waitForTimeout(1500);
    await mark("sin-conexion");
    for (const [who, status] of [["Lucía Martín", "Tarde"], ["Pablo Sánchez", "Ausente"], ["Sara Moreno", "Tarde"], ["Daniel Romero", "Ausente"]] as const) {
      await page.getByRole("group", { name: `Asistencia de ${who}` }).getByRole("button", { name: status }).click();
      await page.waitForTimeout(700);
    }
    await mark("marcados");
    await page.getByRole("button", { name: /Guardar (lista|cambios)/ }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.getByRole("button", { name: /Guardar (lista|cambios)/ }).click();
    await expect(page.getByText(/Sin conexión · 1 cambio guardado en el móvil/)).toBeVisible();
    await page.waitForTimeout(1800);
    await mark("guardado-en-el-movil");
    await page.context().setOffline(false);
    await expect(page.getByText(/cambio guardado en el móvil|pendientes? de enviar|Enviando/)).toHaveCount(0, { timeout: 30_000 });
    await page.waitForTimeout(600);
    await mark("enviada");
    await page.waitForTimeout(1500);
  });
});

/** Slow scroll, for the camera. */
async function glide(page: Page, px: number, ms = 1600) {
  const steps = Math.max(1, Math.round(ms / 50));
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, px / steps);
    await page.waitForTimeout(50);
  }
}

test("02 · inicio del club", async ({ browser }) => {
  await scene(browser, "02-inicio", DEMO.admin.email, async (page, mark) => {
    await page.goto(`/club/${DEMO.slug}/mi-zona`);
    await page.waitForTimeout(1500);
    await mark("inicio");
    await glide(page, 500);
    await page.waitForTimeout(800);
    await mark("hoy");
  });
});

test("03 · cuotas", async ({ browser }) => {
  await scene(browser, "03-cuotas", DEMO.admin.email, async (page, mark) => {
    await page.goto(`/club/${DEMO.slug}/pagos`);
    await page.waitForTimeout(1500);
    await mark("pagos");
    await glide(page, 600);
    await page.waitForTimeout(800);
    await mark("recibos");
  });
});

test("04 · aviso con encuesta", async ({ browser }) => {
  const { noticeId } = readIds();
  await scene(browser, "04-aviso", DEMO.admin.email, async (page, mark) => {
    await page.goto(`/club/${DEMO.slug}/avisos/${noticeId}`);
    await page.waitForTimeout(1500);
    await mark("aviso");
    await page.getByRole("region", { name: /Encuesta/ }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    await mark("encuesta");
  });
});

test("05 · partido en directo", async ({ browser }) => {
  await scene(browser, "05-directo", DEMO.admin.email, async (page, mark) => {
    await page.goto(`/club/${DEMO.slug}/competicion/nuevo`);
    await page.getByRole("textbox", { name: "Rival" }).fill("CF Getafe Sur");
    await page.getByLabel("Día").fill(new Date().toISOString().slice(0, 10));
    await page.getByLabel("Hora").fill("10:00");
    await page.getByRole("button", { name: "Crear partido" }).click();
    await page.getByRole("link", { name: "Llevar el partido en directo" }).click();
    await page.getByRole("button", { name: "Empezar el directo" }).click();
    await expect(page.getByText(/En directo · minuto/)).toBeVisible();
    await page.waitForTimeout(1200);
    await mark("directo");
    for (let i = 0; i < 2; i++) {
      await page.getByRole("button", { name: "Gol", exact: true }).click();
      await expect(page.getByRole("status").filter({ hasText: "Apuntado." })).toBeVisible();
      await page.waitForTimeout(1000);
    }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    await page.waitForTimeout(1400);
    await mark("marcador");
  });
});

test("06 · semana de entrenamientos", async ({ browser }) => {
  await scene(browser, "06-semana", DEMO.coach.email, async (page, mark) => {
    await page.goto(`/club/${DEMO.slug}/entrenamientos`);
    await page.waitForTimeout(1500);
    await mark("semana");
    await glide(page, 400);
    await page.waitForTimeout(700);
    await mark("sesiones");
  });
});
