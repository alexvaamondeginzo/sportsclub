import { expect, type Page } from "@playwright/test";

/** Test accounts, created already confirmed by global-setup. Fictitious data only. */
export const PASSWORD = "Prueba-e2e-2026";
export const USERS = {
  platform: { email: "plataforma@e2e.test", name: "Pat Plataforma" },
  adminA: { email: "admin.norte@e2e.test", name: "Ana Norte" },
  coachA: { email: "coach.norte@e2e.test", name: "Carlos Norte" },
  adminB: { email: "admin.sur@e2e.test", name: "Bea Sur" },
  familyB: { email: "familia.sur@e2e.test", name: "Fede Familia" },
  leaver: { email: "baja@e2e.test", name: "Berta Baja" },
  cabildo: { email: "cabildo@e2e.test", name: "Carmen Cabildo" },
  teacher: { email: "profe@e2e.test", name: "Pedro Profe" },
} as const;

export async function login(page: Page, email: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function logout(page: Page) {
  await page.context().clearCookies();
}
