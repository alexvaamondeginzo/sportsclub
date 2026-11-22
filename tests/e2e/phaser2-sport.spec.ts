import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * R2: one sport per club, chosen at creation (Pádel Sur is «Pádel») and
 * changeable in club settings. It picks the app's words: «pista» and
 * «Grupos» for padel, «campo» and «Equipos» for football.
 */
const APP = "/club/padel-sur";

test("the sport picks the app's words", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes`);
  const sport = page.getByRole("combobox", { name: "Deporte del club" });
  await expect(sport).toHaveValue("padel");
  await expect(page.getByRole("banner").getByRole("link", { name: "Grupos", exact: true })).toBeVisible();

  await sport.selectOption({ label: "Fútbol" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Fútbol." })).toBeVisible();
  await page.goto(`${APP}/gestion/ajustes/catalog`);
  await expect(page.getByRole("heading", { name: "Sedes y campos" })).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Equipos", exact: true })).toBeVisible();

  // Back to padel for anything that runs later.
  await page.goto(`${APP}/gestion/ajustes`);
  await page.getByRole("combobox", { name: "Deporte del club" }).selectOption({ label: "Pádel" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Pádel." })).toBeVisible();
});
