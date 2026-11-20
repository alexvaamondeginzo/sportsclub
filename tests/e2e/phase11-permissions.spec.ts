import { expect, test, type Page } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase 11: a sweep of what each role can open in club B (Pádel Sur).
 * Restricted screens answer "not found" (they do not even admit they
 * exist), and the menu never offers them.
 */
const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;
test.setTimeout(240_000);
const NOT_FOUND = "No encontramos esta página";

async function expectNotFound(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: NOT_FOUND }), path).toBeVisible();
}

const ADMIN_ONLY = [`${APP}/gestion/miembros`, `${APP}/gestion/miembros/roles`, `${APP}/gestion/miembros/activity`, `${APP}/gestion/ajustes`, `${APP}/pagos`, `${APP}/pagos/settings`, `${APP}/reservas/settings`, `${APP}/torneos/new`];

test("families only reach their own screens", async ({ page }) => {
  await login(page, USERS.familyB.email, CLUB);
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Mi zona", exact: true })).toBeVisible();
  for (const label of ["Gestión", "Miembros", "Ajustes del club", "Pagos", "Jugadores"]) {
    await expect(header.getByRole("link", { name: label, exact: true })).toHaveCount(0);
  }
  // /pagos shows families their own payments («Mis pagos»), so it is not in this list for them.
  for (const path of [...ADMIN_ONLY.filter((p) => p !== `${APP}/pagos`), `${APP}/gestion/jugadores`, `${APP}/entrenamientos/hours`, `${APP}/avisos/new`, "/platform"]) {
    await expectNotFound(page, path);
  }
});

test("coaches do not reach admin or treasury screens", async ({ page }) => {
  await login(page, USERS.coachA.email, CLUB);
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Pagos", exact: true })).toHaveCount(0);
  // Coaches have «Gestión» for players and groups, but not members or club settings.
  await header.getByRole("link", { name: "Gestión", exact: true }).click();
  await expect(header.getByRole("link", { name: "Jugadores", exact: true })).toBeVisible();
  for (const label of ["Miembros", "Ajustes del club"]) {
    await expect(header.getByRole("link", { name: label, exact: true })).toHaveCount(0);
  }
  for (const path of [...ADMIN_ONLY, "/platform"]) {
    await expectNotFound(page, path);
  }
});

test("an admin of another club sees nothing of this one", async ({ page }) => {
  await login(page, USERS.adminA.email, "/clubs");
  for (const path of [CLUB, `${APP}/gestion/jugadores`, `${APP}/pagos`, `${APP}/gestion/miembros`, "/platform"]) {
    await expectNotFound(page, path);
  }
  await expect(page).not.toHaveTitle(/Pádel Sur/);
});

test("the CSV exports refuse people without access", async ({ page }) => {
  await login(page, USERS.familyB.email, CLUB);
  for (const path of [`${APP}/gestion/jugadores/export`, `${APP}/pagos/export`, `${APP}/entrenamientos/attendance/export`]) {
    const res = await page.request.get(path);
    expect(res.status(), path).toBe(404);
  }
});

test("security headers are sent", async ({ page }) => {
  const res = await page.request.get("/login");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["cross-origin-opener-policy"]).toBe("same-origin");
});

test("after login, outside links are never followed", async ({ page }) => {
  await login(page, USERS.familyB.email, "/.//example.com");
  await expect(page).toHaveURL(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//);
});
