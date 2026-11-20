import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase I1 (clearer navigation): the quick search. Staff open it with
 * Ctrl+K or the «Buscar» button, find a player by name without accents,
 * or jump to an action. Families do not have it. Fictitious data only.
 */
const APP = "/club/padel-sur";

test("the admin finds a player and an action with the quick search", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/mi-zona`);
  const box = page.getByRole("combobox", { name: "Buscar" });
  // The shortcut works once the page is interactive; press again until it opens.
  await expect(async () => {
    if (!(await box.isVisible())) await page.keyboard.press("Control+k");
    await expect(box).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(box).toBeFocused();
  await box.fill("lucia");
  await expect(page.getByRole("option", { name: /Lucía Pérez/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Lucía Pérez" })).toBeVisible();

  await page.getByRole("button", { name: "Buscar" }).click();
  await page.getByRole("combobox", { name: "Buscar" }).fill("recibo");
  await page.getByRole("option", { name: /Nuevo recibo/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nuevo recibo" })).toBeVisible();
});

test("families have no quick search", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/mi-zona`);
  await expect(page.getByRole("button", { name: "Buscar" })).toHaveCount(0);
});
