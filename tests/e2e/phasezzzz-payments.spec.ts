import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/** Online payments: without MAGMA's Stripe keys nothing can be charged, and the webhook refuses unsigned calls. */
const APP = "/club/padel-sur";

test("the board sees online payments as pending until MAGMA sets up Stripe", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/pagos`);
  await page.getByRole("link", { name: "Cobro online" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cobro online" })).toBeVisible();
  await expect(page.getByText("El cobro online se está terminando de activar en MAGMA.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Conectar con Stripe" })).toHaveCount(0);
});

test("the Stripe webhook refuses calls without a valid signature", async ({ request }) => {
  const res = await request.post("/api/stripe/webhook", { data: { type: "checkout.session.completed" } });
  expect(res.status()).toBe(400);
});
