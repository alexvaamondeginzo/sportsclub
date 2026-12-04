import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * The club shop in club B (Pádel Sur): the admin puts a shirt on sale, the
 * family orders one for Lucía (it becomes a charge), and the admin sees
 * what to ask the supplier.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";

test("the admin puts a shirt on sale", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/tienda`);
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Poner a la venta" }) });
  await form.getByRole("textbox", { name: "Prenda" }).fill("Camiseta oficial");
  await form.getByRole("textbox", { name: "Precio (€)" }).fill("25");
  await form.getByRole("textbox", { name: /Tallas/ }).fill("8, 10, 12, S, M");
  await form.getByRole("checkbox", { name: /personalizar/ }).check();
  await form.getByRole("button", { name: "Poner a la venta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "«Camiseta oficial» ya está a la venta." })).toBeVisible();
});

test("the family orders one for Lucía and it becomes a charge", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/tienda`);
  await page.getByRole("button", { name: "Pedir Camiseta oficial" }).click();
  const order = page.getByRole("form", { name: "Pedir Camiseta oficial" });
  await order.getByRole("combobox", { name: "Talla" }).selectOption("10");
  await order.getByRole("textbox", { name: "Nombre y dorsal" }).fill("LUCÍA 7");
  await order.getByRole("button", { name: "Hacer pedido" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Pedido hecho." })).toBeVisible();
  await page.reload();
  const orders = page.getByRole("region", { name: /Tus pedidos/ });
  await expect(orders.getByText("Camiseta oficial · talla 10")).toBeVisible();
  await page.goto(`${APP}/mi-zona`);
  await expect(page.getByText("Camiseta oficial · talla 10").first()).toBeVisible();
});

test("the admin sees what to ask the supplier", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/tienda`);
  const supplier = page.getByRole("region", { name: /Para el proveedor/ });
  await expect(supplier.getByRole("row").filter({ hasText: "LUCÍA 7" })).toContainText("10");
  const orders = page.getByRole("region", { name: /Pedidos en curso/ });
  await orders.getByRole("button", { name: /encargado al proveedor/ }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "Estado guardado." })).toBeVisible();
  await page.reload();
  await expect(page.getByText("No hay pedidos nuevos por encargar.")).toBeVisible();
});
