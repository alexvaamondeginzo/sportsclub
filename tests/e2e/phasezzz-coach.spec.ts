import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Fase 5: the coach's tools in Pádel Sur — the exercise library, injuries,
 * the tactic board, and a match followed live (as a football club for a
 * moment, then back to padel).
 */
const APP = "/club/padel-sur";
const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

test("library, injuries and the tactic board", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/entrenamientos/biblioteca`);
  await expect(page.getByRole("heading", { level: 1, name: "Biblioteca de ejercicios" })).toBeVisible();
  await page.getByRole("textbox", { name: "Nombre" }).fill("Bandeja a la reja");
  await page.getByRole("textbox", { name: "Cómo se hace" }).fill("Diez bandejas buscando la reja lateral del rival.");
  await page.getByRole("button", { name: "Guardar ejercicio" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ejercicio guardado" })).toBeVisible();
  await expect(page.getByText("Bandeja a la reja")).toBeVisible();

  await page.goto(`${APP}/entrenamientos/lesiones`);
  await page.getByRole("combobox", { name: "Jugador" }).selectOption({ label: "Mateo Rey" });
  await page.getByRole("textbox", { name: "Zona" }).fill("Tobillo derecho");
  await page.getByLabel("Vuelta prevista").fill(iso(10));
  await page.getByRole("button", { name: "Apuntar lesión" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Lesión apuntada" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Tobillo derecho" })).toContainText("Mateo Rey");

  await page.goto(`${APP}/entrenamientos/pizarra/nueva`);
  await page.getByRole("button", { name: "Flecha", exact: true }).click();
  await expect(page.getByRole("button", { name: "Flecha", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Nombre de la jugada" }).fill("Salida desde el fondo");
  await page.getByRole("button", { name: "Guardar jugada" }).click();
  await expect(page.getByText("Jugada guardada.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Salida desde el fondo" })).toBeVisible();
});

test("a match followed live fills the result and the sheet", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes?seccion=deporte`);
  await page.getByRole("combobox", { name: "Deporte del club" }).selectOption({ label: "Fútbol" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Fútbol." })).toBeVisible();

  await page.goto(`${APP}/competicion/nuevo`);
  await page.getByRole("textbox", { name: "Rival" }).fill("UD Directo");
  await page.getByLabel("Día").fill(iso(0));
  await page.getByLabel("Hora").fill("10:00");
  await page.getByRole("button", { name: "Crear partido" }).click();
  await expect(page.getByText("Partido creado. Ahora haz la convocatoria.")).toBeVisible();
  // Mateo is injured: the call-up warns but lets the coach decide.
  const mateo = page.getByRole("listitem").filter({ hasText: "Mateo Rey" });
  await expect(mateo).toContainText("Lesionado");
  await mateo.getByLabel("Convocado").check();
  await page.getByRole("button", { name: "Guardar convocatoria" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Convocatoria guardada" })).toBeVisible();

  await page.getByRole("link", { name: "Llevar el partido en directo" }).click();
  await page.getByRole("button", { name: "Empezar el directo" }).click();
  await expect(page.getByText(/En directo · minuto/)).toBeVisible();
  await page.getByRole("combobox", { name: "Jugador" }).selectOption({ label: "Mateo Rey" });
  await page.getByRole("button", { name: "Gol", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Apuntado." })).toBeVisible();
  await expect(page.getByText("Gol · Mateo R.")).toBeVisible();
  await page.getByRole("button", { name: "Terminar partido" }).click();
  await expect(page).toHaveURL(/\/partido\/[0-9a-f-]+\?terminado=1$/);
  await expect(page.getByRole("status").filter({ hasText: "Partido terminado" })).toBeVisible();
  await expect(page.getByText("1–0", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("spinbutton", { name: "Goles de Mateo Rey" })).toHaveValue("1");

  await page.goto(`${APP}/gestion/ajustes?seccion=deporte`);
  await page.getByRole("combobox", { name: "Deporte del club" }).selectOption({ label: "Pádel" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Pádel." })).toBeVisible();
});
