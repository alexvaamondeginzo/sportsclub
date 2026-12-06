import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

test.describe("Seguridad de la cuenta", () => {
  test("las cuentas de los clubes no ven la verificación en dos pasos", async ({ page }) => {
    // Only the platform console asks for the second step (the platform
    // account signs in with its code in every other spec).
    await login(page, USERS.secure.email);
    await page.goto("/account");
    await expect(page.getByRole("heading", { level: 1, name: "Mi cuenta" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Verificación en dos pasos" })).toHaveCount(0);
    await page.goto("/account/seguridad");
    await expect(page).toHaveURL(/\/account$/);
  });

  test("el aviso de sesión cerrada por inactividad se explica", async ({ page }) => {
    await page.goto("/login?motivo=inactividad");
    await expect(page.getByText("hemos cerrado tu sesión para proteger tus datos")).toBeVisible();
  });

  test("security.txt publica el contacto", async ({ request }) => {
    const res = await request.get("/.well-known/security.txt");
    expect(res.ok()).toBeTruthy();
    expect(await res.text()).toContain("Contact: mailto:");
  });
});
