import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * R2: one sport per club, chosen at creation (Pádel Sur is «Pádel») and
 * changeable in club settings. It picks the app's words: «pista» and
 * «Grupos» for padel, «campo» and «Equipos» for football.
 */
const APP = "/club/padel-sur";

test("the sport picks the app's words", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes?seccion=deporte`);
  const sport = page.getByRole("combobox", { name: "Deporte del club" });
  await expect(sport).toHaveValue("padel");
  // Groups now open from Entrenamientos, with the sport's word.
  await page.goto(`${APP}/entrenamientos`);
  await expect(page.getByRole("main").getByRole("link", { name: "Grupos", exact: true })).toBeVisible();
  await page.goto(`${APP}/gestion/ajustes?seccion=deporte`);

  await sport.selectOption({ label: "Fútbol" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Fútbol." })).toBeVisible();
  await page.goto(`${APP}/gestion/ajustes/catalog`);
  await expect(page.getByRole("heading", { name: "Sedes y campos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cargar categorías de fútbol" })).toBeVisible();
  await page.goto(`${APP}/entrenamientos`);
  await expect(page.getByRole("main").getByRole("link", { name: "Equipos", exact: true })).toBeVisible();

  // Back to padel for anything that runs later.
  await page.goto(`${APP}/gestion/ajustes?seccion=deporte`);
  await page.getByRole("combobox", { name: "Deporte del club" }).selectOption({ label: "Pádel" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Pádel." })).toBeVisible();
});

test("a player on trial, «Confirmar alta» and the coach's observations", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/jugadores`);
  await page.getByRole("link", { name: "Rey, Mateo" }).click();
  // The list has its own «Estado» filter: wait for the file to open first.
  await expect(page.getByRole("heading", { level: 1, name: "Mateo Rey" })).toBeVisible();
  await page.getByRole("combobox", { name: "Estado" }).selectOption({ label: "A prueba" });
  await page.getByRole("button", { name: "Guardar estado" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Estado guardado." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Mateo está a prueba")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar alta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Alta confirmada: Mateo ya es jugador del club." })).toBeVisible();

  await page.getByLabel("Nueva observación").fill("Buen trabajo en la red.");
  await page.getByRole("button", { name: "Guardar observación" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Observación guardada." })).toBeVisible();
  await expect(page.getByText("Buen trabajo en la red.")).toBeVisible();
});
