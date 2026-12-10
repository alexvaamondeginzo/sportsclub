import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Without signal, in club B (Pádel Sur): the coach takes attendance with
 * the phone offline, the list waits on the phone and goes out by itself
 * when the connection is back; a mark made later by someone else wins and
 * the coach is told. Then a match noted live without signal.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const TZ = "Europe/Madrid";
const local = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
// Infantil A trains on tomorrow's weekday at 18:00 (phase 7); a week later the session is still to come.
const day = local(new Date(Date.now() + 8 * 86_400_000));
const weekday = ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
const monday = (() => {
  const t = new Date(`${day}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - (weekday - 1));
  return t.toISOString().slice(0, 10);
})();
const iso = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
let sessionUrl = "";

test("attendance taken without signal is sent when the connection comes back", async ({ page, context }) => {
  await login(page, USERS.coachA.email, `${APP}/entrenamientos?semana=${monday}`);
  const link = page.getByRole("link", { name: /18:00.*Infantil A/ });
  sessionUrl = (await link.getAttribute("href")) ?? "";
  await link.click();
  const lucia = page.getByRole("group", { name: "Asistencia de Lucía Pérez" });
  await expect(lucia).toBeVisible();

  await context.setOffline(true);
  await lucia.getByRole("button", { name: "Tarde" }).click();
  await page.getByRole("button", { name: /Guardar (lista|cambios)/ }).click();
  await expect(page.getByText(/Sin conexión: la lista queda guardada en el móvil/)).toBeVisible();
  await expect(page.getByText(/Sin conexión · 1 cambio guardado en el móvil/)).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText(/cambio guardado en el móvil|cambios? pendientes? de enviar/)).toHaveCount(0, { timeout: 30_000 });
  await page.reload();
  await expect(page.getByRole("group", { name: "Asistencia de Lucía Pérez" }).getByRole("button", { name: "Tarde" })).toHaveAttribute("aria-pressed", "true");
});

test("if someone else marked the player later, their mark stays and the coach is told", async ({ page, context, browser }) => {
  await login(page, USERS.coachA.email, sessionUrl);
  const lucia = page.getByRole("group", { name: "Asistencia de Lucía Pérez" });
  await context.setOffline(true);
  await lucia.getByRole("button", { name: "Ausente" }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText(/Sin conexión · 1 cambio guardado en el móvil/)).toBeVisible();

  // Meanwhile, with signal, the admin marks Lucía as present.
  const other = await browser.newContext();
  const admin = await other.newPage();
  await login(admin, USERS.adminB.email, sessionUrl);
  await admin.getByRole("group", { name: "Asistencia de Lucía Pérez" }).getByRole("button", { name: "Presente" }).click();
  await admin.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(admin.getByRole("status").filter({ hasText: "Lista guardada." })).toBeVisible();
  await other.close();

  await context.setOffline(false);
  await expect(page.getByText(/Otra persona cambió después a Lucía Pérez: se queda su marca\./)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Entendido" }).click();
  await page.reload();
  await expect(page.getByRole("group", { name: "Asistencia de Lucía Pérez" }).getByRole("button", { name: "Presente" })).toHaveAttribute("aria-pressed", "true");
});

test("a goal noted live without signal counts at once and is sent later", async ({ page, context }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes?seccion=deporte`);
  await page.getByRole("combobox", { name: "Deporte del club" }).selectOption({ label: "Fútbol" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Fútbol." })).toBeVisible();

  await page.goto(`${APP}/competicion/nuevo`);
  await page.getByRole("textbox", { name: "Rival" }).fill("CD Sin Cobertura");
  await page.getByLabel("Día").fill(iso(0));
  await page.getByLabel("Hora").fill("11:00");
  await page.getByRole("button", { name: "Crear partido" }).click();
  await expect(page.getByText("Partido creado. Ahora haz la convocatoria.")).toBeVisible();
  await page.getByRole("link", { name: "Llevar el partido en directo" }).click();
  await page.getByRole("button", { name: "Empezar el directo" }).click();
  await expect(page.getByText(/En directo · minuto/)).toBeVisible();

  await context.setOffline(true);
  await page.getByRole("button", { name: "Gol del rival" }).click();
  await expect(page.getByText("Sin conexión: apuntado en el móvil. Se enviará solo.")).toBeVisible();
  await expect(page.getByText(/^Gol del rival · min \d+$/)).toBeVisible();
  await expect(page.getByText("0–1", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Terminar partido" })).toBeDisabled();

  await context.setOffline(false);
  await expect(page.getByText("En el móvil, pendiente de enviar")).toHaveCount(0, { timeout: 30_000 });
  await expect(page.getByText(/Gol · CD Sin Cobertura/)).toBeVisible();
  await expect(page.getByText("0–1", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Terminar partido" })).toBeEnabled();

  await page.goto(`${APP}/gestion/ajustes?seccion=deporte`);
  await page.getByRole("combobox", { name: "Deporte del club" }).selectOption({ label: "Pádel" });
  await page.getByRole("button", { name: "Guardar deporte" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Deporte guardado: Pádel." })).toBeVisible();
});
