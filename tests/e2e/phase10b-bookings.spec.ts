import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase 10b in club B (Pádel Sur): the platform switches the bookings
 * module on; the family books a court for tomorrow and sees it; other
 * members see it only as occupied; the club blocks a court and changes
 * the rules; the family cancels.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;
const TZ = "Europe/Madrid";
const local = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const tomorrow = local(new Date(Date.now() + 86_400_000));

test("the plan includes bookings; switching it off and on again sticks", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  await page.getByRole("link", { name: "Pádel Sur" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Reservas de pistas" });
  // Included in the single plan since phase 12: on from the start.
  await expect(row.getByRole("button", { name: "Desactivar" })).toBeVisible();
  // Off and straight back on: the second click must not resend the old
  // value (the button stays disabled until the first change is shown).
  await row.getByRole("button", { name: "Desactivar" }).click();
  await row.getByRole("button", { name: "Activar" }).click();
  await expect(row.getByRole("button", { name: "Desactivar" })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "Reservas de pistas" }).getByRole("button", { name: "Desactivar" })).toBeVisible();
});

test("the family books a court for tomorrow", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/reservas?dia=${tomorrow}`);
  await page.getByRole("link", { name: "Libre: reservar Pista 1 a las 10:00" }).click();
  await page.getByRole("combobox", { name: "Duración" }).selectOption("60");
  await page.getByRole("textbox", { name: "Nota (opcional)" }).fill("Con mi hija");
  await page.getByRole("button", { name: "Reservar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Reserva hecha." })).toBeVisible();
  await expect(page.getByRole("region", { name: "Tus reservas" })).toContainText("Con mi hija");
  await expect(page.getByRole("cell", { name: "Tu reserva" })).toBeVisible();
});

test("the same slot cannot be booked twice, and others see it only as occupied", async ({ page }) => {
  await login(page, USERS.coachA.email, `${APP}/reservas?dia=${tomorrow}`);
  await expect(page.getByRole("link", { name: "Libre: reservar Pista 1 a las 10:00" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "Reservada" }).first()).toBeVisible();
  await expect(page.getByText("Fede Familia")).toHaveCount(0);
  // Going straight to the form for the taken slot is refused by the database.
  const court = await page.getByRole("link", { name: "Libre: reservar Pista 1 a las 11:00" }).getAttribute("href");
  await page.goto((court ?? "").replace("hora=11:00", "hora=10:00"));
  await page.getByRole("button", { name: "Reservar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Esa pista ya está ocupada" })).toBeVisible();
});

test("the club sees who booked, blocks a court and changes the rules", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/reservas?dia=${tomorrow}`);
  await expect(page.getByRole("cell", { name: "Fede Familia" })).toBeVisible();
  await page.getByRole("link", { name: "Libre: reservar Pista 1 a las 12:00" }).click();
  await page.getByRole("combobox", { name: "Tipo" }).selectOption("block");
  await page.getByRole("textbox", { name: "Para qué es" }).fill("Mantenimiento");
  await page.getByRole("combobox", { name: "Duración" }).selectOption("120");
  await page.getByRole("button", { name: "Bloquear" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Reserva hecha." })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Mantenimiento" }).first()).toBeVisible(); // two slots long

  await page.getByRole("link", { name: "Normas de reserva" }).click();
  await page.getByRole("spinbutton", { name: "Anular hasta (horas antes)" }).fill("1");
  await page.getByRole("button", { name: "Guardar normas" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Normas guardadas." })).toBeVisible();
});

test("the family cancels their booking", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/reservas?dia=${tomorrow}`);
  await page.getByRole("region", { name: "Tus reservas" }).getByRole("button", { name: "Anular" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Reserva anulada." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Libre: reservar Pista 1 a las 10:00" })).toBeVisible();
});
