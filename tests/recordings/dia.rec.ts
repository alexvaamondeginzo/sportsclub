import { test } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, readIds } from "./demo";

/**
 * Takes for video 3 («Un día en el club»): the week of every team and the
 * month's receipts (admin), the exercise library, taking attendance and the
 * live match (coach), and the player's week.
 */
test.setTimeout(360_000);
const base = `/club/${DEMO.slug}`;

test("semana", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "semana");
  const quick = page.getByRole("navigation", { name: "Accesos rápidos" });
  await cam.go(`${base}/mi-zona`);
  await cam.hold(0.8);
  await cam.tap(quick.getByRole("link", { name: "Entrenamientos" }), { navigates: true });
  cam.mark("entrenamientos");
  await cam.hold(0.8);
  await cam.scroll(700, 2.4);
  await cam.hold(0.5);
  await cam.scroll(700, 2.4);
  await cam.hold(0.8);
  cam.done();
  await ctx.close();
});

test("recibos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "recibos");
  await cam.go(`${base}/pagos`);
  await cam.hold(0.6);
  await cam.tap(page.getByRole("link", { name: "Recibos", exact: true }).first(), { navigates: true });
  cam.mark("recibos");
  await cam.hold(0.8);
  await cam.scroll(650, 2.2);
  await cam.hold(0.5);
  await cam.scroll(650, 2.2);
  await cam.hold(0.8);
  cam.done();
  await ctx.close();
});

test("biblioteca", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "biblioteca");
  await cam.go(`${base}/entrenamientos/biblioteca`);
  await cam.hold(0.8);
  await cam.scroll(page.getByRole("heading", { name: /Calentamiento/i }).first(), 1.6, 110);
  cam.mark("ejercicios");
  await cam.hold(0.8);
  await cam.scroll(800, 2.6);
  await cam.hold(0.6);
  await cam.scroll(800, 2.6);
  await cam.hold(0.8);
  cam.done();
  await ctx.close();
});

test("lista", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "lista");
  await cam.go(`${base}/entrenamientos/${sessionId}`);
  await cam.scroll(page.getByRole("heading", { name: "Pasar lista" }), 0.01, 70);
  await cam.hold(0.6);
  const rows = page.getByRole("group", { name: /^Asistencia de/ });
  for (const [i, status] of [[0, "Tarde"], [2, "Justificado"], [5, "Ausente"]] as const) {
    await cam.tap(rows.nth(i).getByRole("button", { name: status }), { wait: 200 });
    await cam.hold(0.25);
  }
  const save = page.getByRole("button", { name: /Guardar (lista|cambios)/ });
  await cam.scroll(save, 1.1, 520);
  await cam.tap(save, { wait: 1200 });
  cam.mark("guardada");
  await cam.hold(1.4);
  cam.done();
  await ctx.close();
});

test("directo", async ({ browser }) => {
  const { liveGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "directo");
  await cam.go(`${base}/competicion/partido/${liveGameId}/directo`);
  await cam.hold(0.8);
  await cam.tap(page.getByRole("button", { name: /^Gol$/ }).first(), { wait: 1200 });
  cam.mark("gol");
  await cam.hold(1.2);
  await cam.scroll(900, 2.4);
  await cam.hold(1.0);
  cam.done();
  await ctx.close();
});

test("jugador", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "jugador");
  const quick = page.getByRole("navigation", { name: "Accesos rápidos" });
  await cam.go(`${base}/mi-zona`);
  await cam.hold(0.7);
  await cam.tap(quick.getByRole("link", { name: "Mi semana" }), { navigates: true });
  cam.mark("semana");
  await cam.hold(0.8);
  await cam.scroll(650, 2.2);
  await cam.hold(0.5);
  await cam.scroll(650, 2.2);
  await cam.hold(0.8);
  cam.done();
  await ctx.close();
});
