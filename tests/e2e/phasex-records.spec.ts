import { expect, test, type Page } from "@playwright/test";
import { login, logout, USERS } from "./fixtures";

/**
 * Fase 1 (Cabildo): emergencia y salud, documentos, protección de menores,
 * gastos y memoria. Club B («padel-sur»), where Lucía Pérez is in Carlos's
 * group and Fede is her family (earlier specs).
 */
const CLUB = "/club/padel-sur";
const PDF = { name: "reconocimiento.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n") };

async function openLucia(page: Page) {
  await page.goto(`${CLUB}/gestion/jugadores`);
  if (await page.getByRole("link", { name: "Pérez, Lucía" }).count()) {
    await page.getByRole("link", { name: "Pérez, Lucía" }).click();
  } else {
    await page.goto(`${CLUB}/mi-zona`);
    await page.getByRole("link", { name: /Lucía Pérez/ }).click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Lucía Pérez" })).toBeVisible();
}

test.describe.configure({ mode: "serial" });

test("the family fills the emergency contact, health data with consent, and uploads the medical check", async ({ page }) => {
  await login(page, USERS.familyB.email, `${CLUB}/mi-zona`);
  await openLucia(page);
  const care = page.locator("section", { has: page.getByRole("heading", { name: "Emergencia y salud" }) });
  await care.getByRole("textbox", { name: "Contacto de emergencia" }).fill("Fede Familia");
  await care.getByRole("textbox", { name: "Teléfono de emergencia" }).fill("600 111 222");
  await care.getByRole("textbox", { name: /Alergias/ }).fill("Frutos secos");
  await care.getByRole("checkbox").check();
  await care.getByRole("button", { name: "Guardar" }).click();
  await expect(care.getByRole("status").filter({ hasText: "Datos guardados." })).toBeVisible();

  const docs = page.locator("section", { has: page.getByRole("heading", { name: "Documentos" }) });
  await docs.getByRole("button", { name: "Subir documento" }).click();
  await docs.getByLabel("Caduca el").fill("2027-06-30");
  await docs.getByLabel("Archivo").setInputFiles(PDF);
  await docs.getByRole("button", { name: "Guardar documento" }).click();
  await expect(docs.getByRole("status").filter({ hasText: "Documento guardado." })).toBeVisible();
  await expect(docs.getByRole("link", { name: "Reconocimiento médico" })).toBeVisible();
  await logout(page);
});

test("her coach sees the allergy and the document, and uploads his own background check", async ({ page }) => {
  await login(page, USERS.coachA.email, `${CLUB}/gestion/jugadores`);
  await openLucia(page);
  await expect(page.getByText("Frutos secos")).toBeVisible();
  await expect(page.getByRole("link", { name: "Reconocimiento médico" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Subir documento" })).toHaveCount(0);

  await page.goto(`${CLUB}/proteccion`);
  const mine = page.locator("section", { has: page.getByRole("heading", { name: "Tu certificado" }) });
  await mine.getByRole("button", { name: "Subir certificado o formación" }).click();
  await mine.getByLabel("Fecha del documento").fill(new Date().toISOString().slice(0, 10));
  await mine.getByLabel("Archivo").setInputFiles({ ...PDF, name: "certificado.pdf" });
  await mine.getByRole("button", { name: "Guardar documento" }).click();
  await expect(mine.getByRole("status").filter({ hasText: "Documento guardado." })).toBeVisible();
  await logout(page);
});

test("the board names the delegate; a family asks for help and only the delegate reads it", async ({ page }) => {
  await login(page, USERS.adminB.email, `${CLUB}/proteccion`);
  const cumple = page.locator("section", { has: page.getByRole("heading", { name: "Cumplimiento del club" }) });
  await expect(cumple.getByText(USERS.coachA.name)).toBeVisible();
  await expect(cumple.getByText(/Válido hasta/)).toBeVisible();
  await page.getByRole("combobox", { name: "Delegado o delegada de protección" }).selectOption({ label: `${USERS.coachA.name} (entrenador)` });
  await page.getByRole("textbox", { name: "Correo de contacto" }).fill("proteccion@padel-sur.test");
  await page.getByRole("button", { name: "Guardar" }).last().click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado." })).toBeVisible();
  await logout(page);

  await login(page, USERS.familyB.email, `${CLUB}/proteccion`);
  await expect(page.getByText(USERS.coachA.name)).toBeVisible();
  await page.getByRole("textbox", { name: "¿Qué pasa?" }).fill("Quiero comentar algo que pasó en el último entrenamiento.");
  await page.getByRole("button", { name: "Enviar al delegado" }).click();
  await expect(page.getByRole("status").filter({ hasText: "El delegado de protección lo ha recibido" })).toBeVisible();
  await expect(page.getByText("Recibida")).toBeVisible();
  await logout(page);

  await login(page, USERS.adminB.email, `${CLUB}/proteccion`);
  await expect(page.getByRole("heading", { name: "Peticiones recibidas" })).toHaveCount(0);
  await logout(page);

  await login(page, USERS.coachA.email, `${CLUB}/proteccion`);
  await page.getByRole("link", { name: /Recibida el/ }).click();
  await expect(page.getByText("Quiero comentar algo que pasó en el último entrenamiento.")).toBeVisible();
  await page.getByRole("combobox", { name: "Estado" }).selectOption("in_progress");
  await page.getByRole("button", { name: "Cambiar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Estado actualizado." })).toBeVisible();
  await logout(page);
});

test("the board records an expense for a subsidy and opens the season report", async ({ page }) => {
  await login(page, USERS.adminB.email, `${CLUB}/pagos/gastos`);
  await page.getByRole("button", { name: "Apuntar gasto" }).click();
  await page.getByRole("textbox", { name: "Importe (€)" }).fill("120,50");
  await page.getByRole("combobox", { name: "Categoría" }).selectOption("equipment");
  await page.getByRole("textbox", { name: "Concepto" }).fill("Pelotas de la temporada");
  await page.getByRole("textbox", { name: /Subvención a la que se imputa/ }).fill("Cabildo · base");
  await page.getByRole("button", { name: "Apuntar gasto" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Gasto apuntado." })).toBeVisible();
  await expect(page.getByRole("cell", { name: /Pelotas de la temporada/ })).toBeVisible();

  await page.goto(`${CLUB}/gestion/memoria`);
  await expect(page.getByRole("heading", { level: 1, name: "Memoria de temporada" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deportistas" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Cabildo · base" })).toBeVisible();
  await logout(page);
});
