import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Polls in club B (Pádel Sur): the admin sends a notice with a poll, the
 * family votes and then sees the results, and the admin closes it.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";

test("the admin sends a notice with a poll", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/avisos/new`);
  await page.getByRole("textbox", { name: "Título" }).fill("Cena de fin de año");
  await page.getByRole("textbox", { name: "Aviso" }).fill("Elegid el día que mejor os venga.");
  await page.getByRole("checkbox", { name: /Añadir una encuesta/ }).check();
  await page.getByRole("textbox", { name: "Pregunta" }).fill("¿Qué día hacemos la cena?");
  await page.getByRole("textbox", { name: "Opción 1" }).fill("Viernes");
  await page.getByRole("button", { name: "Enviar aviso" }).click();
  await expect(page.getByText("Pon al menos dos opciones distintas.")).toBeVisible();
  await page.getByRole("textbox", { name: "Opción 2" }).fill("Sábado");
  await page.getByRole("button", { name: "Añadir opción" }).click();
  await page.getByRole("textbox", { name: "Opción 3" }).fill("Domingo");
  await page.getByRole("button", { name: "Enviar aviso" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Aviso enviado." })).toBeVisible();
  const poll = page.getByRole("region", { name: /Encuesta/ });
  await expect(poll.getByText("¿Qué día hacemos la cena?")).toBeVisible();
  await expect(poll.getByText(/Abierta · elige una · anónima/)).toBeVisible();
});

test("the family votes and then sees the results", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/avisos`);
  await page.getByRole("link", { name: /Cena de fin de año/ }).click();
  const poll = page.getByRole("region", { name: /Encuesta/ });
  await expect(poll.getByText("Verás los resultados después de votar.")).toBeVisible();
  await poll.getByRole("radio", { name: "Sábado" }).check();
  await poll.getByRole("button", { name: "Votar" }).click();
  await expect(poll.getByRole("status").filter({ hasText: "Voto guardado." })).toBeVisible();
  await page.reload();
  const results = page.getByRole("list", { name: "Resultados" });
  await expect(results.getByRole("listitem").filter({ hasText: "Sábado" })).toContainText("(tu voto)");
  await expect(results.getByRole("listitem").filter({ hasText: "Sábado" })).toContainText("100 %");
});

test("the admin sees the participation and closes the poll", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/avisos`);
  await page.getByRole("link", { name: /Cena de fin de año/ }).click();
  const poll = page.getByRole("region", { name: /Encuesta/ });
  await expect(poll.getByText(/1 persona ha votado/)).toBeVisible();
  await poll.getByRole("button", { name: "Cerrar la encuesta" }).click();
  await expect(poll.getByText(/^Cerrada ·/)).toBeVisible();
  await expect(poll.getByRole("button", { name: "Votar" })).toHaveCount(0);
});
