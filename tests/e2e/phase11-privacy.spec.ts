import { expect, test } from "@playwright/test";
import { PASSWORD, USERS, login } from "./fixtures";

/**
 * Phase 11: data-protection rights. A family downloads its data; the
 * only admin of a club cannot delete their account; a person with no
 * club deletes theirs and can no longer sign in.
 */
test.describe.configure({ mode: "serial" });

test("a family downloads everything the app keeps about them", async ({ page }) => {
  await login(page, USERS.familyB.email, "/account");
  await expect(page.getByRole("link", { name: "Descargar mis datos" })).toBeVisible();
  const res = await page.request.get("/account/export");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-disposition"]).toContain("attachment");
  expect(res.headers()["cache-control"]).toContain("no-store");
  const data = await res.json();
  expect(data.account.email).toBe(USERS.familyB.email);
  expect(data.memberships.length).toBeGreaterThan(0);
  expect(data.players.length).toBeGreaterThan(0);
  expect(JSON.stringify(data)).not.toContain(USERS.adminA.email);
});

test("the only admin of a club cannot delete their account", async ({ page }) => {
  await login(page, USERS.adminB.email, "/account");
  await expect(page.getByText(/Eres la única persona que administra Pádel Sur/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Quiero borrar mi cuenta" })).toHaveCount(0);
});

test("someone deletes their account and cannot sign in again", async ({ page }) => {
  await login(page, USERS.leaver.email, "/account");
  await page.getByRole("button", { name: "Quiero borrar mi cuenta" }).click();
  await page.getByLabel("Tu contraseña").fill("no-es-esta");
  await page.getByRole("textbox", { name: "Escribe BORRAR para confirmar" }).fill("BORRAR");
  await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
  await expect(page.getByText("La contraseña no es correcta.").first()).toBeVisible();

  await page.getByLabel("Tu contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
  await expect(page).toHaveURL(/\/login\?cuenta=borrada/);
  await expect(page.getByText("Tu cuenta se ha borrado.")).toBeVisible();

  // A fresh page: Next keeps the previous screen mounted (hidden) for "back".
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(USERS.leaver.email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Correo o contraseña incorrectos.")).toBeVisible();
});
