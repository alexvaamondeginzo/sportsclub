import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * A club signs itself up: the platform sets the price and the trial, a
 * person with an account creates their club at /alta, becomes its admin,
 * lands on the getting-started guide and sees the trial on the
 * subscription page. Then the platform moves it to an institution.
 */
test.describe.configure({ mode: "serial" });

test("the platform sets the price and the free trial", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  const pricing = page.getByRole("region", { name: "Precio y alta directa" });
  await pricing.getByRole("textbox", { name: /Precio al mes/ }).fill("39");
  await pricing.getByRole("spinbutton", { name: "Días de prueba gratis" }).fill("30");
  await pricing.getByRole("checkbox", { name: /Alta directa abierta/ }).check();
  await pricing.getByRole("button", { name: "Guardar precio y prueba" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Guardado." })).toBeVisible();
});

test("a club signs itself up and lands on the guide", async ({ page }) => {
  await page.goto("/alta");
  await expect(page.getByText(/Gratis durante 30 días, sin tarjeta\. Después, 39,00\s€ al mes/)).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Crear cuenta" })).toBeVisible();

  await login(page, USERS.cabildo.email, "/alta");
  await page.getByRole("textbox", { name: "Nombre del club" }).fill("CD Alta Directa");
  await expect(page.getByRole("textbox", { name: /Dirección del club/ })).toHaveValue("cd-alta-directa");
  await page.getByRole("combobox", { name: "Deporte" }).selectOption({ label: "Fútbol" });
  await page.getByRole("button", { name: "Crear mi club" }).click();
  await expect(page.getByText("Tienes que aceptar las condiciones.")).toBeVisible();

  await page.getByRole("checkbox", { name: /Acepto las condiciones/ }).check();
  await page.getByRole("textbox", { name: /Dirección del club/ }).fill("padel-sur");
  await page.getByRole("button", { name: "Crear mi club" }).click();
  await expect(page.getByText("Esa dirección ya la usa otro club. Prueba con otra.")).toBeVisible();

  await page.getByRole("textbox", { name: /Dirección del club/ }).fill("cd-alta-directa");
  await page.getByRole("button", { name: "Crear mi club" }).click();
  await expect(page).toHaveURL(/\/club\/cd-alta-directa\/gestion\/empezar\?bienvenida=1$/);
  await expect(page.getByRole("heading", { level: 1, name: "¡CD Alta Directa ya está en MAGMA!" })).toBeVisible();
  await expect(page.getByText(/Llevas 0 de \d+/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Mete a los jugadores/ })).toBeVisible();

  await page.goto("/club/cd-alta-directa/mi-zona");
  await expect(page.getByRole("link", { name: /Primeros pasos/ })).toBeVisible();

  await page.goto("/club/cd-alta-directa/gestion/suscripcion");
  await expect(page.getByText("Prueba gratis", { exact: true })).toBeVisible();
  await expect(page.getByText(/39,00\s€ al mes con IVA/)).toBeVisible();
});

test("the platform moves the club to an institution: it no longer pays by card", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  await page.getByRole("link", { name: "CD Alta Directa" }).click();
  const billing = page.getByRole("region", { name: "Forma de pago" });
  await expect(billing).toContainText("Paga el club con tarjeta");
  await billing.getByRole("combobox", { name: "Quién paga" }).selectOption("institution");
  await billing.getByRole("button", { name: "Guardar forma de pago" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Forma de pago guardada." })).toBeVisible();

  await login(page, USERS.cabildo.email, "/club/cd-alta-directa/gestion/suscripcion");
  await expect(page.getByText(/lo paga una institución/)).toBeVisible();
});
