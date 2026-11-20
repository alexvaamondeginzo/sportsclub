import { expect, test } from "@playwright/test";
import { USERS, login, logout } from "./fixtures";

/**
 * Phase 5 story, after phase 4 (club A is suspended by then, so it runs
 * in club B, Pádel Sur): an admin invites a coach, renews the link,
 * changes roles and permissions, suspends, reactivates and removes the
 * coach, and every change shows up in the activity log.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;
let link = "";

test("an admin invites a coach and renews the link; only the new one works", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/miembros`);
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(USERS.coachA.email);
  await page.getByRole("combobox", { name: "Rol" }).selectOption("coach");
  await page.getByRole("button", { name: "Invitar" }).click();
  const first = (await page.getByRole("textbox", { name: "Enlace de invitación" }).inputValue()).replace(/^https?:\/\/[^/]+/, "");

  await page.reload();
  await page.getByRole("button", { name: "Nuevo enlace" }).click();
  await expect(page.getByRole("status").filter({ hasText: "El anterior ya no funciona." })).toBeVisible();
  link = (await page.getByRole("textbox", { name: `Enlace nuevo para ${USERS.coachA.email}` }).inputValue()).replace(
    /^https?:\/\/[^/]+/,
    "",
  );
  expect(link).not.toBe(first);

  await page.goto(first);
  await expect(page.getByText("Esta invitación se ha anulado.", { exact: false })).toBeVisible();
});

test("the coach joins with the new link", async ({ page }) => {
  await login(page, USERS.coachA.email, link);
  await page.getByRole("button", { name: "Unirme a Pádel Sur" }).click();
  await expect(page).toHaveURL(new RegExp(`${CLUB}$`));
});

test("the admin adds a second role and cannot edit their own", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/miembros`);
  await page.getByRole("table").getByRole("link", { name: USERS.coachA.name }).click();
  await expect(page.getByRole("heading", { level: 1, name: USERS.coachA.name })).toBeVisible();
  await page.getByRole("checkbox", { name: /Entrenador asistente/ }).check();
  await page.getByRole("button", { name: "Guardar roles" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Roles guardados." })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: /Entrenador asistente/ })).toBeChecked();

  await page.goto(`${APP}/gestion/miembros`);
  await page.getByRole("table").getByRole("link", { name: new RegExp(USERS.adminB.name) }).click();
  await expect(page.getByText("Esta es tu propia ficha.", { exact: false })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Administrador/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Suspender acceso" })).toHaveCount(0);
});

test("the admin customises what coaches can do", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/miembros/roles`);
  const sw = page.getByRole("switch", { name: "Entrenador: Ver recibos y pagos de todos" });
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(page.getByRole("switch", { name: "Entrenador: Ver recibos y pagos de todos" })).toHaveAttribute("aria-checked", "true");
  // Admin-only permissions are not switches at all.
  await expect(page.getByRole("switch", { name: /Invitar, cambiar roles/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Restablecer entrenador", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Permisos restablecidos" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Entrenador: Ver recibos y pagos de todos" })).toHaveAttribute("aria-checked", "false");
});

test("a suspended member loses access until reactivated", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/miembros`);
  await page.getByRole("table").getByRole("link", { name: USERS.coachA.name }).click();
  await page.getByRole("button", { name: "Suspender acceso" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Acceso suspendido." })).toBeVisible();
  const detail = page.url();
  await logout(page);

  await login(page, USERS.coachA.email, CLUB);
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
  await logout(page);

  await login(page, USERS.adminB.email, detail.replace(/^https?:\/\/[^/]+/, ""));
  await page.getByRole("button", { name: "Reactivar acceso" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Acceso reactivado." })).toBeVisible();
  await logout(page);

  await login(page, USERS.coachA.email, CLUB);
  await expect(page.getByRole("heading", { level: 1, name: "Pádel Sur" })).toBeVisible();
});

test("removing asks first, and every change is in the activity log", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/miembros`);
  await page.getByRole("table").getByRole("link", { name: USERS.coachA.name }).click();
  await page.getByRole("button", { name: "Quitar del club" }).click();
  await expect(page.getByText(`¿Quitar a ${USERS.coachA.name} del club?`)).toBeVisible();
  await page.getByRole("button", { name: "Sí, quitar del club" }).click();
  await expect(page).toHaveURL(new RegExp(`${APP}/gestion/miembros\\?removed=1`));
  await expect(page.getByRole("link", { name: USERS.coachA.name })).toHaveCount(0);

  await page.goto(`${APP}/gestion/miembros/activity`);
  for (const text of [
    `dio el rol de entrenador asistente a ${USERS.coachA.name}`,
    `suspendió el acceso de ${USERS.coachA.name}`,
    `reactivó el acceso de ${USERS.coachA.name}`,
    `quitó el rol de entrenador a ${USERS.coachA.name}`,
    "permitió a Entrenador: «ver recibos y pagos de todos»",
  ]) {
    await expect(page.getByText(text).first()).toBeVisible();
  }
  await logout(page);

  await login(page, USERS.coachA.email, CLUB);
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});

test("my account: name, password check and the last admin cannot leave", async ({ page }) => {
  await login(page, USERS.adminB.email, "/account");
  await page.getByRole("textbox", { name: "Nombre y apellidos" }).fill("Bea Sur Gómez");
  await page.getByRole("button", { name: "Guardar nombre" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Nombre guardado." })).toBeVisible();

  await page.getByLabel("Contraseña actual").fill("No-es-la-buena-1");
  await page.getByLabel("Contraseña nueva", { exact: true }).fill("Otra-clave-2026");
  await page.getByLabel("Repite la contraseña nueva").fill("Otra-clave-2026");
  await page.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "La contraseña actual no es correcta." })).toBeVisible();

  await page.getByRole("button", { name: "Salir del club" }).click();
  await page.getByRole("button", { name: "Sí, salir" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Eres el único administrador." })).toBeVisible();
});
