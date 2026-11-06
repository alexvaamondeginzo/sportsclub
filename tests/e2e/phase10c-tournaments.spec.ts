import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase 10c in club B (Pádel Sur): the platform switches tournaments on;
 * the admin creates a knockout with an entry fee and opens registration;
 * the family enters Lucía; the admin enters two more and draws; the
 * coach records the results; the family sees the draw with short names
 * for other children; the admin closes the tournament.
 */
test.describe.configure({ mode: "serial" });

const CLUB = "/c/padel-sur";
let url = "";

test("the plan includes tournaments; the platform can switch it off and on", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  await page.getByRole("link", { name: "Pádel Sur" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Torneos y competiciones" });
  // Included in the single plan since phase 12: already on, and the
  // platform can still switch it off and on again.
  await row.getByRole("button", { name: "Desactivar" }).click();
  await row.getByRole("button", { name: "Activar" }).click();
  await expect(row.getByRole("button", { name: "Desactivar" })).toBeVisible();
});

test("the admin creates a knockout with an entry fee and opens registration", async ({ page }) => {
  await login(page, USERS.adminB.email, `${CLUB}/tournaments/new`);
  await page.getByRole("textbox", { name: "Nombre" }).fill("Open de invierno");
  await page.getByRole("textbox", { name: "Inscripción por jugador (€)" }).fill("5");
  await page.getByRole("button", { name: "Crear torneo" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Torneo creado como borrador" })).toBeVisible();
  url = page.url().replace(/^https?:\/\/[^/]+/, "").split("?")[0];
  await page.getByRole("button", { name: "Abrir inscripciones" }).click();
  await expect(page.getByText("Inscripciones abiertas").first()).toBeVisible();
});

test("the family enters Lucía and the fee goes to payments", async ({ page }) => {
  await login(page, USERS.familyB.email, url);
  await page.getByRole("button", { name: "Apuntar a Lucía" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Inscripción hecha." })).toBeVisible();
  await expect(page.getByRole("region", { name: /Inscritos/ })).toContainText("Lucía Pérez");
  await page.goto(CLUB);
  await expect(page.getByRole("region", { name: /^Pagos/ })).toContainText("Inscripción Open de invierno");
});

test("the admin enters two more players and makes the draw", async ({ page }) => {
  await login(page, USERS.adminB.email, url);
  await page.getByRole("combobox", { name: "Jugador" }).selectOption({ label: "Rey, Mateo" });
  await page.getByRole("spinbutton", { name: "Cabeza de serie" }).fill("1");
  await page.getByRole("button", { name: "Inscribir" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Inscripción hecha." })).toBeVisible();
  await page.getByRole("combobox", { name: "Jugador" }).selectOption({ label: "Gil, Ana" });
  await page.getByRole("button", { name: "Inscribir" }).click();
  await expect(page.getByRole("region", { name: /Inscritos/ })).toContainText("Ana Gil");

  await page.getByRole("button", { name: "Cerrar inscripciones y sortear" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sorteo hecho." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Final", exact: true })).toBeVisible();
  // The top seed has the bye.
  await expect(page.getByText("Pasa directo")).toBeVisible();
});

test("the coach records the semifinal and the final; the winner moves on", async ({ page }) => {
  await login(page, USERS.coachA.email, url);
  await page.getByRole("button", { name: /^Resultado:/ }).first().click();
  await page.getByRole("textbox", { name: /^Sets/ }).fill("6-4 6-2");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Resultado guardado." })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^Resultado:/ }).click();
  await page.getByRole("textbox", { name: /^Sets/ }).fill("3-6 6-4 10-7");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Resultado guardado." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Campeón")).toBeVisible();
});

test("the family sees the draw, with other children as first name and initial", async ({ page }) => {
  await login(page, USERS.familyB.email, url);
  await expect(page.getByRole("region", { name: /Inscritos/ })).toContainText("Mateo R.");
  await expect(page.getByRole("region", { name: /Inscritos/ })).not.toContainText("Mateo Rey");
  await expect(page.getByRole("button", { name: /^Resultado:/ })).toHaveCount(0);
});

test("the admin closes the tournament", async ({ page }) => {
  await login(page, USERS.adminB.email, url);
  await page.getByRole("button", { name: "Dar por terminado" }).click();
  await expect(page.getByText("Terminado").first()).toBeVisible();
});
