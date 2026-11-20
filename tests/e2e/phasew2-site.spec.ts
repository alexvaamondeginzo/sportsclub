import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase W2 in club B (Pádel Sur), after every other phase:
 * the website pages stay hidden until the admin publishes; the admin
 * fills the site, writes a post, adds a sponsor and opens two places in
 * «Infantil A» (Lucía already takes one); a visitor without an account
 * sees the site, reads the post and asks for a trial; with the group
 * full, the next request goes to the waiting list; the admin sees both
 * and moves one forward. Fictitious data only.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const SITE = "/club/padel-sur";

test("before publishing, only the simple page exists", async ({ page }) => {
  await page.goto(SITE);
  await expect(page.getByRole("heading", { level: 1, name: "Pádel Sur" })).toBeVisible();
  for (const path of ["noticias", "escuela", "privacidad"]) {
    await page.goto(`${SITE}/${path}`);
    await expect(page.getByRole("heading", { name: "No encontramos esta página" }), path).toBeVisible();
  }
});

test("a coach cannot open the website panel", async ({ page }) => {
  await login(page, USERS.coachA.email, `${APP}/gestion/web`);
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});

test("the admin opens places in a group and shows it on the website", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/grupos`);
  await page.getByRole("link", { name: "Infantil A" }).click();
  await page.getByRole("textbox", { name: "Plazas del grupo" }).fill("2");
  await page.getByRole("checkbox", { name: "Mostrar en la web del club" }).check();
  await page.getByRole("button", { name: "Guardar plazas" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Plazas guardadas." })).toBeVisible();
});

test("the admin fills in and publishes the website", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/web`);
  await page.getByRole("textbox", { name: "Texto de la portada" }).fill("Pádel para todas las edades en el sur de la isla");
  await page.getByRole("textbox", { name: "Año de fundación" }).fill("2009");
  // «El club» is a closed block of the form: open it first.
  await page.locator("summary").filter({ hasText: "El club" }).click();
  await page.getByRole("textbox", { name: "Quiénes somos", exact: true }).fill("Un club pequeño y familiar.\n\nEntrenamos de lunes a viernes.");
  await page.getByRole("checkbox", { name: "Web publicada" }).check();
  await page.getByRole("button", { name: "Guardar la web" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Web guardada y publicada." })).toBeVisible();
});

test("the admin writes a post and adds a sponsor", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/web/noticias/new`);
  await page.getByRole("textbox", { name: "Título", exact: true }).fill("Arranca la escuela de invierno");
  await page.getByRole("textbox", { name: /^Entradilla/ }).fill("Nuevos horarios y plazas para la temporada.");
  await page.getByRole("textbox", { name: "Texto", exact: true }).fill("Volvemos a las pistas el lunes.\n\nHay plazas en el grupo Infantil A.");
  await page.getByRole("button", { name: "Guardar noticia" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Noticia publicada." })).toBeVisible();

  await page.goto(`${APP}/gestion/web/patrocinadores`);
  await page.getByRole("textbox", { name: "Nombre" }).fill("Ferretería del Puerto");
  await page.getByRole("combobox", { name: "Nivel" }).selectOption("main");
  await page.getByRole("button", { name: "Añadir patrocinador" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Patrocinador añadido." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ferretería del Puerto")).toBeVisible();
});

test("a visitor sees the website, reads the post and the school", async ({ page }) => {
  await page.goto(SITE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Pádel Sur");
  await expect(page.getByText("Pádel para todas las edades en el sur de la isla")).toBeVisible();
  await expect(page.getByText("Ferretería del Puerto")).toBeVisible();
  await page.getByRole("link", { name: /Arranca la escuela de invierno/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Arranca la escuela de invierno" })).toBeVisible();
  await expect(page.getByText("Hay plazas en el grupo Infantil A.")).toBeVisible();

  await page.goto(`${SITE}/escuela`);
  await expect(page.getByText("Queda 1 plaza")).toBeVisible();
  // Nothing about members, players or money on the public pages.
  await expect(page.getByText("Lucía")).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test("the English version translates the fixed texts and keeps the language", async ({ page }) => {
  // English is on by default: the fixed texts come translated.
  await page.goto(`${SITE}/escuela?lang=en`);
  await expect(page.getByRole("heading", { name: "Your first session, free" })).toBeVisible();
  await expect(page.locator(".site")).toHaveAttribute("lang", "en");
  await page.getByRole("link", { name: "News", exact: true }).click();
  await expect(page).toHaveURL(/\/noticias\?lang=en$/);
});

test("a visitor asks for a trial; the consent is required", async ({ page }) => {
  await page.goto(`${SITE}/escuela`);
  const form = page.locator("#prueba");
  await form.getByRole("textbox", { name: "Nombre del deportista" }).fill("Nico Prueba");
  // The optional details are folded away; this family fills them in.
  await form.getByText("Añadir más datos").click();
  await form.getByRole("textbox", { name: "Año de nacimiento" }).fill("2016");
  await form.getByRole("combobox", { name: "Grupo que te interesa" }).selectOption({ index: 1 });
  await form.getByRole("textbox", { name: /^Nombre de la madre/ }).fill("Nora Prueba");
  await form.getByRole("textbox", { name: "Correo de contacto" }).fill("nora.prueba@e2e.test");
  await form.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(form.getByRole("status")).toContainText("Solicitud enviada");
});

test("with the group full, the next request goes to the waiting list", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/grupos`);
  await page.getByRole("link", { name: "Infantil A" }).click();
  await page.getByRole("textbox", { name: "Plazas del grupo" }).fill("1");
  await page.getByRole("button", { name: "Guardar plazas" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Plazas guardadas." })).toBeVisible();
  await page.context().clearCookies();

  await page.goto(`${SITE}/escuela`);
  await expect(page.getByText("Completo · lista de espera")).toBeVisible();
  const form = page.locator("#prueba");
  await form.getByRole("textbox", { name: "Nombre del deportista" }).fill("Olga Espera");
  await form.getByRole("combobox", { name: "Grupo que te interesa" }).selectOption({ index: 1 });
  await form.getByRole("textbox", { name: "Correo de contacto" }).fill("olga.espera@e2e.test");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(form.getByRole("status")).toContainText("En lista de espera");
});

test("the admin sees both requests and moves one forward", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/web/solicitudes`);
  await expect(page.getByRole("link", { name: /Solicitudes/ })).toContainText("1");
  const nico = page.getByRole("listitem").filter({ hasText: "Nico Prueba" });
  await expect(nico).toContainText("Nueva");
  await expect(nico).toContainText("nora.prueba@e2e.test");
  await expect(page.getByRole("listitem").filter({ hasText: "Olga Espera" })).toContainText("Lista de espera");
  await nico.getByRole("combobox", { name: "Estado" }).selectOption("trial_scheduled");
  await nico.getByRole("textbox", { name: "Notas internas" }).fill("Prueba el lunes a las 17:00");
  await nico.getByRole("button", { name: "Guardar" }).click();
  await expect(nico.getByRole("status").filter({ hasText: "Solicitud actualizada." })).toBeVisible();
});
