import { test, type Page } from "@playwright/test";
import { signIn } from "./camera";
import { OTHER_CLUBS } from "./demo";
import { Shots } from "./shots";

/** Captures for the tutorials that change with the sport. */
test.setTimeout(600_000);
const club = (slug: string) => OTHER_CLUBS.find((c) => c.slug === slug)!;
const H = (p: Page, name: string | RegExp) => p.getByRole("heading", { name }).first();
const chip = (p: Page, name: string) => p.locator("header .page-actions").getByRole("link", { name, exact: true });
const main = (p: Page, name: string) => p.locator("header").getByRole("link", { name, exact: true }).first();
const nextSaturday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return d.toISOString().slice(0, 10);
};

for (const [slug, rival, buttons, periods, live, stats] of [
  ["cb-marea", "CB Puerto Alto", ["Triple", "Canasta de 2"], "Marcador por cuartos y prórroga.", "Registro de tiros libres, canastas de 2 y triples. El marcador se actualiza automáticamente.", "Estadísticas por jugador: minutos, tiros libres, canastas de 2, triples, asistencias y faltas."],
  ["cv-oleaje", "CV Costa Norte", ["Punto", "Punto"], "Puntos de cada set.", "Registro de cada punto, propio o del rival. El marcador se actualiza automáticamente.", "Estadísticas por jugador: minutos y puntos."],
  ["cr-titanes", "Atlético Faro RC", ["Ensayo", "Conversión"], "Marcador de cada parte.", "Registro de ensayos, conversiones, golpes de castigo y drops. El marcador se actualiza automáticamente.", "Estadísticas por jugador: ensayos, conversiones, golpes de castigo, drops y tarjetas."],
] as const) {
  test(`cap-sport-${slug}`, async ({ browser }) => {
    const base = `/club/${slug}`;
    const { ctx, page } = await signIn(browser, club(slug).admin.email);
    const s = new Shots(page, `cap-sport-${slug}`);
    await s.go(`${base}/competicion/nuevo`);
    await s.shot("Nuevo partido", [[page.getByRole("textbox", { name: "Rival" }), "Datos del partido: rival, si se juega en casa o fuera, fecha, hora, equipo y competición."]], async () => {
      await page.getByRole("textbox", { name: "Rival" }).fill(rival);
      await page.getByLabel("Día").fill(nextSaturday());
      await page.getByRole("combobox", { name: /Equipo|Grupo/ }).selectOption({ index: 1 });
      await page.getByRole("textbox", { name: /Competición/ }).fill("Liga");
    });
    await s.shot("Convocatoria", [[H(page, "Convocatoria"), "Convocatoria: se marcan los convocados y los titulares y se pulsa «Guardar»."]], async () => {
      await page.getByRole("button", { name: "Crear partido" }).click();
      await page.waitForURL(/\/partido\/[0-9a-f-]{36}/);
      await s.settle(600);
      const rows = page.locator("form li");
      for (let i = 0; i < 5; i++) await rows.nth(i).getByRole("checkbox", { name: "Convocado" }).check();
      await page.getByRole("button", { name: "Guardar convocatoria" }).click();
      await s.settle(1200);
      await s.top(H(page, "Convocatoria"));
    });
    await s.shot("Resultado", [[page.getByText(/Marcador por/).first(), periods]], async () => {
      await page.getByRole("combobox", { name: "Estado" }).selectOption("played");
      await s.top(page.getByText(/Marcador por/).first(), 160);
    });
    await s.shot("Estadísticas de cada jugador", [[page.getByText(/Estadísticas de cada jugador/).first(), stats]], () => s.top(page.getByText(/Estadísticas de cada jugador/).first(), 160));
    await s.shot("Partido en directo", [[page.getByRole("button", { name: buttons[0], exact: true }).first(), live]], async () => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole("link", { name: /en directo/i }).first().click();
      await page.getByRole("button", { name: "Empezar el directo" }).click();
      await s.settle(1200);
      for (const b of buttons) {
        await page.getByRole("button", { name: b, exact: true }).first().click();
        await s.settle(900);
      }
      await s.top(page.getByRole("button", { name: buttons[0], exact: true }).first(), 420);
    });
    if (slug === "cr-titanes") {
      await s.shot("Conmociones", [[page.locator("main h1").first(), "Registro de golpes en la cabeza y seguimiento del protocolo de vuelta al juego hasta el alta médica."]], async () => {
        await page.goto(`${base}/competicion`);
        await s.open(chip(page, "Conmociones"));
      });
    }
    s.done();
    await ctx.close();
  });
}

for (const [slug, meet, word] of [
  ["cn-corales", "Trofeo de Navidad", "nadador"],
  ["cg-aurora", "Copa de Navidad", "gimnasta"],
] as const) {
  test(`cap-sport-${slug}`, async ({ browser }) => {
    const base = `/club/${slug}`;
    const { ctx, page } = await signIn(browser, club(slug).admin.email);
    const s = new Shots(page, `cap-sport-${slug}`);
    await s.go(`${base}/competicion/nuevo`);
    await s.shot(
      "Nueva competición",
      [[page.getByRole("textbox", { name: "Nombre" }), slug === "cn-corales" ? "Datos de la competición: nombre, fecha, piscina de 25 o 50 metros y lugar." : "Datos de la competición: nombre, fecha y lugar."]],
      async () => {
        await page.getByRole("textbox", { name: "Nombre" }).fill(meet);
        await page.getByLabel("Día").fill(nextSaturday());
        await page.getByRole("textbox", { name: /Lugar/ }).fill("Las Palmas de Gran Canaria");
      },
    );
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Añadir marca" }) }).first();
    await s.shot(
      slug === "cn-corales" ? "Apunta las marcas" : "Apunta las notas",
      [
        [form.getByRole("combobox", { name: "Deportista" }), `Selección del ${word} y de la prueba en la que compite.`],
        [form.getByRole("textbox").first(), slug === "cn-corales" ? "Resultado de cada nadador: tiempo y puesto. Se puede registrar como marca." : "Resultado de cada gimnasta: nota y puesto. Se puede registrar como marca."],
      ],
      async () => {
        await page.getByRole("button", { name: "Crear competición" }).click();
        await page.waitForURL(/\/prueba\/[0-9a-f-]{36}|\/competicion\/[a-z]+\/[0-9a-f-]{36}/);
        await s.settle(600);
        await form.getByRole("combobox", { name: "Deportista" }).selectOption({ index: 1 });
        await form.getByRole("combobox", { name: "Prueba" }).selectOption({ index: 1 });
        await form.getByRole("textbox").first().fill(slug === "cn-corales" ? "1:05.32" : "13,150");
        await form.getByRole("spinbutton", { name: "Puesto" }).fill("2");
        await s.top(form.getByRole("combobox", { name: "Deportista" }), 220);
      },
    );
    await s.shot("Marcas personales", [[page.locator("main h1").first(), `Mejor marca de cada ${word} en cada prueba, actualizada con cada resultado registrado.`]], async () => {
      await form.getByRole("button", { name: "Añadir marca" }).click();
      await s.settle(1200);
      await page.goto(`${base}/competicion`);
      await s.open(chip(page, "Marcas personales"));
    });
    await s.shot("Mínimas", [[page.locator("main h1").first(), "Marcas mínimas de cada campeonato. Los deportistas que las alcanzan aparecen con la etiqueta «Mínima»."]], async () => {
      await page.goto(`${base}/competicion`);
      await s.open(chip(page, "Mínimas"));
    });
    s.done();
    await ctx.close();
  });
}

test("cap-sport-padel-brisa", async ({ browser }) => {
  const base = `/club/padel-brisa`;
  const { ctx, page } = await signIn(browser, club("padel-brisa").admin.email);
  const s = new Shots(page, "cap-sport-padel-brisa");
  await s.go(`${base}/torneos`);
  await s.shot("Torneos", [[main(page, "Nuevo torneo"), "Crea un torneo con formato de cuadro, liga o americano."]]);
  await s.shot(
    "Nuevo torneo",
    [
      [page.getByRole("textbox", { name: "Nombre" }), "Nombre y formato del torneo."],
      [page.getByRole("combobox", { name: "Se juega" }), "Modalidad individual o por parejas, con fechas, plazas y precio de inscripción."],
    ],
    async () => {
      await page.goto(`${base}/torneos/new`);
      await page.getByRole("textbox", { name: "Nombre" }).fill("Open de Navidad");
      await s.top(page.getByRole("textbox", { name: "Nombre" }), 220);
    },
  );
  await s.shot("Torneo creado", [[H(page, /Gestión/), "El torneo se crea como borrador. Después se inscriben las parejas, se abren las inscripciones y se realiza el sorteo."]], async () => {
    const d = nextSaturday();
    await page.getByLabel("Empieza").fill(d);
    await page.getByLabel("Termina").fill(d);
    await page.getByRole("button", { name: "Crear torneo" }).click();
    await page.waitForURL(/torneos\/[0-9a-f-]{36}/);
    await s.settle(800);
    await s.top(H(page, /Gestión/), 200);
  });
  await s.shot("Ranking", [[page.locator("main h1").first(), "Rankings individual, de dobles por jugador y por parejas, con los partidos disputados."]], async () => {
    await page.goto(`${base}/torneos`);
    await s.open(chip(page, "Ranking"));
  });
  s.done();
  await ctx.close();
});
