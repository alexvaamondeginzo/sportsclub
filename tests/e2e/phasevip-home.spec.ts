import { expect, test } from "@playwright/test";

/**
 * MAGMA for VIP Clubs: its own page, linked from the home's glass bar. A club leaves its
 * details; empty fields are explained; the request is stored (the e-mail to
 * the team is sent when e-mail is configured). Fictitious data only.
 */
test("a club asks for a made-to-measure website from the home page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Web a medida para tu club" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("a medida");
  const vip = page.getByRole("main");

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
