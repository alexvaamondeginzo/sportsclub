import { expect, test, type Page } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Fase 4: each sport keeps its own sheet. Pádel Sur becomes a basketball
 * club for a moment (quarters and points of 1, 2 and 3), then athletics
 * (qualifying standards), and goes back to padel, whose tournaments have a
 * ranking.
 */
const APP = "/club/padel-sur";
const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function setSport(page: Page, label: string) {
  await page.goto(`${APP}/gestion/ajustes?seccion=deporte`);
  await page.getByRole("combobox", { name: "Deporte del club" }).selectOption({ label });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: `Deporte guardado: ${label}.` })).toBeVisible();
}

test("basketball: quarters add up to the final score and points come by type", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes?seccion=deporte`);
  await setSport(page, "Baloncesto");

  await page.goto(`${APP}/competicion/nuevo`);
  await page.getByRole("textbox", { name: "Rival" }).fill("CB Teguise");
  await page.getByLabel("Día").fill(iso(-1));
  await page.getByLabel("Hora").fill("18:00");
  await page.getByRole("button", { name: "Crear partido" }).click();
  await expect(page.getByText("Partido creado. Ahora haz la convocatoria.")).toBeVisible();

  await page.getByRole("listitem").filter({ hasText: "Mateo Rey" }).getByLabel("Convocado").check();
  await page.getByRole("button", { name: "Guardar convocatoria" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Convocatoria guardada" })).toBeVisible();

  await page.getByRole("combobox", { name: "Estado" }).selectOption({ label: "Jugado" });
  const quarters: [number, number][] = [
    [20, 14],
    [15, 18],
    [18, 16],
    [18, 16],
  ];
  for (const [i, [a, b]] of quarters.entries()) {
    await page.getByRole("spinbutton", { name: `${i + 1}.º cuarto: nosotros` }).fill(String(a));
    await page.getByRole("spinbutton", { name: `${i + 1}.º cuarto: rival` }).fill(String(b));
  }
  await page.getByRole("spinbutton", { name: "Canastas de 2 de Mateo Rey" }).fill("3");
  await page.getByRole("spinbutton", { name: "Triples de Mateo Rey" }).fill("2");
  await page.getByRole("button", { name: "Guardar resultado" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Resultado y estadísticas guardados." })).toBeVisible();

  await page.reload();
  await expect(page.getByText("71–64")).toBeVisible();
  await expect(page.getByText("20-14 · 15-18 · 18-16 · 18-16")).toBeVisible();
  await expect(page.getByRole("spinbutton", { name: "Triples de Mateo Rey" })).toHaveValue("2");
});

test("athletics: the club sets qualifying standards", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes?seccion=deporte`);
  await setSport(page, "Atletismo");
  await page.goto(`${APP}/competicion/minimas`);
  await page.getByRole("textbox", { name: "Mínima para" }).fill("Campeonato de Canarias");
  await page.getByRole("combobox", { name: "Prueba" }).selectOption({ label: "100 m" });
  await page.getByRole("textbox", { name: "Tiempo" }).fill("13.80");
  await page.getByRole("button", { name: "Añadir mínima" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Mínima guardada." })).toBeVisible();
  await expect(page.getByText("Campeonato de Canarias · 100 m")).toBeVisible();
  await expect(page.getByText("13.80")).toBeVisible();
});

test("padel: the tournaments ranking", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes?seccion=deporte`);
  await setSport(page, "Pádel");
  await page.goto(`${APP}/torneos`);
  await page.getByRole("link", { name: "Ranking" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ranking" })).toBeVisible();
  await page.getByRole("link", { name: "Parejas" }).click();
  await expect(page).toHaveURL(/modo=parejas/);
});
