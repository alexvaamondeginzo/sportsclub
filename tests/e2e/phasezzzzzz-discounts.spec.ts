import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Automatic discounts and instalments, in club B (Pádel Sur): the admin
 * sets the sibling and large-family rules, a one-off fee is split into
 * instalments, and a player is marked as a large family.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";

test("the admin sets the discount rules", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/pagos`);
  await page.getByRole("link", { name: "Descuentos" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Descuentos" })).toBeVisible();
  await page.getByRole("textbox", { name: "2.º hermano (%)" }).fill("150");
  await page.getByRole("button", { name: "Guardar descuentos" }).click();
  await expect(page.getByText("Escribe un porcentaje entero entre 0 y 100.")).toBeVisible();
  await page.getByRole("textbox", { name: "2.º hermano (%)" }).fill("10");
  await page.getByRole("textbox", { name: "Familia numerosa (%)" }).fill("15");
  await page.getByRole("button", { name: "Guardar descuentos" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Descuentos guardados." })).toBeVisible();
});

test("a one-off fee can be paid in instalments", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/pagos/fees`);
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Crear tipo de cuota" }) });
  await form.getByRole("textbox", { name: "Nombre" }).fill("Matrícula en plazos");
  await form.getByRole("combobox", { name: "Se cobra" }).selectOption("one_off");
  await form.getByRole("combobox", { name: "Cómo se paga" }).selectOption("3");
  await form.getByRole("textbox", { name: "Importe (€)" }).fill("90");
  await form.getByRole("checkbox", { name: /Se le aplican los descuentos/ }).uncheck();
  await form.getByRole("button", { name: "Crear tipo de cuota" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Tipo de cuota «Matrícula en plazos» creado." })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/en 3 plazos · sin descuentos/)).toBeVisible();
});

test("a player is marked as a large family", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/jugadores`);
  await page.getByRole("link", { name: "Pérez, Lucía" }).click();
  await page.getByRole("link", { name: "Ficha económica" }).click();
  await page.getByRole("checkbox", { name: "Familia numerosa" }).check();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Marcado como familia numerosa." })).toBeVisible();

  await page.goto(`${APP}/pagos/descuentos`);
  const large = page.getByRole("region", { name: /Familia numerosa/ });
  await expect(large.getByRole("link", { name: "Lucía Pérez" })).toBeVisible();
  await expect(large.getByText("−15 %")).toBeVisible();
});
