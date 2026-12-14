import { test, type Page } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, readIds } from "./demo";

/**
 * Takes for the in-app tutorials of the club admin, one per section. Each
 * mark names a step; the video shows its caption while those frames play.
 */
test.setTimeout(600_000);
const base = `/club/${DEMO.slug}`;

/** Back to a page without filming the trip, then a short beat on it. */
async function back(cam: Camera, path: string) {
  await cam.go(path);
  await cam.hold(0.3);
}

/** One box of a page's header, by its name. */
const chip = (page: Page, name: string) => page.locator("header .page-actions").getByRole("link", { name, exact: true });

test("entrenamientos", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-entrenamientos");
  const home = `${base}/entrenamientos`;

  // 1 · La semana de todos los equipos
  await cam.go(home);
  cam.mark("semana");
  await cam.hold(1.4);
  await cam.scroll(520, 1.6);
  await cam.hold(0.6);
  await cam.scroll(-520, 1.0);

  // 2 · Cambiar de semana
  cam.mark("flechas");
  await cam.tap(page.getByRole("link", { name: "Semana siguiente" }), { navigates: true });
  await cam.hold(1.0);
  await cam.tap(page.getByRole("link", { name: "Semana anterior" }), { navigates: true });
  await cam.hold(0.5);

  // 3 · Ver un solo equipo
  cam.mark("filtro");
  await cam.tap(page.getByRole("navigation", { name: "Filtrar por grupo" }).getByRole("link", { name: "Alevín A" }), { navigates: true });
  await cam.hold(1.4);

  // 4 · Abrir un entrenamiento y pasar lista
  cam.mark("abrir");
  await cam.tap(page.locator(`a[href*="/entrenamientos/${sessionId}"]`).first(), { navigates: true });
  await cam.hold(1.2);
  cam.mark("lista");
  await cam.scroll(page.getByRole("heading", { name: "Pasar lista" }), 1.0, 70);
  await cam.hold(0.5);
  const groups = page.getByRole("group", { name: /^Asistencia de / });
  await cam.tap(groups.nth(3).getByRole("button", { name: "Ausente" }), { wait: 300 });
  await cam.hold(0.4);
  await cam.tap(groups.nth(4).getByRole("button", { name: "Tarde" }), { wait: 300 });
  await cam.hold(0.4);
  const save = page.getByRole("button", { name: /Guardar (lista|cambios)/ });
  await cam.scroll(save, 1.0, 520);
  cam.mark("guardar");
  await cam.tap(save, { wait: 1200 });
  await cam.hold(1.4);

  // 5 · Una sesión que no está en el horario
  await back(cam, home);
  cam.mark("extra");
  await cam.tap(page.getByRole("link", { name: "Sesión extra" }), { navigates: true });
  await cam.hold(2.2);

  // 6 · Equipos y horarios
  await back(cam, home);
  cam.mark("equipos");
  await cam.tap(chip(page, "Equipos"), { navigates: true });
  await cam.hold(1.6);

  // 7 · El resto de herramientas
  for (const [name, label] of [
    ["Asistencia", "asistencia"],
    ["Horas", "horas"],
    ["Días sin entrenamiento", "calendario"],
    ["Biblioteca", "biblioteca"],
    ["Evaluaciones", "evaluaciones"],
    ["Lesiones", "lesiones"],
    ["Pizarra", "pizarra"],
  ] as const) {
    await back(cam, home);
    cam.mark(label);
    await cam.tap(chip(page, name), { navigates: true });
    await cam.hold(1.0);
    await cam.scroll(380, 1.0);
    await cam.hold(0.6);
  }
  cam.done();
  await ctx.close();
});
