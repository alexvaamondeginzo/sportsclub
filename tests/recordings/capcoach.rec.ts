import { test, type Page } from "@playwright/test";
import { signIn } from "./camera";
import { DEMO, readIds } from "./demo";
import { Shots } from "./shots";

/** Captures for the coach's tutorials (Javier: Primer equipo and Alevín A). */
test.setTimeout(600_000);
const base = `/club/${DEMO.slug}`;
const ASSETS = "tests/recordings/assets";

const H = (p: Page, name: string | RegExp) => p.getByRole("heading", { name }).first();
const chips = (p: Page) => p.locator("header .page-actions").first();
const chip = (p: Page, name: string) => p.locator("header .page-actions").getByRole("link", { name, exact: true });
const main = (p: Page, name: string) => p.locator("header").getByRole("link", { name, exact: true }).first();
const inMain = (p: Page) => p.getByRole("main");

test("cap-coach-inicio", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-inicio");
  await s.go(`${base}/mi-zona`);
  await s.shot("Tu portada", [[page.getByRole("button", { name: "Menú" }), "El menú: todos los apartados que puedes abrir y tu cuenta."]]);
  await s.shot(
    "Tu día",
    [
      [page.locator(".figures > *").filter({ hasText: "Entrenamientos" }), "Tus entrenamientos de hoy y cuántos faltan por pasar lista."],
      [page.locator(".figures > *").filter({ hasText: "Avisos" }), "Los avisos que aún no has leído."],
    ],
    () => s.top(H(page, "Hoy")),
  );
  await s.shot(
    "En el campo hoy",
    [[inMain(page).getByRole("link", { name: /Pasar lista/i }), "Toca «Pasar lista» al empezar el entrenamiento."]],
    () => s.top(H(page, /En el campo hoy/i)),
  );
  s.done();
  await ctx.close();
});

test("cap-coach-jugadores", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-jugadores");
  await s.go(`${base}/gestion/jugadores`);
  await s.shot("Tus jugadores", [
    [page.getByRole("searchbox"), "Busca por nombre o apellidos."],
    [page.getByRole("combobox").first(), "Filtra por equipo, categoría, nivel o estado."],
  ]);
  await s.shot(
    "Su ficha",
    [[H(page, /Emergencia/), "El contacto de emergencia y lo que hay que saber de su salud, siempre a mano."]],
    async () => {
      await inMain(page).locator('a[href*="/gestion/jugadores/"]').first().click();
      await page.waitForURL(/\/gestion\/jugadores\/[0-9a-f-]{36}/);
      await s.settle(600);
      await s.top(H(page, /Emergencia/));
    },
  );
  await s.shot(
    "Apunta una observación",
    [
      [page.getByRole("textbox", { name: "Nueva observación" }), "Lo que veas en los entrenamientos. Solo lo ve el equipo técnico, nunca la familia."],
      [page.getByRole("button", { name: "Guardar observación" }), "Guárdala y queda en su ficha con la fecha."],
    ],
    async () => {
      await page.getByRole("textbox", { name: "Nueva observación" }).fill("Mejora mucho con la pierna izquierda. Trabajar el pase largo.");
      await s.top(H(page, /Observaciones/));
    },
  );
  s.done();
  await ctx.close();
});

test("cap-coach-entrenamientos", async ({ browser }) => {
  const { sessionId, playerId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-entrenamientos");
  await s.go(`${base}/entrenamientos`);
  await s.shot("Tu semana", [
    [inMain(page).locator(`a[href*="/entrenamientos/${sessionId}"]`), "Los entrenamientos de tus equipos, con hora, campo y cuántos van. Toca uno para abrirlo."],
    [main(page, "Sesión extra"), "Añade un entrenamiento fuera del horario."],
    [chips(page), "Tus equipos, asistencia, tus horas, biblioteca, evaluaciones, lesiones y pizarra."],
  ]);
  await s.go(`${base}/entrenamientos/${sessionId}`);
  await s.shot(
    "Pasa lista",
    [
      [page.getByRole("group", { name: /^Asistencia de / }).first(), "Presente, tarde, justificado o ausente: un toque por jugador."],
      [page.locator("li").filter({ hasText: "La familia avisó" }).first(), "Si la familia avisó de que no venía, ya sale marcado."],
    ],
    () => s.top(H(page, "Pasar lista"), 70),
  );
  await s.shot(
    "Guarda la lista",
    [[page.getByRole("button", { name: /Guardar (lista|cambios)/ }), "Al guardar, tus horas se apuntan solas."]],
    () => s.top(page.getByRole("button", { name: /Guardar (lista|cambios)/ }), 560),
  );
  await s.shot(
    "Plan de la sesión",
    [[page.getByRole("button", { name: "Añadir al plan" }), "Añade ejercicios de la biblioteca con su parte y sus minutos."]],
    () => s.top(H(page, /Plan de la sesión/)),
  );
  await s.go(`${base}/entrenamientos/evaluaciones/${playerId}`);
  await s.shot(
    "Evalúa a un jugador",
    [
      [page.locator("form fieldset").first(), "Puntúa del 1 al 5 técnica, táctica, condición física, actitud y trabajo en equipo."],
      [page.getByRole("textbox", { name: /Comentario para la familia/ }), "Añade un comentario para la familia."],
    ],
    async () => {
      const sets = page.locator("form fieldset");
      const notes = [4, 3, 4, 5, 4];
      for (let i = 0; i < Math.min(5, await sets.count()); i++) await sets.nth(i).locator("label").nth(notes[i] - 1).click();
      await page.getByRole("textbox", { name: /Comentario para la familia/ }).fill("Buen trimestre: mucho esfuerzo. Seguir trabajando el juego sin balón.");
      await s.top(page.locator("form fieldset").nth(3), 200);
    },
  );
  await s.shot(
    "Publícala",
    [[page.getByRole("button", { name: /Publicar para la familia/ }), "La familia la ve en su seguimiento. Si aún no, guárdala como borrador."]],
    () => s.top(page.getByRole("button", { name: /Publicar para la familia/ }), 520),
  );
  await s.go(`${base}/entrenamientos`);
  await s.shot(
    "Apunta una lesión",
    [
      [page.getByRole("combobox", { name: "Jugador" }), "Elige al jugador, el tipo de lesión y la zona."],
      [page.getByRole("button", { name: "Apuntar lesión" }), "Mientras dure, sale como no disponible al pasar lista y al convocar."],
    ],
    async () => {
      await chip(page, "Lesiones").click();
      await page.waitForURL(/lesiones/);
      await page.getByRole("combobox", { name: "Jugador" }).selectOption({ index: 3 });
      await page.getByRole("textbox", { name: "Zona" }).fill("Tobillo derecho");
      await s.top(page.getByRole("combobox", { name: "Jugador" }), 220);
    },
  );
  await s.shot("Mis horas", [[page.locator("main h1").first(), "Tus horas se apuntan solas al pasar lista. Aquí añades lo que no sea un entrenamiento."]], async () => {
    await page.goto(`${base}/entrenamientos`);
    await chip(page, "Mis horas").click();
    await page.waitForURL(/horas/);
  });
  await s.shot("Pizarra", [[page.locator("main h1").first(), "Mueve las fichas, dibuja flechas y guarda tus jugadas."]], async () => {
    await page.goto(`${base}/entrenamientos`);
    await chip(page, "Pizarra").click();
    await page.waitForURL(/pizarra/);
    await main(page, "Nueva jugada").click();
    await s.settle(1200);
  });
  s.done();
  await ctx.close();
});

test("cap-coach-partidos", async ({ browser }) => {
  const { liveGameId, nextGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-partidos");
  await s.go(`${base}/competicion/partido/${nextGameId}`);
  const rows = page.locator("form li");
  await s.shot(
    "Haz la convocatoria",
    [
      [rows.first().getByRole("checkbox", { name: "Convocado" }), "Marca a los convocados…"],
      [rows.first().getByRole("checkbox", { name: "Titular" }), "…y a los que salen de titulares."],
    ],
    async () => {
      for (let i = 0; i < 6; i++) {
        await rows.nth(i).getByRole("checkbox", { name: "Convocado" }).check();
        if (i < 3) await rows.nth(i).getByRole("checkbox", { name: "Titular" }).check();
      }
      await s.top(H(page, "Convocatoria"));
    },
  );
  await s.shot(
    "Guárdala",
    [[page.getByRole("button", { name: "Guardar convocatoria" }), "La familia de cada convocado la ve en la app."]],
    () => s.top(page.getByRole("button", { name: "Guardar convocatoria" }), 540),
  );
  await s.go(`${base}/competicion/partido/${liveGameId}`);
  await s.shot(
    "Partido en directo",
    [[page.getByRole("link", { name: /en directo/i }).first(), "Apunta goles, tarjetas, cambios y notas desde el campo, minuto a minuto."]],
  );
  await s.shot("Estadísticas", [[page.locator("main h1").first(), "Balance, goles, rachas, minutos y goleadores."]], async () => {
    await page.goto(`${base}/competicion`);
    await chip(page, "Estadísticas").click();
    await page.waitForURL(/estadisticas/);
  });
  s.done();
  await ctx.close();
});

test("cap-coach-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-avisos");
  await s.go(`${base}/avisos/new`);
  await s.shot("Escribe un aviso", [[page.getByRole("textbox", { name: "Título" }), "Un título y el mensaje."]], async () => {
    await page.getByRole("textbox", { name: "Título" }).fill("Convocatoria del sábado");
    await page.getByRole("textbox", { name: "Aviso" }).fill("Quedamos a las 9:15 en el campo con la equipación azul. Traed agua.");
  });
  await s.shot(
    "Elige el equipo",
    [[page.getByRole("checkbox", { name: "Primer equipo" }), "Llega a sus jugadores, a sus familias y a sus entrenadores."]],
    async () => {
      await page.getByRole("checkbox", { name: "Primer equipo" }).check();
      await s.top(page.getByText("Para quién").first(), 140);
    },
  );
  await s.shot(
    "Enviado",
    [[H(page, /Quién lo ha leído/), "Ves quién lo ha leído."]],
    async () => {
      await page.getByRole("button", { name: "Enviar aviso" }).click();
      await page.waitForURL(/\/avisos\/[0-9a-f-]{36}/);
      await s.settle(800);
      await s.top(H(page, /Quién lo ha leído/), 300);
    },
  );
  s.done();
  await ctx.close();
});

test("cap-coach-fotos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-fotos");
  await s.go(`${base}/fotos`);
  await s.shot("Crea un álbum", [[page.getByRole("button", { name: "Crear álbum" }), "Título, fecha y equipo."]], async () => {
    await page.getByText("Nuevo álbum", { exact: true }).click();
    await page.getByRole("textbox", { name: "Título" }).fill("Entreno de Navidad");
    await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Alevín A" }).catch(() => {});
  });
  await s.shot("Sube las fotos", [[page.getByRole("button", { name: "Subir fotos" }), "Elige varias desde el móvil y se suben de una vez, sin los datos de ubicación."]], async () => {
    await page.getByRole("button", { name: "Crear álbum" }).click();
    await page.getByRole("button", { name: "Subir fotos" }).waitFor();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Subir fotos" }).click();
    await (await chooser).setFiles([2, 3].map((i) => `${ASSETS}/album-${i}.jpg`));
    await page.getByRole("status").filter({ hasText: /subid/ }).waitFor({ timeout: 60_000 });
    await s.settle(1200);
  });
  s.done();
  await ctx.close();
});
