import { test, type Page } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, readIds } from "./demo";

/**
 * Takes for the in-app tutorials of players and families (Adrián, of the
 * Primer equipo). The first test, unfilmed, leaves in the club what a family
 * would find there: an album with photos.
 */
test.setTimeout(900_000);
const base = `/club/${DEMO.slug}`;
const ASSETS = "tests/recordings/assets";

async function back(cam: Camera, path: string) {
  await cam.go(path);
  await cam.hold(0.3);
}
const chip = (page: Page, name: string) => page.locator("header .page-actions").getByRole("link", { name, exact: true });

test("jugador-0-preparar", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  await page.goto(`${base}/fotos`);
  await page.getByText("Nuevo álbum", { exact: true }).click();
  await page.getByRole("textbox", { name: "Título" }).fill("Partido contra el Atlético Faro");
  await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Primer equipo" }).catch(() => {});
  await page.getByRole("button", { name: "Crear álbum" }).click();
  await page.getByRole("button", { name: "Subir fotos" }).waitFor();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Subir fotos" }).click();
  await (await chooser).setFiles([1, 2, 3, 4].map((i) => `${ASSETS}/album-${i}.jpg`));
  await page.getByRole("status").filter({ hasText: /subid/ }).waitFor({ timeout: 60_000 });

  // A notice with a poll for the whole club.
  await page.goto(`${base}/avisos/new`);
  await page.getByRole("textbox", { name: "Título" }).fill("¿Quién viene a la cena?");
  await page.getByRole("textbox", { name: "Aviso" }).fill("Para reservar mesa necesitamos saber cuántos seremos el sábado 20. ¡Votad antes del jueves!");
  await page.getByRole("checkbox", { name: /Añadir una encuesta/ }).check();
  await page.getByRole("textbox", { name: "Pregunta" }).fill("¿Vienes a la cena?");
  await page.getByRole("textbox", { name: "Opción 1" }).fill("Sí, voy");
  await page.getByRole("textbox", { name: "Opción 2" }).fill("No puedo");
  await page.getByRole("button", { name: "Enviar aviso" }).click();
  await page.waitForURL(/\/avisos\/[0-9a-f-]{36}/, { timeout: 20_000 });
  await ctx.close();

  // Last term's evaluation of Adrián, published by his coach.
  const { playerId } = readIds();
  const coach = await signIn(browser, DEMO.coach.email);
  await coach.page.goto(`${base}/entrenamientos/evaluaciones/${playerId}`);
  const sets = coach.page.locator("form fieldset");
  const notes = [4, 3, 4, 5, 4];
  for (let i = 0; i < (await sets.count()); i++) {
    await sets.nth(i).locator("label").nth((notes[i] ?? 4) - 1).click();
  }
  await coach.page.getByRole("textbox", { name: /Comentario para la familia/ }).fill("Muy buen trimestre. Gran actitud en cada entreno; tiene que seguir trabajando la colocación sin balón.");
  await coach.page.getByRole("button", { name: /Publicar para la familia/ }).click();
  await coach.page.waitForTimeout(2500);

  // Adrián, called up for the next match.
  const { nextGameId } = readIds();
  await coach.page.goto(`${base}/competicion/partido/${nextGameId}`);
  const rows = coach.page.locator("form li");
  const adrian = rows.filter({ hasText: "Adrián Torres" });
  await adrian.getByRole("checkbox", { name: "Convocado" }).check();
  await adrian.getByRole("checkbox", { name: "Titular" }).check();
  for (let i = 0; i < 12; i++) {
    const box = rows.nth(i).getByRole("checkbox", { name: "Convocado" });
    if (!(await box.isChecked())) await box.check();
  }
  await coach.page.getByRole("button", { name: "Guardar convocatoria" }).click();
  await coach.page.getByText(/Convocatoria guardada/).waitFor({ timeout: 15_000 });
  await coach.ctx.close();
});

test("jugador-inicio", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-inicio");
  await cam.go(`${base}/mi-zona`);
  await cam.step("portada", async () => {
    await cam.hold(1.6);
  });
  await cam.step("hoy", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Hoy" }).first(), 1.2, 110);
    await cam.hold(1.6);
    await cam.scroll(380, 1.2);
    await cam.hold(1.2);
  });
  await cam.step("ficha", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Tu ficha" }).first(), 1.2, 110);
    await cam.hold(1.4);
  });
  await cam.step("proximos", async () => {
    await cam.scroll(page.getByRole("heading", { name: /Próximos entrenamientos/ }).first(), 1.2, 110);
    await cam.hold(1.2);
    await cam.scroll(500, 1.4);
    await cam.hold(1.2);
  });
  cam.done();
  await ctx.close();
});

test("jugador-misemana", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-misemana");
  const home = `${base}/mi-semana`;
  await cam.go(home);
  await cam.step("semana", async () => {
    await cam.hold(1.4);
    await cam.scroll(560, 1.6);
    await cam.hold(1.0);
  });
  await cam.step("avisar", async () => {
    const btn = page.getByRole("button", { name: /^Avisar que no va/ }).first();
    await cam.scroll(btn, 0.8, 360);
    await cam.tap(btn, { wait: 1200 });
    await cam.hold(1.4);
  });
  await cam.step("siva", async () => {
    await cam.tap(page.getByRole("button", { name: /^Sí va/ }).first(), { wait: 1200 });
    await cam.hold(1.0);
  });
  await cam.step("flechas", async () => {
    await back(cam, home);
    await cam.tap(page.getByRole("link", { name: "Semana siguiente" }), { navigates: true });
    await cam.hold(1.4);
  });
  await cam.step("calendario", async () => {
    await back(cam, home);
    await cam.scroll(page.getByRole("heading", { name: /En tu móvil/ }).first(), 1.4, 110);
    await cam.hold(1.0);
    await cam.tap(page.getByRole("button", { name: /enlace de calendario/i }).first(), { wait: 1500 });
    await cam.hold(1.6);
  });
  await cam.step("carnet", async () => {
    await back(cam, home);
    await cam.tap(chip(page, "Carnet"), { navigates: true });
    await cam.hold(2.2);
  });
  cam.done();
  await ctx.close();
});

test("jugador-seguimiento", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-seguimiento");
  await cam.go(`${base}/seguimiento`);
  await cam.step("evaluaciones", async () => {
    await cam.hold(1.4);
    await cam.scroll(page.getByRole("heading", { name: "Evaluaciones" }).first(), 1.0, 110);
    await cam.hold(1.6);
    await cam.scroll(400, 1.2);
    await cam.hold(1.2);
  });
  await cam.step("lesiones", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Lesiones" }).first(), 1.2, 110);
    await cam.hold(1.8);
  });
  cam.done();
  await ctx.close();
});

test("jugador-entrenamientos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-entrenamientos");
  await cam.go(`${base}/entrenamientos`);
  await cam.step("semana", async () => {
    await cam.hold(1.4);
    await cam.scroll(500, 1.4);
    await cam.hold(1.0);
  });
  await cam.step("flechas", async () => {
    await cam.scroll(-500, 0.8);
    await cam.tap(page.getByRole("link", { name: "Semana siguiente" }), { navigates: true });
    await cam.hold(1.4);
  });
  cam.done();
  await ctx.close();
});

test("jugador-partidos", async ({ browser }) => {
  const { nextGameId, playedGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-partidos");
  const home = `${base}/competicion`;
  await cam.go(home);
  await cam.step("lista", async () => {
    await cam.hold(1.2);
    await cam.scroll(300, 1.0);
    await cam.hold(1.0);
    await cam.scroll(600, 1.6);
    await cam.hold(1.0);
  });
  await cam.step("proximo", async () => {
    await cam.go(`${base}/competicion/partido/${nextGameId}`);
    await cam.hold(1.4);
    await cam.scroll(300, 1.0);
    await cam.hold(1.0);
  });
  await cam.step("jugado", async () => {
    await cam.go(`${base}/competicion/partido/${playedGameId}`);
    await cam.hold(1.2);
    await cam.scroll(500, 1.4);
    await cam.hold(1.2);
  });
  await cam.step("estadisticas", async () => {
    await back(cam, home);
    await cam.tap(chip(page, "Estadísticas"), { navigates: true });
    await cam.hold(1.2);
    await cam.scroll(500, 1.4);
    await cam.hold(1.0);
  });
  cam.done();
  await ctx.close();
});

test("jugador-pagos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-pagos");
  await cam.go(`${base}/pagos`);
  await cam.step("resumen", async () => {
    await cam.hold(1.8);
  });
  await cam.step("pagado", async () => {
    await cam.scroll(300, 1.0);
    await cam.hold(1.8);
  });
  cam.done();
  await ctx.close();
});

test("jugador-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-avisos");
  await cam.go(`${base}/avisos`);
  await cam.step("lista", async () => {
    await cam.hold(1.6);
  });
  await cam.step("leer", async () => {
    await cam.tap(page.getByRole("main").getByRole("link", { name: /Cena de Navidad/ }).first(), { navigates: true });
    await cam.hold(2.4);
  });
  await cam.step("votar", async () => {
    await cam.go(`${base}/avisos`);
    await cam.hold(0.3);
    await cam.tap(page.getByRole("main").getByRole("link", { name: /Quién viene a la cena/ }).first(), { navigates: true });
    await cam.hold(1.2);
    const yes = page.getByText("Sí, voy", { exact: true }).first();
    await cam.scroll(yes, 1.0, 360);
    await cam.tap(yes, { wait: 300 });
    await cam.tap(page.getByRole("button", { name: "Votar" }), { wait: 1500 });
    await cam.hold(1.8);
  });
  cam.done();
  await ctx.close();
});

test("jugador-fotos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-fotos");
  await cam.go(`${base}/fotos`);
  await cam.step("lista", async () => {
    await cam.hold(1.6);
  });
  await cam.step("album", async () => {
    await cam.tap(page.getByRole("main").getByRole("link", { name: /Atlético Faro/ }).first(), { navigates: true });
    await cam.hold(1.4);
    await cam.scroll(500, 1.4);
    await cam.hold(1.2);
  });
  await cam.step("foto", async () => {
    const photo = page.getByRole("main").locator("a:has(img), button:has(img)").first();
    await cam.tap(photo, { wait: 1200 });
    await cam.hold(2.0);
    await page.keyboard.press("Escape");
  });
  cam.done();
  await ctx.close();
});

test("jugador-tienda", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-tienda");
  await cam.go(`${base}/tienda`);
  await cam.step("prendas", async () => {
    await cam.hold(1.4);
    await cam.scroll(400, 1.2);
    await cam.hold(1.0);
  });
  await cam.step("pedido", async () => {
    const open = page.getByRole("button", { name: "Pedir Chándal de paseo" });
    await cam.scroll(open, 0.8, 360);
    await cam.tap(open, { wait: 400 });
    const form = page.getByRole("form", { name: "Pedir Chándal de paseo" });
    await form.getByRole("combobox", { name: "Talla" }).selectOption({ label: "M" });
    await cam.hold(0.5);
    await cam.type(form.getByRole("textbox", { name: /Nombre y dorsal/ }), "ADRIÁN 9", 0.1);
    await cam.hold(0.5);
    await cam.tap(form.getByRole("button", { name: "Hacer pedido" }), { wait: 1500 });
    await cam.hold(1.6);
  });
  await cam.step("mispedidos", async () => {
    await cam.scroll(600, 1.4);
    await cam.hold(1.4);
  });
  cam.done();
  await ctx.close();
});

test("jugador-reservas", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-reservas");
  const home = `${base}/reservas`;
  await cam.go(home);
  await cam.step("cuadro", async () => {
    await cam.hold(1.4);
    await cam.tap(page.getByRole("link", { name: "Día siguiente" }), { navigates: true });
    await cam.hold(1.0);
  });
  await cam.step("reservar", async () => {
    const free = page.getByRole("link", { name: /Libre: reservar Campo 2 a las 1[0-2]/ }).first();
    await cam.scroll(free, 1.0, 300);
    await cam.tap(free, { navigates: true });
    await cam.hold(1.0);
    await cam.type(page.getByRole("textbox", { name: /Nota/ }), "Partidillo con amigos", 0.05);
    await cam.hold(0.5);
    await cam.tap(page.getByRole("button", { name: "Reservar" }), { navigates: true, wait: 1500 });
    await cam.hold(1.4);
  });
  await cam.step("mias", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Tus reservas" }), 1.2, 110);
    await cam.hold(1.6);
  });
  cam.done();
  await ctx.close();
});

test("jugador-proteccion", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const cam = new Camera(page, "tut-player-proteccion");
  await cam.go(`${base}/proteccion`);
  await cam.step("inicio", async () => {
    await cam.hold(1.8);
  });
  await cam.step("contar", async () => {
    await cam.scroll(450, 1.4);
    await cam.hold(1.6);
    await cam.scroll(450, 1.4);
    await cam.hold(1.2);
  });
  cam.done();
  await ctx.close();
});
