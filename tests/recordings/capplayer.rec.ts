import { test, type Page } from "@playwright/test";
import { signIn } from "./camera";
import { DEMO, readIds } from "./demo";
import { Shots } from "./shots";

/**
 * Captures for the tutorials of players and families (Adrián, Primer
 * equipo). The first test, with no captures, leaves in the club what a
 * family would find: an album, a notice with a poll, Adrián's evaluation
 * and his call-up for the next match.
 */
test.setTimeout(600_000);
const base = `/club/${DEMO.slug}`;
const ASSETS = "tests/recordings/assets";

const H = (p: Page, name: string | RegExp) => p.getByRole("heading", { name }).first();
const chip = (p: Page, name: string) => p.locator("header .page-actions").getByRole("link", { name, exact: true });
const inMain = (p: Page) => p.getByRole("main");

test("cap-player-0-preparar", async ({ browser }) => {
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

test("cap-player-inicio", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-inicio");
  await s.go(`${base}/mi-zona`);
  await s.shot("Tu portada", [[page.getByRole("button", { name: "Menú" }), "El menú: todos los apartados del club y tu cuenta."]]);
  await s.shot(
    "Tu día",
    [
      [page.getByRole("button", { name: /^Avisar que no va/ }), "Tu próximo entrenamiento. Si no puedes ir, avisa con un toque."],
      [inMain(page).getByText("Al día", { exact: true }), "Si tienes algo pendiente de pago."],
      [inMain(page).getByText("Sin leer", { exact: true }), "Los avisos que aún no has leído."],
    ],
    () => s.top(H(page, "Hoy")),
  );
  await s.shot(
    "Próximos entrenamientos",
    [[page.getByRole("button", { name: /^Avisar que no va/ }).first(), "Se cuenta con que vas. Si no puedes ir, avisa con un toque antes de que empiece."]],
    () => s.top(H(page, /Próximos entrenamientos/)),
  );
  s.done();
  await ctx.close();
});

test("cap-player-misemana", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-misemana");
  await s.go(`${base}/mi-semana`);
  await s.shot("Tu semana", [
    [page.getByRole("link", { name: "Semana siguiente" }), "Cambia de semana con las flechas."],
    [chip(page, "Carnet"), "Tu carnet: enséñalo en una competición y al escanearlo se ve que es válido."],
  ]);
  await s.shot(
    "¿No puedes ir?",
    [[page.getByRole("button", { name: /^Avisar que no va/ }).first(), "Toca «Avisar que no va» y el entrenador lo verá al pasar lista. Si al final vas, cámbialo."]],
    () => s.top(page.getByRole("button", { name: /^Avisar que no va/ }).first(), 360),
  );
  await s.shot(
    "En tu calendario",
    [[page.getByRole("button", { name: /enlace de calendario/i }).first(), "Crea tu enlace y tendrás entrenamientos y partidos en el calendario del móvil."]],
    () => s.top(H(page, /En tu móvil/)),
  );
  s.done();
  await ctx.close();
});

test("cap-player-seguimiento", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-seguimiento");
  await s.go(`${base}/seguimiento`);
  await s.shot("Tus evaluaciones", [[inMain(page).locator("table").first(), "La nota de cada criterio, del 1 al 5, trimestre a trimestre."]], () => s.top(H(page, "Evaluaciones")));
  await s.shot("El comentario", [[inMain(page).getByText(/Muy buen trimestre/).first(), "Lo que dice tu entrenador de cómo vas."]], () => s.top(inMain(page).getByText(/Muy buen trimestre/).first(), 300));
  await s.shot("Tus lesiones", [[H(page, "Lesiones"), "Las lesiones que ha apuntado el club y desde cuándo estás recuperado."]], () => s.top(H(page, "Lesiones")));
  s.done();
  await ctx.close();
});

test("cap-player-partidos", async ({ browser }) => {
  const { nextGameId, playedGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-partidos");
  await s.go(`${base}/competicion`);
  await s.shot("Los partidos", [[inMain(page).locator('a[href*="/partido/"]').first(), "Los próximos partidos y los resultados. Toca uno para abrirlo."]], () => s.top(inMain(page).locator('a[href*="/partido/"]').first(), 200));
  await s.go(`${base}/competicion/partido/${nextGameId}`);
  await s.shot("Tu convocatoria", [[H(page, "Convocatoria"), "Si vas convocado y si sales de titular, con el día, la hora y el lugar del partido."]], () => s.top(H(page, "Convocatoria"), 300));
  await s.go(`${base}/competicion/partido/${playedGameId}`);
  await s.shot("Partidos jugados", [[page.locator("main h1").first(), "El resultado y la convocatoria de cada partido."]]);
  s.done();
  await ctx.close();
});

test("cap-player-pagos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-pagos");
  await s.go(`${base}/pagos`);
  await s.shot("Mis pagos", [
    [H(page, "Resumen"), "Lo que tienes pendiente con el club. Si no hay nada, estás al día."],
    [H(page, /Pagado/), "Cada recibo pagado, con su justificante."],
  ]);
  s.done();
  await ctx.close();
});

test("cap-player-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-avisos");
  await s.go(`${base}/avisos`);
  await s.shot("Los avisos", [[inMain(page).getByRole("link", { name: /Quién viene a la cena/ }).first(), "Lo que te envían el club y tu entrenador. Toca uno para leerlo."]]);
  await s.shot(
    "Responde a la encuesta",
    [
      [page.getByText("Sí, voy", { exact: true }).first(), "Elige tu respuesta…"],
      [page.getByRole("button", { name: "Votar" }), "…y vota. El club ve el resultado al momento."],
    ],
    async () => {
      await inMain(page).getByRole("link", { name: /Quién viene a la cena/ }).first().click();
      await page.waitForURL(/\/avisos\/[0-9a-f-]{36}/);
      await s.settle(600);
      await page.getByText("Sí, voy", { exact: true }).first().click();
      await s.top(page.getByText("Sí, voy", { exact: true }).first(), 360);
    },
  );
  s.done();
  await ctx.close();
});

test("cap-player-fotos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-fotos");
  await s.go(`${base}/fotos`);
  await s.shot("Los álbumes", [[inMain(page).getByRole("link", { name: /Atlético Faro/ }).first(), "Los álbumes del club y de tu equipo. Toca uno para verlo."]]);
  await s.shot("Un álbum", [[inMain(page).locator("a:has(img), button:has(img)").first(), "Toca una foto para verla en grande."]], async () => {
    await inMain(page).getByRole("link", { name: /Atlético Faro/ }).first().click();
    await s.settle(1000);
    await s.top(H(page, "Fotos"), 200);
  });
  await s.shot(
    "La foto",
    [[page.getByText(/prefieres que no/).first(), "Descárgala. Y si sale tu hijo o hija y prefieres que no, pídelo desde aquí."]],
    async () => {
      await inMain(page).locator("a:has(img), button:has(img)").first().click();
      await s.settle(1200);
    },
  );
  s.done();
  await ctx.close();
});

test("cap-player-tienda", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-tienda");
  await s.go(`${base}/tienda`);
  await s.shot("La tienda del club", [[page.getByRole("button", { name: "Pedir Chándal de paseo" }), "Las prendas del club, con su precio. Toca «Pedir» en la que quieras."]], () =>
    s.top(page.getByRole("button", { name: "Pedir Chándal de paseo" }), 420),
  );
  const form = page.getByRole("form", { name: "Pedir Chándal de paseo" });
  await s.shot(
    "Haz tu pedido",
    [
      [form.getByRole("combobox", { name: "Talla" }), "Elige talla y cantidad."],
      [form.getByRole("textbox", { name: /Nombre y dorsal/ }), "Si se puede personalizar, pon el nombre y el dorsal."],
      [form.getByRole("button", { name: "Hacer pedido" }), "El recibo te llega a Pagos. Mientras el club no lo encargue, puedes cancelarlo."],
    ],
    async () => {
      await page.getByRole("button", { name: "Pedir Chándal de paseo" }).click();
      await form.getByRole("combobox", { name: "Talla" }).selectOption({ label: "M" });
      await form.getByRole("textbox", { name: /Nombre y dorsal/ }).fill("ADRIÁN 9");
      await s.top(form.getByRole("combobox", { name: "Talla" }), 260);
    },
  );
  s.done();
  await ctx.close();
});

test("cap-player-reservas", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-reservas");
  await s.go(`${base}/reservas`);
  await s.shot(
    "Reserva un campo",
    [
      [page.getByRole("link", { name: "Día siguiente" }), "Elige el día."],
      [page.getByRole("link", { name: /^Libre: reservar/ }).first(), "Toca una hora libre."],
    ],
    async () => {
      await page.getByRole("link", { name: "Día siguiente" }).click();
      await s.settle(800);
    },
  );
  await s.shot("Confirma", [[page.getByRole("button", { name: "Reservar" }), "Pon una nota si quieres y reserva."]], async () => {
    await page.getByRole("link", { name: /Libre: reservar Campo 2 a las 1[0-2]/ }).first().click();
    await page.getByRole("textbox", { name: /Nota/ }).fill("Partidillo con amigos");
  });
  await s.shot("Tus reservas", [[H(page, "Tus reservas"), "Aquí las tienes, y las anulas si no vas a ir."]], async () => {
    await page.getByRole("button", { name: "Reservar" }).click();
    await s.settle(1200);
    await s.top(H(page, "Tus reservas"));
  });
  s.done();
  await ctx.close();
});

test("cap-player-proteccion", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-proteccion");
  await s.go(`${base}/proteccion`);
  await s.shot("Protección y ayuda", [[page.locator("main h1").first(), "Quién es el delegado de protección del club y los teléfonos de ayuda."]]);
  await s.shot("Pide ayuda", [[page.getByRole("textbox").first(), "Si algo te preocupa, cuéntalo aquí con tus palabras. Solo lo lee el delegado de protección del club."]], () =>
    s.top(page.getByRole("textbox").first(), 260),
  );
  s.done();
  await ctx.close();
});

test("cap-player-entrenamientos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-entrenamientos");
  await s.go(`${base}/entrenamientos`);
  await s.shot("Tus entrenamientos", [
    [page.getByRole("link", { name: "Semana siguiente" }), "Cambia de semana con las flechas."],
    [page.getByRole("button", { name: /^Avisar que no va/ }).first(), "Cada entrenamiento con su hora y su lugar. Si no puedes ir, avisa antes de que empiece."],
  ]);
  s.done();
  await ctx.close();
});
