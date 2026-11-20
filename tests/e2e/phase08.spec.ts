import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase 8 story in club B (Pádel Sur), after phases 6 and 7: bank
 * details, a monthly fee assigned to Lucía with a discount, a partial
 * payment with its receipt, a one-off charge to two players, the rest
 * forgiven, and what the family and the coach see.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;
const IBAN = "ES91 2100 0418 4502 0005 1332";
let recordUrl = "";

test("the admin sets the bank details and creates a monthly fee", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/pagos/settings`);
  await page.getByRole("textbox", { name: "Razón social" }).fill("Club Pádel Sur");
  await page.getByRole("textbox", { name: "IBAN para transferencias" }).fill("es91 2100 0418 4502 0005 1333");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ese IBAN no es válido. Revísalo.")).toBeVisible();
  await page.getByRole("textbox", { name: "IBAN para transferencias" }).fill(IBAN);
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ajustes guardados." })).toBeVisible();

  await page.goto(`${APP}/pagos/fees`);
  await page.getByRole("textbox", { name: "Nombre" }).fill("Cuota mensual");
  await page.getByRole("textbox", { name: "Importe (€)" }).fill("30");
  await page.getByRole("button", { name: "Crear tipo de cuota" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Tipo de cuota «Cuota mensual» creado." })).toBeVisible();
});

test("the fee is assigned to Lucía with her own amount and charged at once", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/jugadores`);
  await page.getByRole("link", { name: "Pérez, Lucía" }).click();
  await page.getByRole("link", { name: "Ficha económica" }).click();
  await expect(page).toHaveURL(/\/pagos\/players\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Lucía Pérez" })).toBeVisible();
  recordUrl = page.url().replace(/^https?:\/\/[^/]+/, "");

  await page.getByRole("combobox", { name: "Cuota" }).selectOption({ index: 0 });
  await page.getByRole("textbox", { name: "Importe propio (€)" }).fill("25");
  await page.getByRole("button", { name: "Asignar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cuota asignada." })).toBeVisible();
  const open = page.getByRole("region", { name: /Por pagar/ });
  await expect(open.getByText(/^Cuota mensual \d\d\/\d{4}$/)).toBeVisible();
  await expect(open.getByText(/25,00\s€/).first()).toBeVisible();
});

test("a partial payment gets a receipt and shows in the export", async ({ page }) => {
  await login(page, USERS.adminB.email, recordUrl);
  await page.getByRole("button", { name: /^Registrar pago de Cuota mensual/ }).click();
  await page.getByRole("textbox", { name: "Importe (€)", exact: true }).fill("10");
  await page.getByRole("button", { name: /^Guardar pago de Cuota mensual/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /Pago de 10,00\s€ registrado\./ })).toBeVisible();

  await page.reload();
  await expect(page.getByText(/faltan 15,00\s€/)).toBeVisible();
  await page.getByRole("link", { name: /^Justificante nº \d+$/ }).first().click();
  await expect(page.getByRole("article", { name: /Justificante número \d+/ })).toBeVisible();
  await expect(page.getByText("Club Pádel Sur")).toBeVisible();

  const csv = await page.request.get(`${APP}/pagos/export?tipo=pagos`);
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain("Pérez, Lucía");
});

test("a one-off charge to two players at once", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/pagos/charges/new`);
  await page.getByRole("textbox", { name: "Concepto" }).fill("Torneo de Navidad");
  await page.getByRole("textbox", { name: "Importe por jugador (€)" }).fill("12");
  await page.getByRole("checkbox", { name: "Pérez, Lucía" }).check();
  await page.getByRole("checkbox", { name: "Rey, Mateo" }).check();
  await page.getByRole("button", { name: "Crear 2 recibos" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 recibos creados." })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Torneo de Navidad" })).toHaveCount(2);
});

test("the rest of the fee is forgiven", async ({ page }) => {
  await login(page, USERS.adminB.email, recordUrl);
  const fee = page.getByRole("listitem").filter({ has: page.getByText(/^Cuota mensual \d\d\/\d{4}$/) });
  await fee.getByRole("button", { name: "Perdonar" }).click();
  await fee.getByRole("textbox", { name: /Motivo para perdonar/ }).fill("Hermana en el club");
  await fee.getByRole("button", { name: "Perdonar" }).click();
  // The charge leaves "Por pagar" and moves to the history, marked as forgiven.
  const history = page.getByRole("region", { name: "Historial" });
  await expect(history.getByText(/^Cuota mensual \d\d\/\d{4}$/)).toBeVisible();
  await expect(history.getByText(/Perdonado/)).toBeVisible();
  await expect(history.getByText(/Hermana en el club/)).toBeVisible();
});

test("the family sees what is pending, how to pay and the receipt", async ({ page }) => {
  await login(page, USERS.familyB.email, CLUB);
  const pagos = page.getByRole("region", { name: /^Mis pagos/ });
  await expect(pagos.getByText("Torneo de Navidad")).toBeVisible();
  await expect(pagos.getByText(IBAN)).toBeVisible();

  await page.getByRole("link", { name: /Lucía Pérez/ }).first().click();
  await page.getByRole("link", { name: /^Justificante nº \d+$/ }).first().click();
  await expect(page.getByRole("article", { name: /Justificante número \d+/ })).toBeVisible();

  // «Mis pagos»: where the payment reminders link to.
  await page.goto(`${APP}/pagos`);
  await expect(page.getByRole("heading", { level: 1, name: "Mis pagos" })).toBeVisible();
  await expect(page.getByText("Torneo de Navidad")).toBeVisible();
  await expect(page.getByRole("link", { name: "Nuevo recibo" })).toHaveCount(0);
});

test("coaches never see treasury", async ({ page }) => {
  await login(page, USERS.coachA.email, `${APP}/pagos`);
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pagos", exact: true })).toHaveCount(0);
});
