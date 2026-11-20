import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase I2 (a home for each person): «Hoy» shows families their next
 * training and what they owe, and staff what needs attention, each tile
 * opening its section. Fictitious data only.
 */
const APP = "/club/padel-sur";

test("the family's «Hoy»: next training and payments, one tap away", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/mi-zona`);
  const today = page.getByRole("region", { name: "Hoy" });
  await expect(today.getByText("Próximo entrenamiento")).toBeVisible();
  await today.getByRole("link", { name: /^Pagos/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mis pagos" })).toBeVisible();
});

test("the admin's «Hoy» points to what needs attention", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/mi-zona`);
  const today = page.getByRole("region", { name: "Hoy" });
  await expect(today.getByRole("link", { name: /^Recibos atrasados/ })).toBeVisible();
  await today.getByRole("link", { name: /^Jugadores/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jugadores" })).toBeVisible();
});
