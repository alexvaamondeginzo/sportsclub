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
  await s.shot("Inicio", [[page.getByRole("button", { name: "Menú" }), "Menú principal: apartados del club y acceso a tu cuenta."]]);
  await s.shot(
    "Resumen del día",
    [
      [page.getByRole("button", { name: /^Avisar que no va/ }), "Próximo entrenamiento, con la opción de avisar si no vas a asistir."],
      [inMain(page).getByText("Al día", { exact: true }), "Pagos pendientes con el club, si los hay."],
      [inMain(page).getByText("Sin leer", { exact: true }), "Avisos pendientes de leer."],
    ],
    () => s.top(H(page, "Hoy")),
  );
  await s.shot(
    "Próximos entrenamientos",
    [[page.getByRole("button", { name: /^Avisar que no va/ }).first(), "Por defecto figuras como asistente. Si no puedes ir, avisa antes de que empiece el entrenamiento."]],
    () => s.top(H(page, /Próximos entrenamientos/)),
  );
  s.done();
  await ctx.close();
});

test("cap-player-misemana", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-misemana");
  await s.go(`${base}/mi-semana`);
  await s.shot("Calendario semanal", [
    [page.getByRole("link", { name: "Semana siguiente" }), "Las flechas cambian la semana que se muestra."],
    [chip(page, "Carnet"), "Carnet del jugador. Se presenta en competiciones y, al escanear su código, muestra si es válido."],
  ]);
  await s.shot(
    "Avisar de una ausencia",
    [[page.getByRole("button", { name: /^Avisar que no va/ }).first(), "«Avisar que no va» comunica la ausencia al entrenador, que la ve al pasar lista. El aviso se puede deshacer."]],
    () => s.top(page.getByRole("button", { name: /^Avisar que no va/ }).first(), 360),
  );
  await s.shot(
    "Calendario del móvil",
    [[page.getByRole("button", { name: /enlace de calendario/i }).first(), "Enlace de calendario: añade los entrenamientos y partidos al calendario del móvil."]],
    () => s.top(H(page, /En tu móvil/)),
  );
  s.done();
  await ctx.close();
});

test("cap-player-seguimiento", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-seguimiento");
  await s.go(`${base}/seguimiento`);
  await s.shot("Tus evaluaciones", [[inMain(page).locator("table").first(), "Nota de cada criterio, del 1 al 5, por trimestre."]], () => s.top(H(page, "Evaluaciones")));
  await s.shot("Comentario del entrenador", [[inMain(page).getByText(/Muy buen trimestre/).first(), "Comentario del entrenador en la evaluación."]], () => s.top(inMain(page).getByText(/Muy buen trimestre/).first(), 300));
  await s.shot("Tus lesiones", [[H(page, "Lesiones"), "Lesiones registradas por el club y fecha de alta."]], () => s.top(H(page, "Lesiones")));
  s.done();
  await ctx.close();
});

test("cap-player-partidos", async ({ browser }) => {
  const { nextGameId, playedGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-partidos");
  await s.go(`${base}/competicion`);
  await s.shot("Partidos", [[inMain(page).locator('a[href*="/partido/"]').first(), "Próximos partidos y resultados. Al pulsar uno se abre su ficha."]], () => s.top(inMain(page).locator('a[href*="/partido/"]').first(), 200));
  await s.go(`${base}/competicion/partido/${nextGameId}`);
  await s.shot("Tu convocatoria", [[H(page, "Convocatoria"), "Convocatoria: si estás convocado y si eres titular, con la fecha, la hora y el lugar del partido."]], () => s.top(H(page, "Convocatoria"), 300));
  await s.go(`${base}/competicion/partido/${playedGameId}`);
  await s.shot("Partidos jugados", [[page.locator("main h1").first(), "Resultado y convocatoria de cada partido."]]);
  s.done();
  await ctx.close();
});

test("cap-player-pagos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-pagos");
  await s.go(`${base}/pagos`);
  await s.shot("Mis pagos", [
    [H(page, "Resumen"), "Importe pendiente con el club. Si no hay recibos pendientes, se indica que estás al día."],
    [H(page, /Pagado/), "Recibos pagados, con su justificante."],
  ]);
  s.done();
  await ctx.close();
});

test("cap-player-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.player.email);
  const s = new Shots(page, "cap-player-avisos");
  await s.go(`${base}/avisos`);
  await s.shot("Avisos", [[inMain(page).getByRole("link", { name: /Quién viene a la cena/ }).first(), "Avisos del club y del entrenador. Al pulsar uno se abre completo."]]);
  await s.shot(
    "Responder a la encuesta",
    [
      [page.getByText("Sí, voy", { exact: true }).first(), "Opciones de respuesta de la encuesta."],
      [page.getByRole("button", { name: "Votar" }), "«Votar» envía la respuesta. El club ve los resultados al instante."],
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
  await s.shot("Álbumes", [[inMain(page).getByRole("link", { name: /Atlético Faro/ }).first(), "Álbumes del club y de tu equipo. Al pulsar uno se abren sus fotos."]]);
  await s.shot("Álbum", [[inMain(page).locator("a:has(img), button:has(img)").first(), "Al pulsar una foto se abre a tamaño completo."]], async () => {
    await inMain(page).getByRole("link", { name: /Atlético Faro/ }).first().click();
    await s.settle(1000);
    await s.top(H(page, "Fotos"), 200);
  });
  await s.shot(
    "Foto",
    [[page.getByText(/prefieres que no/).first(), "Opciones de la foto: descargarla o solicitar su retirada si aparece tu hijo o hija."]],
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
  await s.shot("Tienda del club", [[page.getByRole("button", { name: "Pedir Chándal de paseo" }), "Catálogo de prendas del club con su precio. «Pedir» abre el formulario de pedido."]], () =>
    s.top(page.getByRole("button", { name: "Pedir Chándal de paseo" }), 420),
  );
  const form = page.getByRole("form", { name: "Pedir Chándal de paseo" });
  await s.shot(
    "Hacer un pedido",
    [
      [form.getByRole("combobox", { name: "Talla" }), "Talla y cantidad de la prenda."],
      [form.getByRole("textbox", { name: /Nombre y dorsal/ }), "Personalización con nombre y dorsal, en las prendas que la admiten."],
      [form.getByRole("button", { name: "Hacer pedido" }), "El importe se añade como recibo en Pagos. El pedido se puede cancelar hasta que el club lo encarga."],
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
    "Reservar un campo",
    [
      [page.getByRole("link", { name: "Día siguiente" }), "Selección del día de la reserva."],
      [page.getByRole("link", { name: /^Libre: reservar/ }).first(), "Horas libres del campo. Al pulsar una se selecciona."],
    ],
    async () => {
      await page.getByRole("link", { name: "Día siguiente" }).click();
      await s.settle(800);
    },
  );
  await s.shot("Confirmar la reserva", [[page.getByRole("button", { name: "Reservar" }), "Nota opcional y confirmación de la reserva."]], async () => {
    await page.getByRole("link", { name: /Libre: reservar Campo 2 a las 1[0-2]/ }).first().click();
    await page.getByRole("textbox", { name: /Nota/ }).fill("Partidillo con amigos");
  });
  await s.shot("Tus reservas", [[H(page, "Tus reservas"), "Tus reservas, con la opción de anularlas."]], async () => {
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
  await s.shot("Protección y ayuda", [[page.locator("main h1").first(), "Delegado de protección del club y teléfonos de ayuda."]]);
  await s.shot("Comunicar una preocupación", [[page.getByRole("textbox").first(), "Formulario confidencial para comunicar una preocupación. Solo lo lee el delegado de protección del club."]], () =>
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
    [page.getByRole("link", { name: "Semana siguiente" }), "Las flechas cambian la semana que se muestra."],
    [page.getByRole("button", { name: /^Avisar que no va/ }).first(), "Entrenamientos de la semana con hora y lugar. Si no puedes asistir, avisa antes de que empiece."],
  ]);
  s.done();
  await ctx.close();
});
