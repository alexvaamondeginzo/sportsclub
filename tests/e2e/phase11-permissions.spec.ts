import { expect, test, type Page } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Phase 11: a sweep of what each role can open in club B (Pádel Sur).
 * Restricted screens answer "not found" (they do not even admit they
 * exist), and the menu never offers them.
 */
const CLUB = "/c/padel-sur";
test.setTimeout(240_000);
const NOT_FOUND = "No encontramos esta página";

async function expectNotFound(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: NOT_FOUND }), path).toBeVisible();
}

const ADMIN_ONLY = [`${CLUB}/members`, `${CLUB}/members/roles`, `${CLUB}/members/activity`, `${CLUB}/settings`, `${CLUB}/treasury`, `${CLUB}/treasury/settings`, `${CLUB}/bookings/settings`, `${CLUB}/tournaments/new`];

test("families only reach their own screens", async ({ page }) => {
  await login(page, USERS.familyB.email, CLUB);
  const menu = page.getByRole("navigation", { name: "Menú del club" });
  for (const label of ["Miembros", "Ajustes del club", "Tesorería", "Jugadores"]) {
    await expect(menu.getByRole("link", { name: label, exact: true })).toHaveCount(0);
  }
  for (const path of [...ADMIN_ONLY, `${CLUB}/players`, `${CLUB}/training/hours`, `${CLUB}/announcements/new`, "/platform"]) {
    await expectNotFound(page, path);
  }
});

test("coaches do not reach admin or treasury screens", async ({ page }) => {
  await login(page, USERS.coachA.email, CLUB);
  const menu = page.getByRole("navigation", { name: "Menú del club" });
  for (const label of ["Miembros", "Ajustes del club", "Tesorería"]) {
    await expect(menu.getByRole("link", { name: label, exact: true })).toHaveCount(0);
  }
  for (const path of [...ADMIN_ONLY, "/platform"]) {
    await expectNotFound(page, path);
  }
});

test("an admin of another club sees nothing of this one", async ({ page }) => {
  await login(page, USERS.adminA.email, "/clubs");
  for (const path of [CLUB, `${CLUB}/players`, `${CLUB}/treasury`, `${CLUB}/members`, "/platform"]) {
    await expectNotFound(page, path);
  }
  await expect(page).not.toHaveTitle(/Pádel Sur/);
});

test("the CSV exports refuse people without access", async ({ page }) => {
  await login(page, USERS.familyB.email, CLUB);
  for (const path of [`${CLUB}/players/export`, `${CLUB}/treasury/export`, `${CLUB}/training/attendance/export`]) {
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
