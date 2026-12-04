import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Direct debit in club B (Pádel Sur), after the payments and shop stories:
 * the admin adds the SEPA creditor id, the family signs the mandate for
 * Lucía in the app, and the admin prepares a batch, downloads the SEPA
 * file for the bank and marks it as collected.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
let batchUrl = "";

test("the admin adds the SEPA creditor id", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/pagos/settings`);
  const id = page.getByRole("textbox", { name: "Identificador de acreedor SEPA" });
  await id.fill("ES00ZZZX5822321H");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText(/identificador de acreedor no es válido/i)).toBeVisible();
  await id.fill("ES63ZZZX5822321H");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ajustes guardados." })).toBeVisible();
});

test("the family signs the mandate for Lucía", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/pagos`);
  const section = page.getByRole("region", { name: "Domiciliación bancaria" });
  const lucia = section.getByRole("listitem").filter({ hasText: "Lucía" });
  await lucia.getByText("Domiciliar sus recibos").click();
  await lucia.getByRole("textbox", { name: "Titular de la cuenta" }).fill("Ana Pérez");
  await lucia.getByRole("textbox", { name: "IBAN" }).fill("ES91 2100 0418 4502 0005 1332");
  await lucia.getByRole("button", { name: "Domiciliar los recibos" }).click();
  await expect(lucia.getByText("Marca la casilla para autorizar los cargos.").first()).toBeVisible();
  await lucia.getByRole("checkbox", { name: /acepto esta orden/ }).check();
  await lucia.getByRole("button", { name: "Domiciliar los recibos" }).click();
  await expect(section.getByText("Domiciliado en ES91 •••• 1332 · Ana Pérez")).toBeVisible();
  await expect(section.getByText(/firmado el .* en la app/)).toBeVisible();
});

test("the admin prepares a batch and downloads the SEPA file", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/pagos/remesas`);
  await page.getByRole("textbox", { name: "Recibos que vencen hasta" }).fill("2099-12-31");
  await page.getByRole("button", { name: "Preparar remesa" }).click();
  await expect(page).toHaveURL(/\/pagos\/remesas\/[0-9a-f-]{36}$/);
  batchUrl = page.url().replace(/^https?:\/\/[^/]+/, "");
  const items = page.getByRole("region", { name: "Recibos" });
  await expect(items.getByRole("link", { name: "Lucía Pérez" }).first()).toBeVisible();
  await expect(items.getByText(/primer cargo/).first()).toBeVisible();

  const href = await page.getByRole("link", { name: "Descargar fichero SEPA" }).getAttribute("href");
  const res = await page.request.get(href!);
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain("urn:iso:std:iso:20022:tech:xsd:pain.008.001.02");
  expect(xml).toContain("<SeqTp>FRST</SeqTp>");
  expect(xml).toContain("<Nm>Ana Perez</Nm>");
  expect(xml).toContain("ES63ZZZX5822321H");
});

test("the admin marks the batch as collected", async ({ page }) => {
  await login(page, USERS.adminB.email, batchUrl);
  await page.getByRole("button", { name: "Marcar como cobrada" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Remesa cobrada: \d+ recibos? pagados?/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Devuelto" }).first()).toBeVisible();
  await page.goto(`${APP}/pagos/remesas`);
  await expect(page.getByText(/^Cobrada · \d+ recibos?$/).first()).toBeVisible();
});
