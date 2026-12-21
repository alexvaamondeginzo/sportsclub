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
  await s.shot("Inicio", [[page.getByRole("button", { name: "Menú" }), "Menú principal: apartados disponibles para tu perfil y acceso a tu cuenta."]]);
  await s.shot(
    "Resumen del día",
    [
      [inMain(page).getByText("Entrenamientos hoy").locator("xpath=.."), "Entrenamientos de hoy y cuántos están pendientes de pasar lista."],
      [inMain(page).getByText("Avisos sin leer").first().locator("xpath=.."), "Avisos pendientes de leer."],
    ],
    () => s.top(H(page, "Hoy")),
  );
  await s.shot(
    "En el campo hoy",
    [[inMain(page).getByText(/^Pasar lista$/i), "«Pasar lista» abre la lista del entrenamiento para registrar la asistencia."]],
    () => s.top(H(page, /En el campo hoy/i)),
  );
  s.done();
  await ctx.close();
});

test("cap-coach-jugadores", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-jugadores");
  await s.go(`${base}/gestion/jugadores`);
  await s.shot("Jugadores", [
    [page.getByRole("searchbox"), "Busca jugadores por nombre o apellidos."],
    [page.getByRole("combobox").first(), "Filtra la lista por equipo, categoría, nivel o estado."],
  ]);
  await s.shot(
    "Ficha del jugador",
    [[H(page, /Emergencia/), "Contacto de emergencia e información de salud del jugador."]],
    async () => {
      await inMain(page).locator('a[href*="/gestion/jugadores/"]').first().click();
      await page.waitForURL(/\/gestion\/jugadores\/[0-9a-f-]{36}/);
      await s.settle(600);
      await s.top(H(page, /Emergencia/));
    },
  );
  await s.shot(
    "Nueva observación",
    [
      [page.getByRole("textbox", { name: "Nueva observación" }), "Notas sobre el jugador. Solo son visibles para el equipo técnico."],
      [page.getByRole("button", { name: "Guardar observación" }), "Al guardar, la nota queda registrada en la ficha con su fecha."],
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
  await s.shot("Calendario semanal", [
    [inMain(page).locator(`a[href*="/entrenamientos/${sessionId}"]`), "Entrenamientos de tus equipos con hora, campo y asistentes previstos. Al pulsar uno se abre el detalle."],
    [main(page, "Sesión extra"), "Crea un entrenamiento puntual fuera del horario habitual."],
    [chips(page), "Accesos a tus equipos, asistencia, horas, biblioteca de ejercicios, evaluaciones, lesiones y pizarra."],
  ]);
  await s.go(`${base}/entrenamientos/${sessionId}`);
  await s.shot(
    "Pasar lista",
    [
      [page.getByRole("group", { name: /^Asistencia de / }).first(), "Estado de asistencia de cada jugador: presente, tarde, justificado o ausente."],
      [page.locator("li").filter({ hasText: "La familia avisó" }).first(), "Los jugadores cuya familia ha avisado de que no asistirán aparecen ya marcados."],
    ],
    () => s.top(H(page, "Pasar lista"), 70),
  );
  await s.shot(
    "Guardar la lista",
    [[page.getByRole("button", { name: /Guardar (lista|cambios)/ }), "«Guardar» registra la asistencia y suma automáticamente tus horas."]],
    () => s.top(page.getByRole("button", { name: /Guardar (lista|cambios)/ }), 560),
  );
  await s.shot(
    "Plan de la sesión",
    [[page.getByRole("button", { name: "Añadir al plan" }), "Plan de la sesión: ejercicios de la biblioteca con su parte del entrenamiento y su duración."]],
    () => s.top(H(page, /Plan de la sesión/)),
  );
  await s.go(`${base}/entrenamientos/evaluaciones/${playerId}`);
  await s.shot(
    "Evaluar a un jugador",
    [
      [page.locator("form fieldset"), "Puntuación del 1 al 5 en técnica, táctica, condición física, actitud y trabajo en equipo."],
      [page.getByRole("textbox", { name: /Comentario para la familia/ }), "Comentario de la evaluación, visible para la familia cuando se publica."],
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
    "Publicar la evaluación",
    [[page.getByRole("button", { name: /Publicar para la familia/ }), "«Publicar» hace visible la evaluación en el seguimiento de la familia. Como borrador solo la ve el equipo técnico."]],
    () => s.top(page.getByRole("button", { name: /Publicar para la familia/ }), 520),
  );
  await s.go(`${base}/entrenamientos`);
  await s.shot(
    "Nueva lesión",
    [
      [page.getByRole("combobox", { name: "Jugador" }), "Registro de una lesión: jugador, tipo de lesión y zona."],
      [page.getByRole("button", { name: "Apuntar lesión" }), "Mientras la lesión está activa, el jugador figura como no disponible al pasar lista y al convocar."],
    ],
    async () => {
      await s.open(chip(page, "Lesiones"));
      await page.getByRole("combobox", { name: "Jugador" }).selectOption({ index: 3 });
      await page.getByRole("textbox", { name: "Zona" }).fill("Tobillo derecho");
      await s.top(page.getByRole("combobox", { name: "Jugador" }), 220);
    },
  );
  await s.shot("Mis horas", [[page.locator("main h1").first(), "Registro de horas. Las de entrenamiento se suman al pasar lista; aquí se añaden otras horas de trabajo."]], async () => {
    await page.goto(`${base}/entrenamientos`);
    await s.open(chip(page, "Mis horas"));
  });
  await s.shot("Pizarra", [[page.locator("main h1").first(), "Pizarra táctica: permite mover fichas, dibujar flechas y guardar jugadas."]], async () => {
    await page.goto(`${base}/entrenamientos`);
    await s.open(chip(page, "Pizarra"));
    await s.open(main(page, "Nueva jugada"));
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
    "Convocatoria",
    [
      [rows.first().getByRole("checkbox", { name: "Convocado" }), "Casilla «Convocado»: incluye al jugador en la convocatoria del partido."],
      [rows.first().getByRole("checkbox", { name: "Titular" }), "Casilla «Titular»: indica que el jugador forma parte de la alineación inicial."],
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
    "Guardar la convocatoria",
    [[page.getByRole("button", { name: "Guardar convocatoria" }), "La convocatoria guardada es visible en la app para la familia de cada jugador convocado."]],
    () => s.top(page.getByRole("button", { name: "Guardar convocatoria" }), 540),
  );
  await s.go(`${base}/competicion/partido/${liveGameId}`);
  await s.shot(
    "Partido en directo",
    [[page.getByRole("link", { name: /en directo/i }).first(), "Modo directo: registra goles, tarjetas, cambios y notas con su minuto durante el partido."]],
  );
  await s.shot("Estadísticas", [[page.locator("main h1").first(), "Estadísticas de la temporada: balance, goles, rachas, minutos jugados y goleadores."]], async () => {
    await page.goto(`${base}/competicion`);
    await s.open(chip(page, "Estadísticas"));
  });
  s.done();
  await ctx.close();
});

test("cap-coach-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.coach.email);
  const s = new Shots(page, "cap-coach-avisos");
  await s.go(`${base}/avisos/new`);
  await s.shot("Nuevo aviso", [[page.getByRole("textbox", { name: "Título" }), "Título y texto del aviso."]], async () => {
    await page.getByRole("textbox", { name: "Título" }).fill("Convocatoria del sábado");
    await page.getByRole("textbox", { name: "Aviso" }).fill("Quedamos a las 9:15 en el campo con la equipación azul. Traed agua.");
  });
  await s.shot(
    "Destinatarios",
    [[page.getByRole("checkbox", { name: "Primer equipo" }), "Al elegir un equipo, el aviso llega a sus jugadores, sus familias y sus entrenadores."]],
    async () => {
      await page.getByRole("checkbox", { name: "Primer equipo" }).check();
      await s.top(page.getByText("Para quién").first(), 140);
    },
  );
  await s.shot(
    "Aviso enviado",
    [[H(page, /Quién lo ha leído/), "Estado del aviso enviado: quién lo ha leído."]],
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
  await s.shot("Nuevo álbum", [[page.getByRole("button", { name: "Crear álbum" }), "Datos del álbum: título, fecha y equipo."]], async () => {
    await page.getByText("Nuevo álbum", { exact: true }).click();
    await page.getByRole("textbox", { name: "Título" }).fill("Entreno de Navidad");
    await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Alevín A" }).catch(() => {});
  });
  await s.shot("Subir fotos", [[page.getByRole("button", { name: "Subir fotos" }), "Subida de fotos: permite seleccionar varias a la vez. Se eliminan los datos de ubicación de cada foto."]], async () => {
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
