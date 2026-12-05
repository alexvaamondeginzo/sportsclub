import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

/**
 * Team photos in club B (Pádel Sur), after phase 6 (Lucía is in «Infantil A»
 * and her family accepted the image rights): the admin makes an album,
 * uploads a photo and a video link and tags Lucía; the family asks to take
 * the photo down and it disappears; the admin reviews the request.
 */
test.describe.configure({ mode: "serial" });

const APP = "/club/padel-sur";
// A tiny PNG: the browser turns it into WebP before uploading.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==", "base64");
let albumUrl = "";

test("the admin makes an album with a photo and a video", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/fotos`);
  await page.getByText("Nuevo álbum").click();
  await page.getByRole("textbox", { name: "Título" }).fill("Torneo de Navidad");
  await page.getByRole("combobox", { name: "Equipo" }).selectOption({ label: "Infantil A" });
  await page.getByRole("button", { name: "Crear álbum" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Torneo de Navidad" })).toBeVisible();
  albumUrl = page.url().replace(/^https?:\/\/[^/]+/, "");

  await page.getByLabel("Fotos para el álbum").setInputFiles({ name: "gol.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("status").filter({ hasText: "Foto subida." })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Foto 1" })).toBeVisible();

  await page.getByRole("textbox", { name: "Enlace del vídeo" }).fill("http://youtu.be/abc");
  await page.getByRole("button", { name: "Añadir vídeo" }).click();
  await expect(page.getByText(/empiece por https:\/\//)).toBeVisible();
  await page.getByRole("textbox", { name: "Enlace del vídeo" }).fill("https://youtu.be/abc123");
  await page.getByRole("textbox", { name: "Título" }).last().fill("Resumen del torneo");
  await page.getByRole("button", { name: "Añadir vídeo" }).click();
  await expect(page.getByRole("link", { name: /Resumen del torneo.*En YouTube/ })).toBeVisible();
});

test("the admin tags Lucía, who has the image consent", async ({ page }) => {
  await login(page, USERS.adminB.email, albumUrl);
  await page.getByRole("link", { name: "Foto 1" }).click();
  await expect(page.getByRole("region", { name: "Foto" })).toBeVisible();
  await page.getByRole("checkbox", { name: /Lucía Pérez/ }).check();
  await page.getByRole("button", { name: "Guardar etiquetas" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Etiquetas guardadas." })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Salen: Lucía Pérez/)).toBeVisible();
});

test("the family sees the album and asks to take the photo down", async ({ page }) => {
  await login(page, USERS.familyB.email, `${APP}/fotos`);
  await page.getByRole("link", { name: /Torneo de Navidad/ }).click();
  await page.getByRole("link", { name: "Foto 1" }).click();
  await expect(page.getByText(/Salen: Lucía Pérez/)).toBeVisible();
  await page.getByText("¿Sale tu hijo o hija y prefieres que no?").click();
  await page.getByRole("textbox", { name: "Motivo" }).fill("Preferimos que no salga");
  await page.getByRole("button", { name: "Pedir que se retire" }).click();
  await expect(page.getByRole("status").filter({ hasText: "la foto ya no se ve" })).toBeVisible();
  await expect(page.getByText("Este álbum todavía no tiene fotos.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Resumen del torneo/ })).toBeVisible();
});

test("the admin reviews the request and shows the photo again", async ({ page }) => {
  await login(page, USERS.adminB.email, `${APP}/fotos`);
  const queue = page.getByRole("region", { name: /Peticiones de retirada/ });
  await queue.getByRole("link", { name: /Lucía Pérez · Torneo de Navidad/ }).click();
  await expect(page.getByText("Oculta: una familia ha pedido que se retire.")).toBeVisible();
  await page.getByRole("button", { name: "Volver a mostrarla" }).click();
  await expect(page.getByText("Oculta: una familia ha pedido que se retire.")).toHaveCount(0);
  await page.goto(`${APP}/fotos`);
  await expect(page.getByRole("region", { name: /Peticiones de retirada/ })).toHaveCount(0);
});
