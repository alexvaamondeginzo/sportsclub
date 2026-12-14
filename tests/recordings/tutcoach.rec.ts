import { test, type Page } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, readIds } from "./demo";

/** Takes for the in-app tutorials of a coach (Javier: Primer equipo and Alevín A). */
test.setTimeout(900_000);
const base = `/club/${DEMO.slug}`;
const ASSETS = "tests/recordings/assets";

async function back(cam: Camera, path: string) {
  await cam.go(path);
  await cam.hold(0.3);
}
const chip = (page: Page, name: string) => page.locator("header .page-actions").getByRole("link", { name, exact: true });
const main = (page: Page, name: string) => page.locator("header").getByRole("link", { name, exact: true }).first();

async function visit(cam: Camera, home: string, label: string, page: Page, name: string, scroll = 400) {
  await cam.step(label, async () => {
    await back(cam, home);
    await cam.tap(chip(page, name), { navigates: true });
    await cam.hold(1.1);
    if (scroll) {
      await cam.scroll(scroll, 1.1);
      await cam.hold(0.7);
    }
  });
}

test("coach-inicio", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "tut-coach-inicio");
  await cam.go(`${base}/mi-zona`);
  await cam.step("portada", async () => {
    await cam.hold(1.8);
  });
  await cam.step("hoy", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Hoy" }).first(), 1.2, 110);
    await cam.hold(1.4);
    await cam.scroll(420, 1.2);
    await cam.hold(1.4);
  });
  await cam.step("tuclub", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Tu club" }).first(), 1.4, 110);
    await cam.hold(1.0);
    await cam.scroll(560, 1.6);
    await cam.hold(1.0);
  });
  cam.done();
  await ctx.close();
});

test("coach-jugadores", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "tut-coach-jugadores");
  const home = `${base}/gestion/jugadores`;
  await cam.go(home);
  await cam.step("lista", async () => {
    await cam.hold(1.4);
    await cam.scroll(700, 1.8);
    await cam.hold(1.0);
  });
  await cam.step("filtro", async () => {
    await cam.scroll(-700, 0.9);
    await page.getByRole("combobox", { name: /Grupo|Equipo/ }).first().selectOption({ label: "Alevín A" });
    await cam.settle(1200);
    await cam.hold(0.6);
    await cam.scroll(620, 1.4);
    await cam.hold(1.0);
  });
  await cam.step("ficha", async () => {
    const first = page.getByRole("main").locator('a[href*="/gestion/jugadores/"]').first();
    await cam.scroll(first, 0.8, 300);
    await cam.tap(first, { navigates: true });
    await cam.hold(1.6);
    await cam.scroll(page.getByRole("heading", { name: /Emergencia/ }).first(), 1.4, 110);
    await cam.hold(1.2);
  });
  await cam.step("observacion", async () => {
    const note = page.getByRole("textbox", { name: "Nueva observación" });
    await cam.scroll(page.getByRole("heading", { name: /Observaciones/ }).first(), 1.2, 110);
    await cam.tap(note, { wait: 150 });
    await cam.type(note, "Mejora mucho con la pierna izquierda. Trabajar el pase largo.", 0.03);
    await cam.tap(page.getByRole("button", { name: "Guardar observación" }), { wait: 1500 });
    await cam.hold(1.6);
  });
  await cam.step("asistencia", async () => {
    await cam.scroll(page.getByRole("heading", { name: /Asistencia/ }).first(), 1.2, 110);
    await cam.hold(1.4);
  });
  cam.done();
  await ctx.close();
});

test("coach-entrenamientos", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "tut-coach-entrenamientos");
  const home = `${base}/entrenamientos`;
  await cam.go(home);
  await cam.step("semana", async () => {
    await cam.hold(1.4);
    await cam.scroll(480, 1.4);
    await cam.hold(0.8);
    await cam.scroll(-480, 0.9);
  });
  await cam.step("abrir", async () => {
    await cam.tap(page.locator(`a[href*="/entrenamientos/${sessionId}"]`).first(), { navigates: true });
    await cam.hold(1.2);
  });
  await cam.step("lista", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Pasar lista" }), 1.0, 70);
    await cam.hold(0.5);
    const groups = page.getByRole("group", { name: /^Asistencia de / });
    await cam.tap(groups.nth(1).getByRole("button", { name: "Tarde" }), { wait: 300 });
    await cam.tap(groups.nth(5).getByRole("button", { name: "Ausente" }), { wait: 300 });
    await cam.hold(0.6);
    const save = page.getByRole("button", { name: /Guardar (lista|cambios)/ });
    await cam.scroll(save, 1.0, 520);
    await cam.tap(save, { wait: 1200 });
    await cam.hold(1.4);
  });
  await cam.step("plan", async () => {
    await cam.scroll(page.getByRole("heading", { name: /Plan de la sesión/ }).first(), 1.2, 110);
    await cam.hold(1.0);
    const add = page.getByRole("button", { name: "Añadir al plan" });
    await cam.scroll(add, 0.8, 420);
    await cam.tap(add, { wait: 1500 });
    await cam.hold(0.6);
    await cam.scroll(page.getByRole("heading", { name: /Plan de la sesión/ }).first(), 1.0, 110);
    await cam.hold(1.4);
  });
  await cam.step("extra", async () => {
    await back(cam, home);
    await cam.tap(main(page, "Sesión extra"), { navigates: true });
    await cam.hold(2.0);
  });
  await visit(cam, home, "equipos", page, "Mis equipos", 400);
  await visit(cam, home, "asistencia", page, "Asistencia", 500);
  await visit(cam, home, "horas", page, "Mis horas", 300);
  await visit(cam, home, "biblioteca", page, "Biblioteca", 500);
  await cam.step("evaluaciones", async () => {
    await back(cam, home);
    await cam.tap(chip(page, "Evaluaciones"), { navigates: true });
    await cam.hold(1.0);
    await cam.scroll(300, 1.0);
    const player = page.getByRole("main").locator('a[href*="/evaluaciones/"]').first();
    await cam.scroll(player, 0.8, 300);
    await cam.tap(player, { navigates: true });
    await cam.hold(0.8);
  });
  await cam.step("puntuar", async () => {
    const sets = page.locator("form fieldset");
    const notes = [4, 3, 4, 5, 4];
    for (let i = 0; i < Math.min(5, await sets.count()); i++) {
      const pick = sets.nth(i).locator("label").nth(notes[i] - 1);
      await cam.scroll(sets.nth(i), 0.5, 200);
      await cam.tap(pick, { wait: 150 });
    }
    const comment = page.getByRole("textbox", { name: /Comentario para la familia/ });
    await cam.scroll(comment, 0.6, 260);
    await cam.type(comment, "Buen trimestre: mucho esfuerzo. Seguir trabajando el juego sin balón.", 0.03);
    await cam.hold(0.6);
  });
  await cam.step("publicar", async () => {
    await cam.tap(page.getByRole("button", { name: /Publicar para la familia/ }), { wait: 1500 });
    await cam.hold(1.6);
  });
  await cam.step("lesiones", async () => {
    await back(cam, home);
    await cam.tap(chip(page, "Lesiones"), { navigates: true });
    await cam.hold(1.0);
    const who = page.getByRole("combobox", { name: "Jugador" });
    await cam.scroll(who, 0.8, 260);
    await who.selectOption({ index: 3 });
    await cam.hold(0.4);
    await page.getByRole("combobox", { name: "Tipo de lesión" }).selectOption({ label: "Ligamento o articulación" });
    await cam.hold(0.4);
    await cam.type(page.getByRole("textbox", { name: "Zona" }), "Tobillo derecho", 0.06);
    await cam.hold(0.5);
    await cam.tap(page.getByRole("button", { name: "Apuntar lesión" }), { wait: 1500 });
    await cam.hold(1.0);
    await cam.scroll(500, 1.2);
    await cam.hold(1.2);
  });
  await cam.step("pizarra", async () => {
    await back(cam, home);
    await cam.tap(chip(page, "Pizarra"), { navigates: true });
    await cam.hold(0.8);
    await cam.tap(main(page, "Nueva jugada"), { navigates: true, wait: 1200 });
    await cam.hold(2.4);
  });
  cam.done();
  await ctx.close();
});

test("coach-partidos", async ({ browser }) => {
  const { liveGameId, nextGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "tut-coach-partidos");
  const home = `${base}/competicion`;
  await cam.go(home);
  await cam.step("lista", async () => {
    await cam.hold(1.2);
    await cam.scroll(600, 1.6);
    await cam.hold(1.0);
  });
  await cam.step("convocar", async () => {
    await cam.go(`${base}/competicion/partido/${nextGameId}`);
    await cam.hold(1.2);
    await cam.scroll(page.getByRole("heading", { name: "Convocatoria" }), 1.0, 110);
    await cam.hold(0.4);
    const rows = page.locator("form li");
    for (let i = 0; i < 6; i++) {
      await cam.tap(rows.nth(i).getByRole("checkbox", { name: "Convocado" }), { wait: 120 });
      if (i < 3) await cam.tap(rows.nth(i).getByRole("checkbox", { name: "Titular" }), { wait: 120 });
      if (i === 3) await cam.scroll(260, 0.6);
    }
    await cam.hold(0.6);
  });
  await cam.step("guardar", async () => {
    const save = page.getByRole("button", { name: "Guardar convocatoria" });
    await cam.scroll(save, 1.0, 500);
    await cam.tap(save, { wait: 1500 });
    await cam.hold(1.6);
  });
  await cam.step("directo", async () => {
    await back(cam, home);
    await cam.tap(page.locator(`a[href*="/partido/${liveGameId}"]`).first(), { navigates: true });
    await cam.hold(1.0);
    await cam.tap(page.getByRole("link", { name: /en directo/i }).first(), { navigates: true });
    await cam.hold(1.6);
    await cam.scroll(420, 1.2);
    await cam.hold(1.2);
  });
  await visit(cam, home, "estadisticas", page, "Estadísticas", 500);
  cam.done();
  await ctx.close();
});

test("coach-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "tut-coach-avisos");
  const home = `${base}/avisos`;
  await cam.go(home);
  await cam.step("inicio", async () => {
    await cam.hold(1.4);
    await cam.scroll(300, 1.0);
    await cam.hold(0.6);
  });
  await cam.step("nuevo", async () => {
    await back(cam, home);
    await cam.tap(main(page, "Nuevo aviso"), { navigates: true });
    await cam.hold(0.8);
    const title = page.getByRole("textbox", { name: "Título" });
    await cam.tap(title, { wait: 150 });
    await cam.type(title, "Convocatoria del sábado", 0.06);
    const body = page.getByRole("textbox", { name: "Aviso" });
    await cam.tap(body, { wait: 150 });
    await cam.type(body, "Quedamos a las 9:15 en el campo con la equipación azul. Traed agua.", 0.03);
    await cam.hold(0.5);
  });
  await cam.step("para", async () => {
    await cam.scroll(page.getByText("Para quién"), 1.0, 140);
    await cam.tap(page.getByRole("checkbox", { name: "Primer equipo" }), { wait: 200 });
    await cam.hold(1.0);
  });
  await cam.step("enviar", async () => {
    const send = page.getByRole("button", { name: "Enviar aviso" });
    await cam.scroll(send, 0.8, 500);
    await cam.tap(send, { navigates: true, wait: 1500 });
    await cam.hold(1.8);
  });
  cam.done();
  await ctx.close();
});

test("coach-fotos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const cam = new Camera(page, "tut-coach-fotos");
  await cam.go(`${base}/fotos`);
  await cam.step("inicio", async () => {
    await cam.hold(1.2);
  });
  await cam.step("album", async () => {
    await cam.tap(page.getByText("Nuevo álbum", { exact: true }), { wait: 300 });
    const title = page.getByRole("textbox", { name: "Título" });
    await cam.tap(title, { wait: 150 });
    await cam.type(title, "Entreno de Navidad", 0.05);
    await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Alevín A" }).catch(() => {});
    await cam.hold(0.6);
    await cam.tap(page.getByRole("button", { name: "Crear álbum" }), { navigates: true, wait: 1500 });
    await cam.hold(1.2);
  });
  await cam.step("subir", async () => {
    const upload = page.getByRole("button", { name: "Subir fotos" });
    await cam.scroll(upload, 0.8, 300);
    const chooser = page.waitForEvent("filechooser");
    await cam.tap(upload, { wait: 100 });
    await (await chooser).setFiles([2, 3].map((i) => `${ASSETS}/album-${i}.jpg`));
    await page.getByRole("status").filter({ hasText: /subid/ }).waitFor({ timeout: 60_000 });
    await cam.settle(1200);
    await cam.hold(1.0);
    await cam.scroll(500, 1.4);
    await cam.hold(1.4);
  });
  cam.done();
  await ctx.close();
});
