import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * J1: after importing players with an e-mail, the list offers to invite
 * every family at once. Siblings sharing an e-mail count as one family.
 * CI has no e-mail provider, so the button explains how to invite by hand.
 */
const APP = "/club/padel-sur";

test("imported siblings with one e-mail become one invitation", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/jugadores/import`);
  const csv = ["Nombre;Apellidos;Fecha de nacimiento;Correo", "Hugo;Lago;03/04/2015;lago@test.local", "Sara;Lago;09/10/2017;lago@test.local"].join("\r\n");
  await page.getByLabel("Elige el archivo").setInputFiles({ name: "hermanos.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await page.getByRole("button", { name: "Importar 2 jugadores" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 jugadores importados." })).toBeVisible();

  await page.goto(`${APP}/gestion/jugadores`);
  await expect(page.getByText("2 jugadores tienen correo pero aún sin familia en la app.")).toBeVisible();
  await expect(page.getByText("Mandamos 1 invitación", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Invitar a las familias" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "El envío de correos no está configurado todavía" })).toBeVisible();
});
