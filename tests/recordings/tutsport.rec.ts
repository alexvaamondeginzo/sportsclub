import { test, type Page } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { OTHER_CLUBS } from "./demo";

/**
 * Takes for the tutorials that change with the sport: Partidos in
 * basketball, volleyball and rugby, Competiciones in swimming and
 * gymnastics, and Torneos in padel. Each one in its own demo club.
 */
test.setTimeout(900_000);
const club = (slug: string) => OTHER_CLUBS.find((c) => c.slug === slug)!;
const chip = (page: Page, name: string) => page.locator("header .page-actions").getByRole("link", { name, exact: true });
const main = (page: Page, name: string) => page.locator("header").getByRole("link", { name, exact: true }).first();
const nextSaturday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  return d.toISOString().slice(0, 10);
};

async function back(cam: Camera, path: string) {
  await cam.go(path);
  await cam.hold(0.3);
}

for (const [slug, rival] of [
  ["cb-marea", "CB Puerto Alto"],
  ["cv-oleaje", "CV Costa Norte"],
  ["cr-titanes", "Atlético Faro RC"],
] as const) {
  test(`deporte-${slug}`, async ({ browser }) => {
    const c = club(slug);
    const base = `/club/${slug}`;
    const home = `${base}/competicion`;
    const { ctx, page } = await signIn(browser, c.admin.email);
    const cam = new Camera(page, `tut-sport-${slug}`);
    await cam.go(home);
    await cam.step("inicio", async () => {
      await cam.hold(1.4);
    });
    await cam.step("nuevo", async () => {
      await cam.tap(main(page, "Nuevo partido"), { navigates: true });
      await cam.hold(0.6);
      const r = page.getByRole("textbox", { name: "Rival" });
      await cam.tap(r, { wait: 150 });
      await cam.type(r, rival, 0.06);
      await page.getByLabel("Día").fill(nextSaturday());
      await cam.hold(0.4);
      await cam.scroll(300, 0.8);
      await page.getByRole("combobox", { name: /Equipo|Grupo/ }).selectOption({ index: 1 });
      await cam.type(page.getByRole("textbox", { name: /Competición/ }), "Liga", 0.08);
      await cam.hold(0.5);
      await cam.tap(page.getByRole("button", { name: "Crear partido" }), { navigates: true, wait: 1500 });
      await cam.hold(1.4);
    });
    await cam.step("convocar", async () => {
      await cam.scroll(page.getByRole("heading", { name: "Convocatoria" }), 1.0, 110);
      const rows = page.locator("form li");
      for (let i = 0; i < 5; i++) await cam.tap(rows.nth(i).getByRole("checkbox", { name: "Convocado" }), { wait: 100 });
      const save = page.getByRole("button", { name: "Guardar convocatoria" });
      await cam.scroll(save, 0.8, 500);
      await cam.tap(save, { wait: 1500 });
      await cam.hold(0.8);
    });
    await cam.step("resultado", async () => {
      await cam.scroll(page.getByRole("heading", { name: /Resultado/ }), 1.0, 110);
      await cam.hold(0.6);
      await page.getByRole("combobox", { name: "Estado" }).selectOption("played");
      await cam.hold(1.0);
      await cam.scroll(450, 1.4);
      await cam.hold(1.4);
      await cam.scroll(450, 1.4);
      await cam.hold(1.0);
    });
    await cam.step("directo", async () => {
      await cam.scroll(-3000, 0.1);
      await cam.tap(page.getByRole("link", { name: /en directo/i }).first(), { navigates: true });
      await cam.hold(1.0);
      await cam.tap(page.getByRole("button", { name: "Empezar el directo" }), { wait: 1500 });
      await cam.hold(0.8);
      const buttons = { "cb-marea": ["Triple", "Canasta de 2"], "cv-oleaje": ["Punto", "Punto"], "cr-titanes": ["Ensayo", "Conversión"] }[slug];
      for (const b of buttons) {
        const btn = page.getByRole("button", { name: b, exact: true }).first();
        await cam.scroll(btn, 0.6, 360);
        await cam.tap(btn, { wait: 900 });
        await cam.hold(0.6);
      }
      await cam.scroll(-2000, 0.8);
      await cam.hold(1.4);
    });
    await cam.step("estadisticas", async () => {
      await back(cam, home);
      await cam.tap(chip(page, "Estadísticas"), { navigates: true });
      await cam.hold(1.2);
      await cam.scroll(400, 1.2);
      await cam.hold(0.8);
    });
    if (slug === "cr-titanes") {
      await cam.step("conmociones", async () => {
        await back(cam, home);
        await cam.tap(chip(page, "Conmociones"), { navigates: true });
        await cam.hold(1.2);
        await cam.scroll(450, 1.4);
        await cam.hold(1.2);
      });
    }
    cam.done();
    await ctx.close();
  });
}

for (const [slug, meet, mark] of [
  ["cn-corales", "Trofeo de Navidad", "1:05.32"],
  ["cg-aurora", "Copa de Navidad", ""],
] as const) {
  test(`deporte-${slug}`, async ({ browser }) => {
    const c = club(slug);
    const base = `/club/${slug}`;
    const home = `${base}/competicion`;
    const { ctx, page } = await signIn(browser, c.admin.email);
    const cam = new Camera(page, `tut-sport-${slug}`);
    await cam.go(home);
    await cam.step("inicio", async () => {
      await cam.hold(1.4);
    });
    await cam.step("nueva", async () => {
      await cam.tap(main(page, "Nueva competición"), { navigates: true });
      await cam.hold(0.6);
      const n = page.getByRole("textbox", { name: "Nombre" });
      await cam.tap(n, { wait: 150 });
      await cam.type(n, meet, 0.06);
      await page.getByLabel("Día").fill(nextSaturday());
      await cam.type(page.getByRole("textbox", { name: /Lugar/ }), "Las Palmas de Gran Canaria", 0.04);
      await cam.hold(0.5);
      const create = page.getByRole("button", { name: "Crear competición" });
      await cam.scroll(create, 0.8, 500);
      await cam.tap(create, { navigates: true, wait: 1500 });
      await cam.hold(1.4);
    });
    await cam.step("marca", async () => {
      const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Añadir marca" }) }).first();
      const who = form.getByRole("combobox", { name: "Deportista" });
      await cam.scroll(who, 1.0, 300);
      await who.selectOption({ index: 1 });
      await cam.hold(0.4);
      await form.getByRole("combobox", { name: "Prueba" }).selectOption({ index: 1 });
      await cam.hold(0.4);
      if (mark) {
        await cam.type(form.getByRole("textbox", { name: "Tiempo" }), mark, 0.1);
      } else if (await form.getByRole("textbox", { name: "Nota D" }).count()) {
        await cam.type(form.getByRole("textbox", { name: "Nota D" }), "4,800", 0.1);
        await cam.type(form.getByRole("textbox", { name: "Nota E" }), "8,350", 0.1);
      } else {
        await cam.type(form.getByRole("textbox", { name: "Nota", exact: true }), "13,150", 0.1);
      }
      await cam.type(form.getByRole("spinbutton", { name: "Puesto" }), "2", 0.1);
      await cam.hold(0.4);
      await cam.tap(form.getByRole("button", { name: "Añadir marca" }), { wait: 1500 });
      await cam.hold(1.0);
      await cam.scroll(-400, 1.0);
      await cam.hold(1.4);
    });
    for (const [name, label] of [
      ["Marcas personales", "marcas"],
      ["Mínimas", "minimas"],
    ] as const) {
      await cam.step(label, async () => {
        await back(cam, home);
        await cam.tap(chip(page, name), { navigates: true });
        await cam.hold(1.2);
        await cam.scroll(400, 1.2);
        await cam.hold(0.8);
      });
    }
    cam.done();
    await ctx.close();
  });
}

test("deporte-padel-brisa", async ({ browser }) => {
  const c = club("padel-brisa");
  const home = `/club/padel-brisa/torneos`;
  const { ctx, page } = await signIn(browser, c.admin.email);
  const cam = new Camera(page, "tut-sport-padel-brisa");
  await cam.go(home);
  await cam.step("inicio", async () => {
    await cam.hold(1.4);
  });
  await cam.step("nuevo", async () => {
    await cam.tap(main(page, "Nuevo torneo"), { navigates: true });
    await cam.hold(0.6);
    const n = page.getByRole("textbox", { name: "Nombre" });
    await cam.tap(n, { wait: 150 });
    await cam.type(n, "Open de Navidad", 0.06);
    await cam.hold(0.4);
    await page.getByRole("combobox", { name: "Se juega" }).selectOption({ index: 1 }).catch(() => {});
    await cam.scroll(420, 1.2);
    const d = nextSaturday();
    await page.getByLabel("Empieza").fill(d);
    await page.getByLabel("Termina").fill(d);
    await cam.hold(0.8);
    await cam.scroll(420, 1.2);
    await cam.hold(0.6);
    const create = page.getByRole("button", { name: "Crear torneo" });
    await cam.scroll(create, 0.8, 500);
    await cam.tap(create, { navigates: true, wait: 1500 });
    await cam.hold(1.6);
  });
  await cam.step("torneo", async () => {
    await cam.scroll(450, 1.4);
    await cam.hold(1.2);
    await cam.scroll(450, 1.4);
    await cam.hold(1.2);
  });
  await cam.step("ranking", async () => {
    await back(cam, home);
    await cam.tap(chip(page, "Ranking"), { navigates: true });
    await cam.hold(1.6);
  });
  cam.done();
  await ctx.close();
});
