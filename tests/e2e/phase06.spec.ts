import { expect, test } from "@playwright/test";
import { USERS, login, logout } from "./fixtures";

/**
 * Phase 6 story in club B (Pádel Sur): catalogues, a player by hand and
 * two by import, a group with a coach, the family invited from the
 * record, consents in the app and on paper, and who sees what.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;
let playerUrl = "";

const strip = (url: string) => url.replace(/^https?:\/\/[^/]+/, "");

test("the admin creates a category and a level", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes/catalog`);
  const cats = page.getByRole("region", { name: "Categorías" });
  await cats.getByRole("textbox", { name: "Nombre" }).last().fill("Sub-13");
  await cats.getByRole("spinbutton", { name: "Edad mínima" }).last().fill("11");
  await cats.getByRole("spinbutton", { name: "Edad máxima" }).last().fill("12");
  await page.getByRole("button", { name: "Añadir categoría" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Categoría «Sub-13» creada." })).toBeVisible();
  await page.getByRole("region", { name: "Niveles" }).getByRole("textbox", { name: "Nombre" }).last().fill("Iniciación");
  await page.getByRole("button", { name: "Añadir nivel" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Nivel «Iniciación» creado." })).toBeVisible();
});

test("a player by hand, with the category suggested by age", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/jugadores/new`);
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Lucía");
  await page.getByRole("textbox", { name: "Apellidos" }).fill("Pérez");
  await page.getByLabel("Fecha de nacimiento").fill(`${new Date().getFullYear() - 12}-01-15`);
  await page.getByRole("button", { name: "Usar esta" }).click();
  await expect(page.getByRole("combobox", { name: "Categoría" })).toHaveValue(/.+/);
  await page.getByRole("button", { name: "Dar de alta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ficha creada." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Lucía Pérez" })).toBeVisible();
  playerUrl = strip(page.url()).replace(/\?.*$/, "");
});

test("two more players from a CSV; the row with errors is shown, not saved", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/jugadores/import`);
  const csv = ["Nombre;Apellidos;Fecha de nacimiento;Categoría", "Mateo;Rey;20/07/2014;Sub-13", "Ana;Gil;;", "Error;Fecha;31/02/2014;"].join("\r\n");
  await page.getByLabel("Elige el archivo").setInputFiles({ name: "jugadores.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("2 listos para importar, 1 con errores", { exact: false })).toBeVisible();
  await expect(page.getByText("Fecha de nacimiento no válida", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Importar 2 jugadores" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 jugadores importados." })).toBeVisible();

  await page.goto(`${APP}/gestion/jugadores`);
  await expect(page.getByText("3 jugadores")).toBeVisible();
  await page.getByRole("textbox", { name: "Buscar" }).fill("rey");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page.getByRole("link", { name: "Rey, Mateo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pérez, Lucía" })).toHaveCount(0);
});

test("a group with a coach: the coach sees only the group's players", async ({ page }) => {
  // The coach is invited back to club B (they were removed in phase 5).
  await login(page, USERS.adminB.email, `${APP}/gestion/miembros`);
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(USERS.coachA.email);
  await page.getByRole("combobox", { name: "Rol" }).selectOption("coach");
  await page.getByRole("button", { name: "Invitar" }).click();
  const link = strip(await page.getByRole("textbox", { name: "Enlace de invitación" }).inputValue());
  await logout(page);
  await login(page, USERS.coachA.email, link);
  await page.getByRole("button", { name: "Unirme a Pádel Sur" }).click();
  await expect(page).toHaveURL(new RegExp(`${CLUB}$`));
  await logout(page);

  await login(page, USERS.adminB.email, `${APP}/gestion/grupos`);
  await page.getByRole("textbox", { name: "Nombre del grupo" }).fill("Infantil A");
  await page.getByRole("button", { name: "Crear grupo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Infantil A" })).toBeVisible();
  await page.getByRole("combobox", { name: "Persona del equipo técnico" }).selectOption({ label: `${USERS.coachA.name} · Entrenador` });
  await page.getByRole("checkbox", { name: "Responsable del grupo" }).check();
  await page.getByRole("button", { name: "Añadir", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Equipo técnico del grupo actualizado." })).toBeVisible();
  await page.getByRole("checkbox", { name: /Pérez, Lucía/ }).check();
  await page.getByRole("button", { name: "Añadir al grupo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Jugador añadido al grupo." })).toBeVisible();
  await logout(page);

  await login(page, USERS.coachA.email, `${APP}/gestion/jugadores`);
  await expect(page.getByText("1 jugador", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pérez, Lucía" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Rey, Mateo" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Nuevo jugador" })).toHaveCount(0);
});

test("the family is invited from the record and signs a consent in the app", async ({ page }) => {
  await login(page, USERS.adminB.email, playerUrl);
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(USERS.familyB.email);
  await page.getByRole("combobox", { name: "Parentesco" }).selectOption("mother");
  await page.getByRole("button", { name: "Crear invitación" }).click();
  const link = strip(await page.getByRole("textbox", { name: "Enlace de invitación" }).inputValue());
  await logout(page);

  await login(page, USERS.familyB.email, link);
  await page.getByRole("button", { name: "Unirme a Pádel Sur" }).click();
  await expect(page.getByRole("heading", { name: "Tus jugadores" })).toBeVisible();
  await page.getByRole("link", { name: /Lucía Pérez/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lucía Pérez" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Registrar firmado en papel" })).toHaveCount(0);
  await page.getByRole("listitem").filter({ hasText: "Derechos de imagen" }).getByRole("button", { name: "Acepto" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Consentimiento aceptado." })).toBeVisible();

  // A family sees their child, not the club's list.
  await page.goto(`${APP}/gestion/jugadores`);
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});

test("the admin records a paper consent and sees the family on the record", async ({ page }) => {
  await login(page, USERS.adminB.email, playerUrl);
  await expect(page.getByText("Madre · familia.sur@e2e.test", { exact: false })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Derechos de imagen" }).getByText("Aceptado en la app")).toBeVisible();
  await page.getByRole("listitem").filter({ hasText: "Tratamiento de datos" }).getByRole("button", { name: "Registrar firmado en papel" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Consentimiento en papel registrado." })).toBeVisible();

  const res = await page.request.get(`${APP}/gestion/jugadores/export`);
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain("Lucía;Pérez");
});
