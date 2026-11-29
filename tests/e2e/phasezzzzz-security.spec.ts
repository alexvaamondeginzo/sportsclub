import { expect, test } from "@playwright/test";
import { PASSWORD, USERS, login, logout } from "./fixtures";
import { totp } from "./totp";

test.describe("Seguridad de la cuenta", () => {
  test("la verificación en dos pasos se activa, se pide al entrar y se puede quitar", async ({ page }) => {
    test.setTimeout(90_000);
    await login(page, USERS.secure.email);
    await page.goto("/account/seguridad");
    await page.getByRole("button", { name: "Activar la verificación en dos pasos" }).click();
    const secret = (await page.getByTestId("totp-secret").textContent())?.trim() ?? "";
    expect(secret).toMatch(/^[A-Z2-7]+=*$/);
    const firstCode = totp(secret);
    await page.getByLabel("Código de 6 cifras").fill(firstCode);
    await page.getByRole("button", { name: "Confirmar y activar" }).click();
    await expect(page.getByText("Verificación en dos pasos activada")).toBeVisible();

    // Next sign-in: password, then the code.
    await logout(page);
    await page.goto("/login?next=/account");
    await page.getByRole("textbox", { name: "Correo electrónico" }).fill(USERS.secure.email);
    await page.getByLabel("Contraseña").fill(PASSWORD);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/login\/codigo/);

    // Without the code the private areas stay closed.
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\/codigo/);

    await page.getByLabel("Código de 6 cifras").fill("000000" === totp(secret) ? "111111" : "000000");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "no es correcto" })).toBeVisible();

    // A code is only good once: if the window has not moved on yet, wait for the next one.
    await expect.poll(() => totp(secret), { timeout: 35_000, intervals: [1000] }).not.toBe(firstCode);
    await page.getByLabel("Código de 6 cifras").fill(totp(secret));
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/account$/);

    await page.goto("/account/seguridad");
    await page.getByRole("button", { name: "Quitar la verificación en dos pasos" }).click();
    await page.getByRole("button", { name: "Sí, quitarla" }).click();
    await expect(page.getByText("Verificación en dos pasos desactivada")).toBeVisible();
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
