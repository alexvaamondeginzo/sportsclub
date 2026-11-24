import { expect, test } from "@playwright/test";

/**
 * MAGMA for VIP Clubs: the second half of the public home. A club leaves its
 * details; empty fields are explained; the request is stored (the e-mail to
 * the team is sent when e-mail is configured). Fictitious data only.
 */
test("a club asks for a made-to-measure website from the home page", async ({ page }) => {
  await page.goto("/");
  const vip = page.getByRole("region", { name: /Diferénciate/ });
  await expect(vip.getByRole("heading", { level: 2 })).toContainText("100 % a medida");
  // Quiet at first: the details appear when you go down on that side.
  await vip.getByRole("link", { name: /Baja por aquí/ }).click();

  await vip.getByRole("button", { name: "Quiero que me escribáis" }).click();
  await expect(vip.getByText("Escribe el nombre del club.")).toBeVisible();
  await expect(vip.getByText("Marca la casilla para que podamos escribirte.")).toBeVisible();

  await vip.getByLabel("Nombre del club").fill("CD Prueba E2E");
  await vip.getByLabel("Deporte").fill("Baloncesto");
  await vip.getByLabel("Pueblo o ciudad").fill("Tías");
  await vip.getByLabel("Tu nombre").fill("Eva Prueba");
  await vip.getByLabel("Correo").fill("eva.prueba@e2e.test");
  await vip.getByLabel("WhatsApp").fill("600 000 099");
  await vip.getByRole("checkbox").check();
  await vip.getByRole("button", { name: "Quiero que me escribáis" }).click();
  await expect(vip.getByRole("status")).toContainText("¡Recibido!");
});
