import { expect, test, type Page } from "@playwright/test";
import { USERS, login, logout } from "./fixtures";
import { brandPalette } from "../../src/core/branding/theme";

/**
 * Phase 4 story, end to end, against real Supabase Auth and Postgres:
 * the platform creates two clubs, their admins join through invitation
 * links, and nobody can see or reach the other club.
 */
test.describe.configure({ mode: "serial" });

const links: Record<string, string> = {};

async function createClub(page: Page, name: string, slug: string, adminEmail: string, sport: string) {
  await page.goto("/platform");
  await page.getByRole("textbox", { name: "Nombre del club" }).fill(name);
  await expect(page.getByRole("textbox", { name: "Dirección" })).toHaveValue(slug); // suggested from the name
  await page.getByRole("textbox", { name: "Correo del primer administrador" }).fill(adminEmail);
  await page.getByRole("combobox", { name: "Deporte" }).selectOption({ label: sport });
  await page.getByRole("button", { name: "Crear club" }).click();
  const link = page.getByRole("textbox", { name: "Enlace de invitación para el primer administrador" });
  await expect(link).toBeVisible();
  return (await link.inputValue()).replace(/^https?:\/\/[^/]+/, "");
}

test("a visitor without session is sent to login from private areas", async ({ page }) => {
  await page.goto("/clubs");
  await expect(page).toHaveURL(/\/login\?next=%2Fclubs/);
  await page.goto("/platform");
  await expect(page).toHaveURL(/\/login\?next=%2Fplatform/);
});

test("wrong password shows a plain message", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(USERS.adminA.email);
  await page.getByLabel("Contraseña").fill("Incorrecta-123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Correo o contraseña incorrectos." })).toBeVisible();
});

test("the platform admin creates two clubs", async ({ page }) => {
  await login(page, USERS.platform.email);
  await expect(page.getByRole("link", { name: /Consola de la plataforma/ })).toBeVisible();
  links.a = await createClub(page, "Club Tenis Norte", "club-tenis-norte", USERS.adminA.email, "Tenis");
  links.b = await createClub(page, "Pádel Sur", "padel-sur", USERS.adminB.email, "Pádel");
  await page.goto("/platform");
  await expect(page.getByRole("link", { name: "Club Tenis Norte" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pádel Sur" })).toBeVisible();
});

test("a club admin cannot open the platform console", async ({ page }) => {
  await login(page, USERS.adminA.email);
  await page.goto("/platform");
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});

test("admin A joins club A through the invitation link", async ({ page }) => {
  await page.goto(links.a);
  await expect(page.getByRole("heading", { name: "Te han invitado a Club Tenis Norte" })).toBeVisible();
  await expect(page.getByText(/ad•+@e2e\.test/)).toBeVisible(); // email masked before sign-in
  await page.getByRole("link", { name: "Ya tengo cuenta" }).click();
  await page.getByLabel("Contraseña").fill("Prueba-e2e-2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Unirme a Club Tenis Norte" }).click();
  await expect(page).toHaveURL(/\/club\/club-tenis-norte\/mi-zona$/);
  await expect(page.getByRole("heading", { level: 1, name: "Club Tenis Norte" })).toBeVisible();
  await expect(page.getByText("Hola, Ana", { exact: true })).toBeVisible();
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Inicio", exact: true })).toBeVisible();
  // One bar with every section; club settings in the account menu.
  await expect(header.getByRole("link", { name: "Equipo", exact: true })).toBeVisible();
  await header.getByRole("button", { name: /Mi cuenta/ }).click();
  await expect(page.getByRole("menuitem", { name: "Ajustes del club" })).toBeVisible();
});

test("an invitation link works only once", async ({ page }) => {
  await page.goto(links.a);
  await expect(page.getByText("Esta invitación ya se ha usado.", { exact: false })).toBeVisible();
});

test("admin A changes the club colours and they apply everywhere", async ({ page }) => {
  await login(page, USERS.adminA.email, "/club/club-tenis-norte/gestion/ajustes");
  await page.getByRole("textbox", { name: "Color principal", exact: true }).fill("#b4232a");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cambios guardados." })).toBeVisible();
  await page.reload();
  const css = (name: string) =>
    page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
  // Adapted to the dark canvas (see src/core/branding/theme.ts): same red, lifted to read on #121212.
  expect(await css("--brand-primary")).toBe(brandPalette({ primary: "#b4232a" }).accent);
  expect(await css("--brand-fill")).toBe(brandPalette({ primary: "#b4232a" }).fill);
});

test("admin A invites a coach, who joins with fewer permissions", async ({ page }) => {
  await login(page, USERS.adminA.email, "/club/club-tenis-norte/gestion/miembros");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(USERS.coachA.email);
  await page.getByRole("combobox", { name: "Rol" }).selectOption("coach");
  await page.getByRole("button", { name: "Invitar" }).click();
  const link = (await page.getByRole("textbox", { name: "Enlace de invitación" }).inputValue()).replace(/^https?:\/\/[^/]+/, "");
  await expect(page.getByText(USERS.coachA.email).first()).toBeVisible(); // pending list
  await logout(page);

  await login(page, USERS.coachA.email, link);
  await page.getByRole("button", { name: "Unirme a Club Tenis Norte" }).click();
  await expect(page).toHaveURL(/\/club\/club-tenis-norte\/mi-zona$/);
  await expect(page.getByRole("banner").getByRole("link", { name: "Equipo", exact: true })).toHaveCount(0);
  await page.getByRole("banner").getByRole("button", { name: /Mi cuenta/ }).click();
  await expect(page.getByRole("menuitem", { name: "Ajustes del club" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.goto("/club/club-tenis-norte/gestion/miembros");
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
  await page.goto("/club/club-tenis-norte/gestion/ajustes");
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});

test("an invitation cannot be used from another account", async ({ page }) => {
  await login(page, USERS.adminA.email, links.b);
  await expect(page.getByText(/la invitación es para ad•+@e2e\.test/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Unirme/ })).toHaveCount(0);
});

test("admin B joins club B and cannot reach club A in any way", async ({ page }) => {
  await login(page, USERS.adminB.email, links.b);
  await page.getByRole("button", { name: "Unirme a Pádel Sur" }).click();
  await expect(page).toHaveURL(/\/club\/padel-sur\/mi-zona$/);

  for (const path of ["/club/club-tenis-norte/mi-zona", "/club/club-tenis-norte/gestion/miembros", "/club/club-tenis-norte/gestion/ajustes"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    await expect(page.getByText("Club Tenis Norte")).toHaveCount(0);
  }
  // A club that does not exist looks exactly the same.
  await page.goto("/club/no-existe/mi-zona");
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});

test("the platform suspends club A and its members lose access", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  await page.getByRole("link", { name: "Club Tenis Norte" }).click();
  await page.getByRole("button", { name: "Suspender" }).click();
  await expect(page.getByRole("button", { name: "Suspender" })).toBeDisabled();
  await logout(page);

  await login(page, USERS.adminA.email, "/clubs");
  await expect(page.getByText("Acceso suspendido temporalmente")).toBeVisible();
  await page.goto("/club/club-tenis-norte/mi-zona");
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
});
