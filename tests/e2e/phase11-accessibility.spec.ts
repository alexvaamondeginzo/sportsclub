import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { USERS, login, logout } from "./fixtures";

/**
 * Phase 11: automatic accessibility review (axe, WCAG 2.1 A and AA) of
 * the main screens on every push. Serious and critical problems fail
 * the build; the rest are printed so they can be looked at.
 */
const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;
test.setTimeout(240_000);

async function audit(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const blocking = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  for (const v of result.violations.filter((x) => !blocking.includes(x))) console.log(`[axe] ${path} ${v.impact} ${v.id}`);
  expect(
    blocking.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`),
    path,
  ).toEqual([]);
}

test("public screens", async ({ page }) => {
  for (const path of ["/login", "/signup", "/club/padel-sur"]) await audit(page, path);
});

test("the club as its admin", async ({ page }) => {
  await login(page, USERS.adminB.email, CLUB);
  for (const path of [
    CLUB,
    `${APP}/gestion/jugadores`,
    `${APP}/gestion/grupos`,
    `${APP}/entrenamientos`,
    `${APP}/entrenamientos/attendance`,
    `${APP}/pagos`,
    `${APP}/pagos/charges`,
    `${APP}/avisos`,
    `${APP}/avisos/new`,
    `${APP}/reservas`,
    `${APP}/torneos`,
    `${APP}/gestion/miembros`,
    `${APP}/gestion/ajustes`,
    "/account",
  ]) {
    await audit(page, path);
  }
});

test("the club as a family", async ({ page }) => {
  await logout(page);
  await login(page, USERS.familyB.email, CLUB);
  for (const path of [CLUB, `${APP}/entrenamientos`, `${APP}/avisos`, `${APP}/reservas`, `${APP}/torneos`, "/account"]) {
    await audit(page, path);
  }
});
