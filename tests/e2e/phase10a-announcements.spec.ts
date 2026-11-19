import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase 10a in club B (Pádel Sur): the admin posts a club-wide notice,
 * the family sees it as unread (menu badge and home), opens it, and the
 * admin sees who has read it. The coach can only write to their groups.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;

test("the admin posts a notice to the whole club", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/avisos/new`);
  await page.getByRole("textbox", { name: "Título" }).fill("Pistas cerradas el sábado");
  await page.getByRole("textbox", { name: "Aviso" }).fill("Por mantenimiento.\nEl domingo, horario normal.");
  await page.getByRole("button", { name: "Enviar aviso" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Aviso enviado." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Pistas cerradas el sábado" })).toBeVisible();
  await expect(page.getByText(/^Para: Todo el club$/)).toBeVisible();
});

test("the family sees it unread, opens it, and it is no longer unread", async ({ page }) => {
  await login(page, USERS.familyB.email, CLUB);
  const unread = page.getByRole("region", { name: /Avisos sin leer/ });
  await expect(unread.getByText("Pistas cerradas el sábado")).toBeVisible();
  await unread.getByRole("link", { name: /Pistas cerradas el sábado/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pistas cerradas el sábado" })).toBeVisible();
  await expect(page.getByRole("article").getByText("El domingo, horario normal.", { exact: false })).toBeVisible();
  // Families never see who else read it.
  await expect(page.getByRole("heading", { name: "Quién lo ha leído" })).toHaveCount(0);
  await expect(async () => {
    await page.goto(CLUB);
    await expect(page.getByRole("region", { name: /Avisos sin leer/ })).toHaveCount(0);
  }).toPass();
});

test("the admin sees who has read it", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/avisos`);
  await page.getByRole("link", { name: /Pistas cerradas el sábado/ }).click();
  const readers = page.getByRole("region", { name: /Quién lo ha leído/ });
  await expect(readers.getByRole("listitem").filter({ hasText: "Fede Familia" })).toContainText("Leído");
});

test("a coach writes only to their own groups", async ({ page }) => {
  await login(page, USERS.coachA.email, `${APP}/avisos/new`);
  await expect(page.getByRole("radio", { name: "Todo el club" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Título" }).fill("Entreno con raqueta nueva");
  await page.getByRole("textbox", { name: "Aviso" }).fill("Traed agua.");
  await page.getByRole("checkbox", { name: "Infantil A" }).check();
  await page.getByRole("button", { name: "Enviar aviso" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Aviso enviado." })).toBeVisible();
  await expect(page.getByText(/^Para: Infantil A$/)).toBeVisible();
});
