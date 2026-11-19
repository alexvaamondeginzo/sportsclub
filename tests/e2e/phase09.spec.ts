import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { USERS, login, logout } from "./fixtures";

/**
 * Phase 9 story in club B (Pádel Sur): the admin uploads a logo, which
 * shows in the club's menu; the public page and the sign-in screen wear
 * the club's brand; the installable app has the club's name and icon;
 * and the platform turns on the premium white-label for the club.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
const CLUB = `${APP}/mi-zona`;
const PUBLIC = "/club/padel-sur";

test("the admin uploads the club's logo and it shows in the menu", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/gestion/ajustes`);
  await page.locator("#logo-file").setInputFiles(join(__dirname, "assets", "logo.png"));
  // Either message, so a failure shows what the person would read.
  const message = page.getByRole("status").filter({ hasText: "Logotipo" }).or(page.getByRole("alert").filter({ hasText: /imagen|logotipo|permiso/i }));
  await expect(message).toHaveText("Logotipo guardado.");
  await page.reload();
  const logo = page.getByRole("navigation", { name: "Menú del club" }).locator("img");
  await expect(logo).toBeVisible();
  const src = (await logo.getAttribute("src")) ?? "";
  expect(src).toMatch(/\/storage\/v1\/object\/public\/club-assets\/[0-9a-f-]{36}\/logo-\d+\.png$/);
  const file = await page.request.get(src);
  expect(file.status()).toBe(200);
  expect(file.headers()["content-type"]).toContain("image/png");
});

test("anyone sees the club's public page, and signing in from it wears the club's brand", async ({ page }) => {
  await logout(page);
  await page.goto(PUBLIC);
  await expect(page.getByRole("heading", { level: 1, name: "Pádel Sur" })).toBeVisible();
  await expect(page.getByText("Con SportsClub")).toBeVisible();
  await expect(page).toHaveTitle("Pádel Sur");
  // No member or player data on the public page.
  await expect(page.getByText(/Lucía|Pérez/)).toHaveCount(0);

  await page.getByRole("link", { name: "Entrar" }).first().click();
  await expect(page).toHaveURL(/\/login\?next=%2Fclub%2Fpadel-sur%2Fmi-zona/);
  await expect(page.getByText("Accede a Pádel Sur.")).toBeVisible();
  await expect(page.getByRole("main").locator("img")).toBeVisible();
});

test("the installable app has the club's name and icon", async ({ request }) => {
  const res = await request.get(`${PUBLIC}/manifest.webmanifest`);
  expect(res.status()).toBe(200);
  const manifest = await res.json();
  expect(manifest.name).toBe("Pádel Sur");
  expect(manifest.start_url).toBe(CLUB);
  expect(manifest.display).toBe("standalone");
  const icon = await request.get(manifest.icons[0].src);
  expect(icon.status()).toBe(200);
  expect(icon.headers()["content-type"]).toContain("image/png");
  expect((await request.get("/club/no-existe/manifest.webmanifest")).status()).toBe(404);
});

test("club pages link the club's manifest and icon, for members only", async ({ page }) => {
  await login(page, USERS.adminB.email, CLUB);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", `${PUBLIC}/manifest.webmanifest`);
  await expect(page).toHaveTitle(/Pádel Sur/);
  // Another club's address keeps telling nothing, not even in the tab title.
  await page.goto("/club/club-tenis-norte/mi-zona");
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
  await expect(page).not.toHaveTitle(/Norte/);
});

test("the platform turns on the premium white-label: our brand disappears", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  await page.getByRole("link", { name: "Pádel Sur" }).click();
  await page.getByRole("button", { name: "Quitar «Con SportsClub»" }).click();
  await expect(page.getByRole("button", { name: "Volver a mostrar «Con SportsClub»" })).toBeVisible();
  await logout(page);
  await page.goto(PUBLIC);
  await expect(page.getByRole("heading", { level: 1, name: "Pádel Sur" })).toBeVisible();
  await expect(page.getByText("Con SportsClub")).toHaveCount(0);
});
