import { expect, type Page } from "@playwright/test";
import { readTotpSecret, totp } from "./totp";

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
  secure: { email: "segura@e2e.test", name: "Sara Segura" },
} as const;

export async function login(page: Page, email: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  if (email === USERS.platform.email) {
    // Second step: the code from the authenticator app.
    await expect(page).toHaveURL(/\/login\/codigo/);
    await page.getByLabel("Código de 6 cifras").fill(totp(readTotpSecret()));
    await page.getByRole("button", { name: "Entrar" }).click();
  }
  // A cold server can take a few seconds on the first sign-in.
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
}

export async function logout(page: Page) {
  await page.context().clearCookies();
}
