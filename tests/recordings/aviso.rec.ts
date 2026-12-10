import { test } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, readIds } from "./demo";

/**
 * Takes for video 5 («¿Quién viene hoy?»): the player says he will not come
 * with one tap, and the coach sees who said so before taking attendance.
 */
test.setTimeout(360_000);
const base = `/club/${DEMO.slug}`;

test("jugador", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "jugador");
  await cam.go(`${base}/mi-zona`);
  await cam.hold(0.6);
  const button = page.getByRole("button", { name: /^Avisar que no va/ }).first();
  await cam.scroll(button, 1.0, 360);
  await cam.hold(0.7);
  cam.mark("toque");
  await cam.tap(button, { wait: 1200 });
  await page.getByRole("button", { name: /^Sí va/ }).first().waitFor();
  await cam.settle(400);
  cam.mark("avisado");
  await cam.hold(1.6);
  cam.done();
  await ctx.close();
});

test("entrenador", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "entrenador");
  await cam.go(`${base}/entrenamientos/${sessionId}`);
  await cam.hold(0.6);
  await cam.scroll(page.getByRole("heading", { name: "Pasar lista" }), 1.0, 70);
  cam.mark("lista");
  await cam.hold(0.6);
  const notices = page.getByText("La familia avisó de que no venía");
  for (let i = 0; i < 3; i++) {
    await cam.scroll(notices.nth(i), 0.9, 360);
    cam.mark(`aviso${i + 1}`);
    await cam.hold(0.7);
  }
  const save = page.getByRole("button", { name: /Guardar (lista|cambios)/ });
  await cam.scroll(save, 0.9, 520);
  await cam.tap(save, { wait: 1200 });
  cam.mark("guardada");
  await cam.hold(1.4);
  cam.done();
  await ctx.close();
});
