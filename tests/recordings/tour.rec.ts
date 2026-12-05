import { expect, test } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, OTHER_CLUBS, OUT, readIds } from "./demo";

/**
 * The walk through the real app for video 1 («Todo tu club en una app»):
 * one take per profile (admin, coach, player), filmed frame by frame at
 * 30 fps and 1170 px wide, plus the home page of each demo club.
 */
test.setTimeout(360_000);
const base = `/club/${DEMO.slug}`;

test("clubs", async ({ browser }) => {
  for (const c of [{ slug: DEMO.slug, email: DEMO.admin.email }, ...OTHER_CLUBS.map((o) => ({ slug: o.slug, email: o.admin.email }))]) {
    const { ctx, page } = await signIn(browser, c.email);
    await page.goto(`/club/${c.slug}/mi-zona`);
    await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/club-${c.slug}.jpg`, type: "jpeg", quality: 92 });
    await ctx.close();
  }
});

test("admin", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "admin");
  const quick = page.getByRole("navigation", { name: "Accesos rápidos" });
  await cam.go(`${base}/mi-zona`);
  cam.mark("inicio");
  await cam.hold(1.2);
  await cam.scroll(560, 1.6);
  await cam.hold(0.6);
  await cam.tap(quick.getByRole("link", { name: "Jugadores" }), { navigates: true });
  cam.mark("jugadores");
  await cam.hold(0.7);
  await cam.scroll(page.getByText(/^\d+ jugadores$/i).first(), 1.5, 90);
  await cam.hold(0.4);
  await cam.scroll(420, 1.4);
  await cam.hold(0.5);
  await cam.tap(quick.getByRole("button", { name: "Más" }));
  await cam.hold(0.5);
  await cam.tap(page.getByRole("dialog").getByRole("link", { name: "Pagos" }), { navigates: true });
  cam.mark("pagos");
  await cam.hold(0.6);
  await cam.scroll(page.getByText("Para cobrar").first(), 1.4, 160);
  await cam.hold(1.4);
  cam.done();
  await ctx.close();
});

test("coach", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "coach");
  await cam.go(`${base}/entrenamientos`);
  cam.mark("entrenamientos");
  await cam.hold(0.8);
  const today = page.locator(`a[href*="${sessionId}"]`).first();
  await cam.scroll(today, 1.3, 330);
  await cam.hold(0.4);
  await cam.tap(today, { navigates: true });
  cam.mark("sesion");
  await cam.hold(0.5);
  await cam.scroll(page.getByRole("heading", { name: "Pasar lista" }), 1.2, 70);
  await cam.hold(0.3);
  const rows = page.getByRole("group", { name: /^Asistencia de/ });
  for (const [i, status] of [[1, "Tarde"], [3, "Ausente"], [4, "Justificado"]] as const) {
    await cam.tap(rows.nth(i).getByRole("button", { name: status }), { wait: 250 });
    await cam.hold(0.25);
  }
  const save = page.getByRole("button", { name: /Guardar (lista|cambios)/ });
  await cam.scroll(save, 1.2, 520);
  await cam.tap(save, { wait: 1200 });
  cam.mark("guardada");
  await cam.hold(1.2);
  cam.done();
  await ctx.close();
});

test("live", async ({ browser }) => {
  const { liveGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "live");
  await cam.go(`${base}/competicion/partido/${liveGameId}/directo`);
  cam.mark("directo");
  await cam.hold(1.0);
  const goal = page.getByRole("button", { name: /^Gol$/ }).first();
  await cam.tap(goal, { wait: 1200 });
  await expect(page.getByText(/2\s*[-–]\s*0/).first()).toBeVisible({ timeout: 10_000 });
  cam.mark("gol");
  await cam.hold(1.6);
  await cam.scroll(page.getByRole("heading", { name: /Minuto a minuto/i }), 1.4, 120);
  await cam.hold(1.0);
  cam.done();
  await ctx.close();
});

test("player", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "player");
  const quick = page.getByRole("navigation", { name: "Accesos rápidos" });
  await cam.go(`${base}/mi-zona`);
  cam.mark("inicio");
  await cam.hold(1.0);
  await cam.scroll(330, 1.2);
  await cam.hold(0.6);
  await cam.tap(quick.getByRole("link", { name: "Mi semana" }), { navigates: true });
  cam.mark("semana");
  await cam.hold(0.6);
  await cam.scroll(520, 1.5);
  await cam.hold(0.5);
  await cam.scroll(-520, 0.9);
  await cam.tap(page.getByRole("link", { name: "Carnet" }).first(), { navigates: true });
  cam.mark("carnet");
  await cam.hold(0.6);
  await cam.scroll(page.getByText("Ver lo que sale al escanearlo"), 1.2, 520);
  await cam.hold(1.8);
  cam.done();
  await ctx.close();
});
