import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/** The board's panel in club B (Pádel Sur): from the home tile, and closed to families. */
const APP = "/club/padel-sur";

test("the admin opens the panel from the home page", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/mi-zona`);
  await page.getByRole("link", { name: /Alertas/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Panel" })).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Jugadores en activo" })).toBeVisible();
  for (const name of [/Han dejado de venir/, /Recibos atrasados/, /Documentos que caducan/]) {
    await expect(page.getByRole("region", { name })).toBeVisible();
  }
});

test("families cannot open it", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/gestion/panel`);
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});
