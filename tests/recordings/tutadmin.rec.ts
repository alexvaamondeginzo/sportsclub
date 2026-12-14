import { test, type Locator, type Page } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, readIds } from "./demo";

/**
 * Takes for the in-app tutorials of the club admin, one per section. Each
 * mark names a step; the video shows its caption while those frames play.
 * A step that fails is cut out of its take (Camera.step), so one wrong
 * selector never loses a whole tutorial.
 */
test.setTimeout(900_000);
const base = `/club/${DEMO.slug}`;
const ASSETS = "tests/recordings/assets";

/** Back to a page without filming the trip, then a short beat on it. */
async function back(cam: Camera, path: string) {
  await cam.go(path);
  await cam.hold(0.3);
}

/** One box of a page's header, by its name. */
const chip = (page: Page, name: string) => page.locator("header .page-actions").getByRole("link", { name, exact: true });
/** The main button of a page's header (beside the title). */
const main = (page: Page, name: string) => page.locator("header").getByRole("link", { name, exact: true }).first();

/** A page reached from `home` by one of its header boxes: tap, look, scroll a little. */
async function visit(cam: Camera, home: string, label: string, target: (page: Page) => Locator, page: Page, scroll = 420) {
  await cam.step(label, async () => {
    await back(cam, home);
    await cam.tap(target(page), { navigates: true });
    await cam.hold(1.1);
    if (scroll) {
      await cam.scroll(scroll, 1.1);
      await cam.hold(0.7);
    }
  });
}

/** A heading on the page, scrolled to near the top. */
async function toHeading(cam: Camera, page: Page, name: string | RegExp, seconds = 1.0, offset = 110) {
  await cam.scroll(page.getByRole("heading", { name }).first(), seconds, offset);
}

test("admin-inicio", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-inicio");
  const home = `${base}/mi-zona`;
  await cam.go(home);
  await cam.step("portada", async () => {
    await cam.hold(1.8);
  });
  await cam.step("hoy", async () => {
    await toHeading(cam, page, "Hoy", 1.2);
    await cam.hold(1.6);
  });
  await cam.step("entrenos", async () => {
    await cam.scroll(520, 1.4);
    await cam.hold(1.4);
  });
  await cam.step("tuclub", async () => {
    await toHeading(cam, page, "Tu club", 1.4);
    await cam.hold(1.0);
    await cam.scroll(560, 1.6);
    await cam.hold(1.0);
  });
  await cam.step("menu", async () => {
    await cam.tap(page.getByRole("button", { name: "Menú" }), { wait: 600 });
    await cam.hold(2.0);
    await page.keyboard.press("Escape");
  });
  await cam.step("invitar", async () => {
    await back(cam, home);
    await cam.tap(page.getByRole("main").getByRole("link", { name: /Invitar al equipo/i }), { navigates: true });
    await cam.hold(1.6);
  });
  cam.done();
  await ctx.close();
});

test("admin-jugadores", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-jugadores");
  const home = `${base}/gestion/jugadores`;
  await cam.go(home);
  await cam.step("lista", async () => {
    await cam.hold(1.4);
    await cam.scroll(700, 1.8);
    await cam.hold(1.0);
  });
  await cam.step("buscar", async () => {
    await cam.scroll(-700, 0.9);
    const q = page.getByRole("searchbox");
    await cam.tap(q, { wait: 200 });
    await cam.type(q, "Torres");
    await q.press("Enter");
    await cam.settle(900);
    await cam.hold(0.6);
    await cam.scroll(page.getByRole("heading", { name: /jugador/i }).last(), 1.0, 140);
    await cam.hold(1.0);
  });
  await cam.step("ficha", async () => {
    await cam.tap(page.getByRole("main").getByRole("link", { name: /Torres Medina/ }).first(), { navigates: true });
    await cam.hold(1.6);
    await toHeading(cam, page, "Datos", 1.0);
    await cam.hold(0.8);
  });
  await cam.step("salud", async () => {
    await toHeading(cam, page, /Emergencia/, 1.2);
    await cam.hold(1.2);
  });
  await cam.step("documentos", async () => {
    await toHeading(cam, page, "Documentos", 1.2);
    await cam.hold(1.2);
  });
  await cam.step("cuota", async () => {
    await toHeading(cam, page, /Tipo de cuota/, 1.2, 260);
    await cam.hold(1.2);
  });
  await cam.step("observaciones", async () => {
    await toHeading(cam, page, /Observaciones/, 1.0);
    await cam.hold(1.2);
  });
  await cam.step("asistencia", async () => {
    await toHeading(cam, page, /Asistencia/, 1.0);
    await cam.hold(0.6);
    await toHeading(cam, page, /^Pagos/, 1.0);
    await cam.hold(1.0);
  });
  await cam.step("familia", async () => {
    await toHeading(cam, page, /Invitar a la familia/, 1.2);
    await cam.hold(1.6);
  });
  await visit(cam, home, "nuevo", (p) => main(p, "Nuevo jugador"), page, 500);
  await visit(cam, home, "importar", (p) => chip(p, "Importar"), page, 300);
  await visit(cam, home, "inscripciones", (p) => chip(p, "Inscripciones online"), page, 400);
  cam.done();
  await ctx.close();
});

test("admin-partidos", async ({ browser }) => {
  const { liveGameId, playedGameId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-partidos");
  const home = `${base}/competicion`;
  await cam.go(home);
  await cam.step("resumen", async () => {
    await cam.hold(1.2);
    await cam.scroll(260, 1.0);
    await cam.hold(1.2);
  });
  await cam.step("lista", async () => {
    await cam.scroll(620, 1.6);
    await cam.hold(0.8);
    await cam.scroll(700, 1.6);
    await cam.hold(0.8);
  });
  await cam.step("directo", async () => {
    await back(cam, home);
    await cam.tap(page.locator(`a[href*="/partido/${liveGameId}"]`).first(), { navigates: true });
    await cam.hold(1.2);
    await cam.tap(page.getByRole("link", { name: /en directo/i }).first(), { navigates: true });
    await cam.hold(1.6);
    await cam.scroll(420, 1.2);
    await cam.hold(1.0);
  });
  await cam.step("convocatoria", async () => {
    await back(cam, home);
    await cam.scroll(page.locator(`a[href*="/partido/${playedGameId}"]`).first(), 1.0, 300);
    await cam.tap(page.locator(`a[href*="/partido/${playedGameId}"]`).first(), { navigates: true });
    await cam.hold(1.0);
    await toHeading(cam, page, "Convocatoria", 1.2);
    await cam.hold(1.2);
  });
  await cam.step("resultado", async () => {
    await toHeading(cam, page, /Resultado/, 1.2);
    await cam.hold(1.0);
    await cam.scroll(420, 1.2);
    await cam.hold(0.8);
  });
  await visit(cam, home, "nuevo", (p) => main(p, "Nuevo partido"), page, 500);
  await visit(cam, home, "estadisticas", (p) => chip(p, "Estadísticas"), page, 520);
  await visit(cam, home, "sanciones", (p) => chip(p, "Tarjetas y sanciones"), page, 360);
  await visit(cam, home, "conmociones", (p) => chip(p, "Conmociones"), page, 360);
  cam.done();
  await ctx.close();
});

test("admin-pagos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-pagos");
  const home = `${base}/pagos`;
  await cam.go(home);
  await cam.step("resumen", async () => {
    await cam.hold(1.4);
    await cam.scroll(360, 1.2);
    await cam.hold(1.0);
  });
  await cam.step("vencidos", async () => {
    await toHeading(cam, page, /Pagos vencidos/, 1.2);
    await cam.hold(1.2);
    await cam.scroll(400, 1.2);
    await cam.hold(0.6);
  });
  await cam.step("mes", async () => {
    await toHeading(cam, page, /Pagos de/, 1.2);
    await cam.hold(1.0);
    await cam.scroll(400, 1.2);
    await cam.hold(0.8);
  });
  await visit(cam, home, "recibo", (p) => main(p, "Nuevo recibo"), page, 400);
  await visit(cam, home, "recibos", (p) => chip(p, "Recibos"), page, 600);
  await visit(cam, home, "cuotas", (p) => chip(p, "Tipos de cuota"), page, 500);
  await visit(cam, home, "remesas", (p) => chip(p, "Remesas"), page, 300);
  await visit(cam, home, "gastos", (p) => chip(p, "Gastos"), page, 400);
  await visit(cam, home, "online", (p) => chip(p, "Cobro online"), page, 300);
  await visit(cam, home, "ajustes", (p) => chip(p, "Ajustes"), page, 500);
  cam.done();
  await ctx.close();
});

test("admin-avisos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-avisos");
  const home = `${base}/avisos`;
  await cam.go(home);
  await cam.step("inicio", async () => {
    await cam.hold(1.4);
  });
  await cam.step("nuevo", async () => {
    await cam.tap(main(page, "Nuevo aviso"), { navigates: true });
    await cam.hold(0.8);
    const title = page.getByRole("textbox", { name: "Título" });
    await cam.tap(title, { wait: 150 });
    await cam.type(title, "Cambio de horario el viernes", 0.06);
    const body = page.getByRole("textbox", { name: "Aviso" });
    await cam.tap(body, { wait: 150 });
    await cam.type(body, "El entrenamiento del viernes pasa a las 18:30 por el partido del primer equipo. ¡Nos vemos en el campo!", 0.03);
    await cam.hold(0.6);
  });
  await cam.step("para", async () => {
    await cam.scroll(page.getByText("Para quién"), 1.0, 140);
    await cam.tap(page.getByText("Elegir destinatarios", { exact: true }), { wait: 300 });
    await cam.hold(0.6);
    await cam.tap(page.getByRole("checkbox", { name: "Alevín A" }), { wait: 200 });
    await cam.tap(page.getByRole("checkbox", { name: "Benjamín B" }), { wait: 200 });
    await cam.hold(1.0);
  });
  await cam.step("encuesta", async () => {
    await cam.scroll(page.getByText("Añadir una encuesta al aviso"), 1.0, 240);
    await cam.tap(page.getByRole("checkbox", { name: /Añadir una encuesta/ }), { wait: 300 });
    const q = page.getByRole("textbox", { name: "Pregunta" });
    await cam.type(q, "¿Podéis venir a las 18:30?", 0.05);
    await cam.type(page.getByRole("textbox", { name: "Opción 1" }), "Sí", 0.08);
    await cam.type(page.getByRole("textbox", { name: "Opción 2" }), "No", 0.08);
    await cam.hold(1.0);
  });
  await cam.step("enviar", async () => {
    const send = page.getByRole("button", { name: "Enviar aviso" });
    await cam.scroll(send, 0.8, 500);
    await cam.tap(send, { navigates: true, wait: 1500 });
    await cam.hold(1.8);
    await cam.scroll(400, 1.2);
    await cam.hold(1.0);
  });
  await cam.step("lista", async () => {
    await back(cam, home);
    await cam.hold(1.6);
  });
  cam.done();
  await ctx.close();
});

test("admin-fotos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-fotos");
  const home = `${base}/fotos`;
  await cam.go(home);
  await cam.step("inicio", async () => {
    await cam.hold(1.2);
  });
  await cam.step("album", async () => {
    await cam.tap(page.getByText("Nuevo álbum", { exact: true }), { wait: 300 });
    await cam.hold(0.5);
    const title = page.getByRole("textbox", { name: "Título" });
    await cam.tap(title, { wait: 150 });
    await cam.type(title, "Partido contra el Atlético Faro", 0.05);
    await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Alevín A" });
    await cam.hold(0.8);
    await cam.tap(page.getByRole("button", { name: "Crear álbum" }), { navigates: true, wait: 1500 });
    await cam.hold(1.4);
  });
  await cam.step("subir", async () => {
    const upload = page.getByRole("button", { name: "Subir fotos" });
    await cam.scroll(upload, 0.8, 300);
    const chooser = page.waitForEvent("filechooser");
    await cam.tap(upload, { wait: 100 });
    await (await chooser).setFiles([1, 2, 3, 4].map((i) => `${ASSETS}/album-${i}.jpg`));
    await page.getByRole("status").filter({ hasText: /subid/ }).waitFor({ timeout: 60_000 });
    await cam.settle(1200);
    await cam.hold(1.2);
    await cam.scroll(500, 1.4);
    await cam.hold(1.6);
  });
  await cam.step("lista", async () => {
    await back(cam, home);
    await cam.hold(1.6);
  });
  cam.done();
  await ctx.close();
});

test("admin-tienda", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-tienda");
  const home = `${base}/tienda`;
  await cam.go(home);
  await cam.step("inicio", async () => {
    await cam.hold(1.4);
  });
  await cam.step("prenda", async () => {
    await cam.scroll(page.getByRole("heading", { name: "Nueva prenda" }), 1.0, 140);
    const name = page.getByRole("textbox", { name: "Prenda" });
    await cam.tap(name, { wait: 150 });
    await cam.type(name, "Camiseta oficial", 0.06);
    await cam.type(page.getByRole("textbox", { name: "Precio (€)" }), "25", 0.12);
    await cam.type(page.getByRole("textbox", { name: /Tallas/ }), "8, 10, 12, S, M, L", 0.05);
    await cam.type(page.getByRole("textbox", { name: /Descripción/ }), "Primera equipación, azul del club", 0.04);
    await cam.tap(page.getByRole("checkbox", { name: /personalizar/ }), { wait: 200 });
    await cam.hold(0.6);
  });
  await cam.step("vender", async () => {
    await cam.tap(page.getByRole("button", { name: "Poner a la venta" }), { wait: 1500 });
    await cam.hold(0.6);
    await toHeading(cam, page, "Prendas", 1.0);
    await cam.hold(1.6);
  });
  await cam.step("pedidos", async () => {
    await cam.scroll(900, 1.6);
    await cam.hold(1.4);
  });
  cam.done();
  await ctx.close();
});

test("admin-reservas", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-reservas");
  const home = `${base}/reservas`;
  await cam.go(home);
  await cam.step("cuadro", async () => {
    await cam.hold(1.4);
    await cam.scroll(400, 1.2);
    await cam.hold(1.0);
  });
  await cam.step("dia", async () => {
    await cam.scroll(-400, 0.8);
    await cam.tap(page.getByRole("link", { name: "Día siguiente" }), { navigates: true });
    await cam.hold(1.2);
  });
  await cam.step("reservar", async () => {
    const free = page.getByRole("link", { name: /Libre: reservar Campo 1 a las 18/ }).first();
    await cam.scroll(free, 1.0, 300);
    await cam.tap(free, { navigates: true });
    await cam.hold(0.8);
    await page.getByRole("combobox", { name: "Tipo" }).selectOption("club");
    await cam.hold(0.4);
    await cam.type(page.getByRole("textbox", { name: "Para qué es" }), "Amistoso Alevín A", 0.05);
    await cam.hold(0.6);
    await cam.tap(page.getByRole("button", { name: "Reservar" }), { navigates: true, wait: 1500 });
    await cam.hold(1.2);
    await cam.scroll(page.getByText("Amistoso Alevín A").first(), 1.4, 380);
    await cam.hold(1.6);
  });
  await visit(cam, home, "normas", (p) => chip(p, "Normas de reserva"), page, 400);
  cam.done();
  await ctx.close();
});

test("admin-torneos", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-torneos");
  const home = `${base}/torneos`;
  await cam.go(home);
  await cam.step("inicio", async () => {
    await cam.hold(1.4);
  });
  await cam.step("nuevo", async () => {
    await cam.tap(main(page, "Nuevo torneo"), { navigates: true });
    await cam.hold(0.8);
    const name = page.getByRole("textbox", { name: "Nombre" });
    await cam.tap(name, { wait: 150 });
    await cam.type(name, "Torneo de Navidad", 0.06);
    await cam.hold(0.4);
    await cam.scroll(450, 1.4);
    await cam.hold(1.0);
    await cam.scroll(450, 1.4);
    await cam.hold(1.0);
  });
  await visit(cam, home, "ranking", (p) => chip(p, "Ranking"), page, 300);
  cam.done();
  await ctx.close();
});

test("admin-equipo", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-equipo");
  const home = `${base}/gestion/miembros`;
  await cam.go(home);
  await cam.step("inicio", async () => {
    await cam.hold(1.4);
  });
  await cam.step("invitar", async () => {
    const email = page.getByRole("textbox", { name: "Correo electrónico" });
    await cam.scroll(email, 0.8, 220);
    await cam.tap(email, { wait: 150 });
    await cam.type(email, "lucia.ramos@ejemplo.com", 0.04);
    await cam.hold(0.4);
    await cam.tap(page.getByRole("button", { name: "Invitar" }), { wait: 1500 });
    await cam.hold(0.4);
    await cam.scroll(page.getByRole("textbox", { name: "Enlace de invitación" }), 0.8, 300);
    await cam.hold(1.8);
  });
  await cam.step("miembros", async () => {
    await cam.scroll(600, 1.6);
    await cam.hold(1.2);
    await cam.scroll(600, 1.6);
    await cam.hold(1.0);
  });
  await visit(cam, home, "actividad", (p) => chip(p, "Actividad"), page, 300);
  cam.done();
  await ctx.close();
});

test("admin-panel", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-panel");
  await cam.go(`${base}/gestion/panel`);
  await cam.step("inicio", async () => {
    await cam.hold(1.6);
  });
  await cam.step("cifras", async () => {
    await cam.scroll(500, 1.4);
    await cam.hold(1.4);
  });
  await cam.step("mas", async () => {
    await cam.scroll(600, 1.6);
    await cam.hold(1.4);
  });
  cam.done();
  await ctx.close();
});

test("admin-ajustes", async ({ browser }) => {
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-ajustes");
  const home = `${base}/gestion/ajustes`;
  await cam.go(home);
  await cam.step("marca", async () => {
    await cam.hold(1.4);
    await cam.scroll(500, 1.4);
    await cam.hold(1.0);
    await cam.scroll(500, 1.4);
    await cam.hold(0.8);
  });
  const tabs = page.getByRole("navigation", { name: "Apartados de los ajustes" });
  for (const [name, label] of [
    ["Escudo y portada", "imagen"],
    ["Deporte", "deporte"],
  ] as const) {
    await cam.step(label, async () => {
      await back(cam, home);
      await cam.tap(tabs.getByRole("link", { name, exact: true }), { navigates: true });
      await cam.hold(1.2);
      await cam.scroll(400, 1.2);
      await cam.hold(0.8);
    });
  }
  await visit(cam, home, "catalogos", (p) => chip(p, "Catálogos"), page, 600);
  await visit(cam, home, "inscripcion", (p) => chip(p, "Inscripción online"), page, 400);
  await visit(cam, home, "memoria", (p) => chip(p, "Memoria de temporada"), page, 500);
  await visit(cam, home, "proteccion", (p) => chip(p, "Protección de menores"), page, 400);
  cam.done();
  await ctx.close();
});

test("admin-entrenamientos", async ({ browser }) => {
  const { sessionId } = readIds();
  const { ctx, page } = await signIn(browser, DEMO.admin.email);
  const cam = new Camera(page, "tut-admin-entrenamientos");
  const home = `${base}/entrenamientos`;

  await cam.go(home);
  cam.mark("semana");
  await cam.hold(1.4);
  await cam.scroll(520, 1.6);
  await cam.hold(0.6);
  await cam.scroll(-520, 1.0);

  cam.mark("flechas");
  await cam.tap(page.getByRole("link", { name: "Semana siguiente" }), { navigates: true });
  await cam.hold(1.0);
  await cam.tap(page.getByRole("link", { name: "Semana anterior" }), { navigates: true });
  await cam.hold(0.5);

  cam.mark("filtro");
  await cam.tap(page.getByRole("navigation", { name: "Filtrar por grupo" }).getByRole("link", { name: "Alevín A" }), { navigates: true });
  await cam.hold(1.4);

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

  await back(cam, home);
  cam.mark("extra");
  await cam.tap(page.getByRole("link", { name: "Sesión extra" }), { navigates: true });
  await cam.hold(2.2);

  await back(cam, home);
  cam.mark("equipos");
  await cam.tap(chip(page, "Equipos"), { navigates: true });
  await cam.hold(1.6);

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
