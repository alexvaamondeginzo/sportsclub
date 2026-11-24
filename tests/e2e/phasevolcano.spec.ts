import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Volcano, the assistant: a button at the top left of every club bar (and
 * of the platform console) that opens the chat from the side. CI has no
 * AI Gateway key, so the chat explains it is not connected yet; the
 * endpoint refuses anyone without a session.
 */
const APP = "/club/padel-sur";

test("a family opens Volcano from the top bar and sees questions for them", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/mi-zona`);
  const open = page.getByRole("button", { name: "Abrir Volcano, el asistente" });
  await expect(open).toBeVisible();
  await open.click();

  const panel = page.getByRole("dialog", { name: "Volcano" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("Tu asistente en", { exact: false })).toBeVisible();
  await expect(panel.getByText("Volcano se está terminando de conectar", { exact: false })).toBeVisible();

  // A suggested question goes to the server, which answers that Volcano is not connected in CI.
  await panel.getByRole("button", { name: /próximo entrenamiento|torneo abierto|cuota pendiente/ }).first().click();
  await expect(panel.getByRole("alert")).toContainText("todavía no está conectado");

  // Saved conversations are only the person's own, with how long they are kept.
  await panel.getByRole("button", { name: "Conversaciones guardadas" }).click();
  await expect(panel.getByText("Se guardan 30 días", { exact: false })).toBeVisible();
  await panel.getByRole("button", { name: "Cerrar Volcano" }).click();
  await expect(panel).toBeHidden();
});

test("the endpoint refuses requests without a session or from other sites", async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: "http://localhost:3000" });
  const body = { club: "padel-sur", chatId: "6f1c2b3a-1234-4abc-9def-0123456789ab", messageId: "m1", text: "¿Cuánto debe Bruno?" };
  const anonymous = await api.post("/api/volcano", { data: body });
  expect(anonymous.status()).toBe(401);
  const foreign = await api.post("/api/volcano", { data: body, headers: { origin: "https://evil.example" } });
  expect(foreign.status()).toBe(403);
  await api.dispose();
});

test("the platform console has its own Volcano", async ({ page }) => {
  await login(page, USERS.platform.email, "/platform");
  await page.getByRole("button", { name: "Abrir Volcano, el asistente" }).click();
  const panel = page.getByRole("dialog", { name: "Volcano" });
  await expect(panel.getByText("Tu asistente en MAGMA")).toBeVisible();
  await expect(panel.getByRole("button", { name: "¿Cuántos clubes hay y en qué estado están?" })).toBeVisible();
});
