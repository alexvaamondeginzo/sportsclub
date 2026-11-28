import { expect, test } from "@playwright/test";
import { USERS, login, logout } from "./fixtures";

/**
 * Fase 3 (familias): online registration in English approved by the
 * board, «Mi semana», the private calendar link and the digital card.
 */
test.describe.configure({ mode: "serial" });

const CLUB = "/club/padel-sur";

test("the board opens online registration; a family registers in English; the board approves", async ({ page, browser }) => {
  await login(page, USERS.adminB.email, `${CLUB}/gestion/inscripciones`);
  await page.getByRole("checkbox", { name: "Inscripción online abierta" }).check();
  await page.getByRole("textbox", { name: /Nota para las familias/ }).fill("Cuota de inscripción: 20 €.");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Inscripción online abierta." })).toBeVisible();
  await logout(page);

  // A family without an account, in English.
  const visitor = await browser.newPage();
  await visitor.goto("/inscripcion/padel-sur?lang=en");
  await expect(visitor.getByRole("heading", { level: 1, name: "Register at Pádel Sur" })).toBeVisible();
  await expect(visitor.getByText("Cuota de inscripción: 20 €.")).toBeVisible();
  await visitor.getByRole("textbox", { name: "First name" }).fill("Oliver");
  await visitor.getByRole("textbox", { name: "Surname(s)" }).fill("Smith");
  await visitor.getByLabel("Date of birth").fill("2015-04-10");
  await visitor.getByRole("textbox", { name: "Your full name" }).fill("Emma Smith");
  await visitor.getByRole("textbox", { name: "E-mail" }).fill("emma.smith@e2e.test");
  await visitor.getByRole("button", { name: "Send registration" }).click();
  await expect(visitor.getByRole("alert").filter({ hasText: "Please check the highlighted fields." })).toBeVisible();
  await expect(visitor.getByText("Accepting data processing is required to register.")).toBeVisible();
  await visitor.getByRole("checkbox", { name: /Data processing/ }).check();
  await visitor.getByRole("checkbox", { name: /Image rights/ }).check();
  await visitor.getByRole("button", { name: "Send registration" }).click();
  await expect(visitor.getByRole("status").filter({ hasText: "Done! We have received the registration of Oliver." })).toBeVisible();
  await visitor.close();

  await login(page, USERS.adminB.email, `${CLUB}/gestion/jugadores`);
  await page.getByRole("link", { name: /Inscripciones online \(1 nuevas\)/ }).click();
  const request = page.locator("li", { has: page.getByRole("heading", { name: "Oliver Smith" }) });
  await expect(request.getByText("En inglés")).toBeVisible();
  await expect(request.getByText("Tratamiento de datos, Imagen")).toBeVisible();
  await request.getByRole("button", { name: "Aprobar e invitar" }).click();
  await expect(page.getByText(/Inscripción aprobada/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Enlace de acceso de la familia" })).toBeVisible();
  await page.goto(`${CLUB}/gestion/jugadores`);
  await expect(page.getByRole("link", { name: "Smith, Oliver" })).toBeVisible();
  await logout(page);
});

test("the family sees its week and gets a private calendar link that works", async ({ page }) => {
  await login(page, USERS.familyB.email, `${CLUB}/mi-zona`);
  await page.getByRole("link", { name: "Mi semana" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Mi semana" })).toBeVisible();
  await expect(page.getByText(/Entrenamientos, partidos y pagos de Lucía/)).toBeVisible();

  await page.getByRole("button", { name: "Crear mi enlace de calendario" }).click();
  const link = page.getByRole("textbox", { name: "Enlace de tu calendario" });
  await expect(link).toBeVisible();
  const url = new URL(await link.inputValue());
  const ics = await page.request.get(url.pathname);
  expect(ics.status()).toBe(200);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  const body = await ics.text();
  expect(body).toContain("BEGIN:VCALENDAR");
  expect(body).not.toContain("Pérez"); // first names only

  // A new link replaces the old one.
  await page.getByRole("button", { name: "Crear un enlace nuevo" }).click();
  await expect(page.getByRole("textbox", { name: "Enlace de tu calendario" })).not.toHaveValue(url.toString());
  expect((await page.request.get(url.pathname)).status()).toBe(404);
  await logout(page);
});

test("the family creates the card; scanning shows only the minimum; renewing cancels the old code", async ({ page }) => {
  await login(page, USERS.familyB.email, `${CLUB}/carnet`);
  await page.getByRole("button", { name: "Crear el carnet" }).click();
  await expect(page.getByRole("img", { name: "Código QR del carnet" })).toBeVisible();
  const first = await page.getByRole("link", { name: "Ver lo que sale al escanearlo" }).getAttribute("href");
  expect(first).toBeTruthy();

  await page.goto(new URL(first!).pathname);
  await expect(page.getByRole("heading", { name: "Carnet válido" })).toBeVisible();
  await expect(page.getByText("Lucía Pérez")).toBeVisible();
  await expect(page.getByText(/20\d\d-\d\d-\d\d|años/)).toHaveCount(0); // no birth date

  await page.goto(`${CLUB}/carnet`);
  await page.getByRole("button", { name: /Renovar carnet/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Carnet listo." })).toBeVisible();
  await page.goto(new URL(first!).pathname);
  await expect(page.getByRole("heading", { name: "Carnet no válido" })).toBeVisible();
  await expect(page.getByText(/se ha renovado/)).toBeVisible();
});
