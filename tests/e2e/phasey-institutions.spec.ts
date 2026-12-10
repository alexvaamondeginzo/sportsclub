import { expect, test, type Page } from "@playwright/test";
import { USERS, login, logout } from "./fixtures";

/**
 * Fase 2 (Cabildo): the platform creates an institution, Pádel Sur links
 * to it, the institution sees figures (never names), gives the club a slot
 * in a municipal facility and runs a school games competition with a
 * school and the club.
 */
test.describe.configure({ mode: "serial" });

const INST = "/institucion/cabildo-prueba";
const CLUB = "/club/padel-sur";
const links: Record<string, string> = {};
const strip = (url: string) => url.replace(/^https?:\/\/[^/]+/, "");
const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function acceptAs(page: Page, link: string, email: string, button: string) {
  await page.goto(link);
  await page.getByRole("link", { name: "Ya tengo cuenta" }).click();
  await expect(page.getByRole("textbox", { name: "Correo electrónico" })).toHaveValue(email);
  await page.getByLabel("Contraseña").fill("Prueba-e2e-2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: button }).click();
}

test("the platform creates an institution and its admin joins", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  await page.getByRole("textbox", { name: "Nombre de la institución" }).fill("Cabildo de Prueba");
  await expect(page.getByRole("textbox", { name: "Identificador" })).toHaveValue("cabildo-de-prueba");
  await page.getByRole("textbox", { name: "Identificador" }).fill("cabildo-prueba");
  await page.getByRole("textbox", { name: "Correo de la primera persona administradora" }).fill(USERS.cabildo.email);
  await page.getByRole("textbox", { name: /Palabra de sus subvenciones/ }).fill("Cabildo");
  await page.getByRole("button", { name: "Dar de alta la institución" }).click();
  const link = page.getByRole("textbox", { name: "Enlace de invitación", exact: true });
  await expect(link).toBeVisible();
  links.admin = strip(await link.inputValue());
  await logout(page);

  await acceptAs(page, links.admin, USERS.cabildo.email, "Entrar en Cabildo de Prueba");
  await expect(page).toHaveURL(new RegExp(`${INST}$`));
  await expect(page.getByText("Todavía no hay clubes vinculados")).toBeVisible();
  await logout(page);
});

test("a club's board links the club; the institution sees its figures and no names", async ({ page }) => {
  await login(page, USERS.adminB.email, `${CLUB}/gestion/instituciones`);
  await page.getByRole("combobox", { name: "Institución" }).selectOption({ label: "Cabildo de Prueba (Cabildo)" });
  await page.getByRole("button", { name: "Vincular el club" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Club vinculado." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Desvincular" })).toBeVisible();
  await logout(page);

  await login(page, USERS.cabildo.email, INST);
  const clubs = page.locator("section", { has: page.getByRole("heading", { name: "Clubes vinculados" }) });
  await expect(clubs.getByRole("cell", { name: "Pádel Sur" })).toBeVisible();
  const subsidy = page.locator("section", { has: page.getByRole("heading", { name: "Gastos imputados a vuestras subvenciones" }) });
  await expect(subsidy.getByRole("cell", { name: "Pádel Sur" })).toBeVisible(); // the expense from the fase 1 story
  await expect(page.getByText("Lucía")).toHaveCount(0);
  await expect(page.getByText("Pérez")).toHaveCount(0);
  await logout(page);
});

test("the institution gives the club a weekly slot and the club sees it", async ({ page }) => {
  await login(page, USERS.cabildo.email, `${INST}/instalaciones`);
  await page.getByRole("textbox", { name: "Nombre de la instalación" }).fill("Pabellón Insular");
  await page.getByRole("combobox", { name: /Municipio/ }).fill("Arrecife");
  await page.getByRole("button", { name: "Añadir instalación" }).click();
  await page.getByRole("link", { name: /Pabellón Insular/ }).click();
  await page.getByRole("textbox", { name: "Nuevo espacio" }).fill("Pista 1");
  await page.getByRole("button", { name: "Añadir espacio" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Espacio añadido." })).toBeVisible();

  await page.getByRole("combobox", { name: "Para" }).selectOption({ label: "Pádel Sur" });
  await page.getByRole("combobox", { name: "Día" }).selectOption({ label: "Lunes" });
  await page.getByLabel("De", { exact: true }).fill("17:00");
  await page.getByLabel("A", { exact: true }).fill("19:00");
  await page.getByRole("button", { name: "Asignar franja" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Franja asignada." })).toBeVisible();
  await expect(page.getByRole("cell", { name: /17:00–19:00 Pádel Sur/ })).toBeVisible();

  // The same space at an overlapping time is refused.
  await page.getByRole("combobox", { name: "Para" }).selectOption({ label: "Otro uso (mantenimiento, escolares…)" });
  await page.getByRole("textbox", { name: "Para qué es" }).fill("Mantenimiento");
  await page.getByRole("combobox", { name: "Día" }).selectOption({ label: "Lunes" });
  await page.getByLabel("De", { exact: true }).fill("18:00");
  await page.getByLabel("A", { exact: true }).fill("20:00");
  await page.getByRole("button", { name: "Asignar franja" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Ese espacio ya está asignado en ese horario." })).toBeVisible();
  await logout(page);

  await login(page, USERS.adminB.email, `${CLUB}/entrenamientos`);
  const municipal = page.locator("section", { has: page.getByRole("heading", { name: "Horarios en instalaciones municipales" }) });
  await expect(municipal.getByText(/Pabellón Insular, Pista 1/)).toBeVisible();
  await expect(municipal.getByText(/Asignado por Cabildo de Prueba/)).toBeVisible();
  await logout(page);
});

test("the institution adds a school, gives it access and opens the school games", async ({ page }) => {
  await login(page, USERS.cabildo.email, `${INST}/centros`);
  await page.getByRole("textbox", { name: "Nombre del centro" }).fill("CEIP Prueba");
  await page.getByRole("button", { name: "Añadir centro" }).click();
  await expect(page.getByRole("heading", { name: "CEIP Prueba" })).toBeVisible();
  await page.getByRole("textbox", { name: "Correo del responsable de CEIP Prueba" }).fill(USERS.teacher.email);
  await page.getByRole("button", { name: "Dar acceso" }).click();
  const link = page.getByRole("textbox", { name: "Enlace de invitación", exact: true });
  await expect(link).toBeVisible();
  links.teacher = strip(await link.inputValue());

  await page.goto(`${INST}/escolares`);
  await page.getByRole("textbox", { name: "Nombre de la edición" }).fill("Juegos Escolares de prueba");
  await page.getByLabel("Empieza el").fill(iso(0));
  await page.getByLabel("Termina el").fill(iso(180));
  await page.getByLabel("Inscripción hasta el").fill(iso(14));
  await page.getByRole("button", { name: "Crear edición" }).click();
  await page.getByRole("link", { name: /Juegos Escolares de prueba/ }).click();
  await page.getByRole("combobox", { name: "Deporte" }).selectOption({ label: "Fútbol sala" });
  await page.getByRole("combobox", { name: "Categoría" }).selectOption({ label: "Alevín" });
  await page.getByRole("combobox", { name: "Modalidad" }).selectOption({ label: "Mixto" });
  await page.getByRole("button", { name: "Añadir competición" }).click();
  await expect(page.getByRole("link", { name: /Fútbol sala · Alevín mixto/ })).toBeVisible();
  await page.getByRole("button", { name: "Pasar a «Inscripción abierta»" }).click();
  await expect(page.getByRole("heading", { name: "Estado: Inscripción abierta" })).toBeVisible();
  await logout(page);
});

test("the school and the club enter one team each", async ({ page }) => {
  await acceptAs(page, links.teacher, USERS.teacher.email, "Entrar en CEIP Prueba (Cabildo de Prueba)");
  await expect(page.getByRole("heading", { level: 1, name: "CEIP Prueba" })).toBeVisible();
  await page.getByText("Inscribir un equipo").click();
  await page.getByRole("spinbutton", { name: "Chicas" }).fill("5");
  await page.getByRole("spinbutton", { name: "Chicos" }).fill("6");
  await page.getByRole("button", { name: "Inscribir equipo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Equipo inscrito." })).toBeVisible();
  await expect(page.getByText("Pendiente de aceptar")).toBeVisible();
  await logout(page);

  await login(page, USERS.adminB.email, `${CLUB}/escolares`);
  await page.getByText("Inscribir un equipo").click();
  await expect(page.getByRole("textbox", { name: "Nombre del equipo" })).toHaveValue("Pádel Sur");
  await page.getByRole("spinbutton", { name: "Chicas" }).fill("4");
  await page.getByRole("spinbutton", { name: "Chicos" }).fill("4");
  await page.getByRole("button", { name: "Inscribir equipo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Equipo inscrito." })).toBeVisible();
  await logout(page);
});

test("the institution accepts both, schedules the match and records the result", async ({ page }) => {
  await login(page, USERS.cabildo.email, `${INST}/escolares`);
  await page.getByRole("link", { name: /Juegos Escolares de prueba/ }).click();
  await page.getByRole("link", { name: /Fútbol sala · Alevín mixto/ }).click();
  const accept = page.getByRole("button", { name: "Aceptar", exact: true });
  await accept.first().click();
  await expect(accept).toHaveCount(1);
  await accept.click();
  await expect(accept).toHaveCount(0);

  await page.getByRole("combobox", { name: "Local" }).selectOption({ label: "CEIP Prueba" });
  await page.getByRole("combobox", { name: "Visitante" }).selectOption({ label: "Pádel Sur" });
  await page.getByLabel("Día").fill(iso(3));
  await page.getByLabel("Hora").fill("10:30");
  await page.getByRole("combobox", { name: "Instalación" }).selectOption({ label: "Pabellón Insular, Pista 1" });
  await page.getByRole("button", { name: "Añadir partido" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Partido añadido al calendario." })).toBeVisible();
  await expect(page.getByText(/Pabellón Insular ?[,·] Pista 1/).filter({ visible: true }).first()).toBeVisible();

  await page.getByRole("spinbutton", { name: "Goles o puntos de CEIP Prueba" }).fill("3");
  await page.getByRole("spinbutton", { name: "Goles o puntos de Pádel Sur" }).fill("2");
  await page.getByRole("button", { name: "Guardar resultado" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Resultado guardado." })).toBeVisible();
  const table = page.locator("section", { has: page.getByRole("heading", { name: "Clasificación" }) });
  await expect(table.getByRole("row", { name: /CEIP Prueba 1 1 0 0 3–2 3/ })).toBeVisible();
  await logout(page);
});

test("the school sees the result; unlinking the club takes it out of the panel and frees its slot", async ({ page }) => {
  await login(page, USERS.teacher.email);
  await expect(page).toHaveURL(/\/centro\//); // a school account goes straight to its school
  await page.getByRole("link", { name: "Calendario y clasificación" }).click();
  await expect(page.getByText("3 – 2")).toBeVisible();
  await logout(page);

  await login(page, USERS.adminB.email, `${CLUB}/gestion/instituciones`);
  await page.getByRole("button", { name: "Desvincular" }).click();
  await page.getByRole("button", { name: "Sí, desvincular" }).click();
  await expect(page.getByText("El club no está vinculado con ninguna institución.")).toBeVisible();
  await page.goto(`${CLUB}/entrenamientos`);
  await expect(page.getByRole("heading", { name: "Horarios en instalaciones municipales" })).toHaveCount(0);
  await logout(page);

  await login(page, USERS.cabildo.email, INST);
  await expect(page.getByText("Todavía no hay clubes vinculados")).toBeVisible();
});
