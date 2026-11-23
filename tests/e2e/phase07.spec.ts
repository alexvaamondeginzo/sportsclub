import { expect, test } from "@playwright/test";
import { USERS, login, logout } from "./fixtures";

/**
 * Phase 7 story in club B (Pádel Sur), after phase 6: a venue and court,
 * a weekly schedule for Infantil A that creates its sessions by itself,
 * the family says Lucía won't come, the coach takes attendance and gets
 * the hours, and a closed day cancels the session.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const TZ = "Europe/Madrid";

// Tomorrow in the club's timezone: its session is in the future and inside the family's two-week view.
const local = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const tomorrow = local(new Date(Date.now() + 86_400_000));
const weekday = ((new Date(`${tomorrow}T12:00:00Z`).getUTCDay() + 6) % 7) + 1; // ISO 1..7
const monday = (() => {
  const t = new Date(`${tomorrow}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - (weekday - 1));
  return t.toISOString().slice(0, 10);
})();
let sessionUrl = "";

test("the admin adds a venue and a court", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes/catalog`);
  await page.getByRole("textbox", { name: "Nombre de la sede" }).fill("Polideportivo Sur");
  await page.getByRole("button", { name: "Añadir sede" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Sede «Polideportivo Sur» creada." })).toBeVisible();
  await page.getByRole("textbox", { name: "Nombre de la pista" }).fill("Pista 1");
  await page.getByRole("button", { name: "Añadir pista" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Pista «Pista 1» creada." })).toBeVisible();
});

test("a weekly schedule creates the sessions by itself", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/grupos`);
  await page.getByRole("link", { name: "Infantil A" }).first().click();
  const form = page.getByRole("region", { name: "Horario" });
  await form.getByRole("combobox", { name: "Día" }).last().selectOption(String(weekday));
  await form.getByLabel("Empieza").last().fill("18:00");
  await form.getByLabel("Termina").last().fill("19:30");
  await form.getByRole("combobox", { name: "Pista" }).last().selectOption({ label: "Polideportivo Sur · Pista 1" });
  await form.getByRole("button", { name: "Añadir horario" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Horario creado." })).toBeVisible();

  await page.goto(`${APP}/entrenamientos?semana=${monday}`);
  const link = page.getByRole("link", { name: /18:00.*Infantil A/ });
  await expect(link).toBeVisible();
  sessionUrl = (await link.getAttribute("href")) ?? "";
  expect(sessionUrl).toMatch(/\/entrenamientos\/[0-9a-f-]{36}$/);
});

test("the family says Lucía will not come", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/entrenamientos`);
  await expect(page.getByRole("heading", { name: "Próximos entrenamientos" })).toBeVisible();
  await page.getByRole("button", { name: "Avisar que no va: Lucía" }).first().click();
  await expect(page.getByRole("button", { name: "Sí va: Lucía" }).first()).toBeVisible();
  // Families never see the staff screens.
  await page.goto(`${APP}/entrenamientos/attendance`);
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});

test("the coach sees the answer and takes attendance; hours only count once the session starts", async ({ page }) => {
  await login(page, USERS.coachA.email, sessionUrl);
  await expect(page.getByText("La familia avisó de que no venía")).toBeVisible();
  await page.getByRole("group", { name: "Asistencia de Lucía Pérez" }).getByRole("button", { name: "Justificado" }).click();
  await page.getByRole("button", { name: "Guardar lista" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Lista guardada." })).toBeVisible();

  await page.goto(`${APP}/entrenamientos/hours?mes=${tomorrow.slice(0, 7)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Mis horas" })).toBeVisible();
  // The session is tomorrow: taking the list early credits nothing yet.
  await expect(page.getByText("No hay horas este mes.")).toBeVisible();
});

test("R3: someone comes to try; the coach adds them from the list, on trial and present", async ({ page }) => {
  await login(page, USERS.coachA.email, sessionUrl);
  await page.getByRole("button", { name: "Añadir jugador a prueba" }).click();
  await page.getByRole("textbox", { name: "Nombre" }).fill("Iker");
  await page.getByRole("textbox", { name: "Apellidos" }).fill("Prueba");
  await page.getByRole("button", { name: "Añadir", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Iker está en la lista, a prueba y presente." })).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: "Prueba, Iker" });
  await expect(row.getByText("A prueba")).toBeVisible();
  await expect(page.getByRole("group", { name: "Asistencia de Iker Prueba" }).getByRole("button", { name: "Presente" })).toHaveAttribute("aria-pressed", "true");
});

test("the admin sees attendance and closes the day: the session is cancelled", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/entrenamientos/attendance?desde=${tomorrow}&hasta=${tomorrow}`);
  await expect(page.getByRole("row").filter({ hasText: "Pérez, Lucía" })).toBeVisible();
  const csv = await page.request.get(`${APP}/entrenamientos/attendance/export?desde=${tomorrow}&hasta=${tomorrow}`);
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain("Pérez, Lucía");

  await page.goto(`${APP}/entrenamientos/calendar`);
  await page.getByLabel("Desde").fill(tomorrow);
  await page.getByRole("textbox", { name: "Motivo" }).fill("Fiesta local");
  await page.getByRole("button", { name: "Añadir", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado." })).toBeVisible();

  await page.goto(`${APP}/entrenamientos?semana=${monday}`);
  await expect(page.getByText("Cancelada: Fiesta local")).toBeVisible();
  await logout(page);

  // The cancelled session no longer counts as worked hours.
  await login(page, USERS.coachA.email, `${APP}/entrenamientos/hours?mes=${tomorrow.slice(0, 7)}`);
  await expect(page.getByText("No hay horas este mes.")).toBeVisible();
});
