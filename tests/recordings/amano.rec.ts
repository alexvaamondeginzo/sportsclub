import { expect, test } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, readIds } from "./demo";

/**
 * Takes for video 2 («5 cosas que tu club sigue haciendo a mano»): taking
 * attendance with no signal, who has paid, a player's file and the season
 * statistics. The digital card reuses the player take of video 1.
 */
test.setTimeout(360_000);
const base = `/club/${DEMO.slug}`;

test("offline", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "offline");
  await cam.go(`${base}/entrenamientos/${sessionId}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await cam.hold(0.6);
  await cam.scroll(page.getByRole("heading", { name: "Pasar lista" }), 1.2, 70);
  cam.mark("lista");
  await ctx.setOffline(true);
  await page.waitForTimeout(1200);
  await cam.hold(0.9);
  cam.mark("sin-conexion");
  const rows = page.getByRole("group", { name: /^Asistencia de/ });
  for (const [i, status] of [[1, "Tarde"], [2, "Ausente"], [4, "Tarde"]] as const) {
    await cam.tap(rows.nth(i).getByRole("button", { name: status }), { wait: 200 });
    await cam.hold(0.2);
  }
  const save = page.getByRole("button", { name: /Guardar (lista|cambios)/ });
  await cam.scroll(save, 1.1, 520);
  await cam.tap(save, { wait: 900 });
  await expect(page.getByText(/guardado en el móvil/)).toBeVisible({ timeout: 10_000 });
  cam.mark("guardado-en-el-movil");
  await cam.hold(1.6);
  await ctx.setOffline(false);
  await expect(page.getByText(/cambio guardado en el móvil|pendientes? de enviar|Enviando/)).toHaveCount(0, { timeout: 30_000 });
  await page.waitForTimeout(400);
  cam.mark("enviada");
  await cam.hold(1.6);
  cam.done();
  await ctx.close();
});

test("cuotas", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "cuotas");
  await cam.go(`${base}/pagos`);
  await cam.hold(0.6);
  await cam.scroll(page.getByText("Para cobrar").first(), 1.3, 160);
  cam.mark("totales");
  await cam.hold(1.2);
  await cam.scroll(page.getByRole("heading", { name: /Pagos de / }).first(), 1.4, 90);
  cam.mark("lista");
  await cam.hold(0.6);
  await cam.scroll(700, 2.4);
  await cam.hold(1.0);
  cam.done();
  await ctx.close();
});

test("ficha", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "ficha");
  await cam.go(`${base}/gestion/jugadores`);
  await cam.hold(0.5);
  await cam.scroll(page.getByText(/^\d+ jugadores$/i).first(), 1.2, 90);
  cam.mark("lista");
  await cam.hold(0.4);
  await cam.scroll(380, 1.3);
  await cam.hold(0.3);
  const player = page.locator(`a[href*="/gestion/jugadores/"]`).filter({ hasNotText: /nuevo|importar/i }).nth(6);
  await cam.tap(player, { navigates: true });
  cam.mark("ficha");
  await cam.hold(1.0);
  await cam.scroll(620, 2.0);
  await cam.hold(0.6);
  await cam.scroll(620, 2.0);
  await cam.hold(0.8);
  cam.done();
  await ctx.close();
});

test("stats", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "stats");
  const quick = page.getByRole("navigation", { name: "Accesos rápidos" });
  await cam.go(`${base}/mi-zona`);
  await cam.hold(0.4);
  await cam.tap(quick.getByRole("link", { name: "Partidos" }), { navigates: true });
  cam.mark("partidos");
  await cam.hold(0.7);
  await cam.tap(page.getByRole("link", { name: "Estadísticas" }).first(), { navigates: true });
  cam.mark("estadisticas");
  await cam.hold(0.8);
  await cam.scroll(page.getByText("Balance").first(), 1.2, 150);
  await cam.hold(0.6);
  await cam.scroll(page.getByRole("heading", { name: /Resultados partido a partido/i }), 1.6, 120);
  cam.mark("grafica");
  await cam.hold(1.0);
  await cam.scroll(700, 2.0);
  await cam.hold(1.0);
  cam.done();
  await ctx.close();
});
