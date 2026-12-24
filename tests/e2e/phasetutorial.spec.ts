import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { USERS, login } from "./fixtures";

const APP = "/club/padel-sur";

/** The tutorial opens by itself once per person, and can be seen again from «Mi cuenta». */
test("the tutorial opens the first time only, and stays in my account", async ({ page }) => {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await db.auth.admin.listUsers();
  if (error) throw error;
  const user = data.users.find((u) => u.email === USERS.adminB.email)!;
  const { error: resetError } = await db.auth.admin.updateUserById(user.id, { user_metadata: { ...user.user_metadata, tutorial_seen: false } });
  if (resetError) throw resetError;

  await login(page, USERS.adminB.email, `${APP}/mi-zona`);
  const tutorial = page.getByRole("dialog");
  await expect(tutorial.getByRole("heading", { name: "Aprende la app probándola" })).toBeVisible();

  // One topic, done for real: the invitation.
  await tutorial.getByRole("button", { name: "Jugadores y familias" }).click();
  await tutorial.getByRole("button", { name: "Saltar" }).click();
  await tutorial.getByRole("button", { name: "Crear invitación" }).click();
  await expect(tutorial.getByRole("status")).toContainText("Caduca a los 7 días");
  await tutorial.getByRole("button", { name: "Siguiente" }).click();

  // The rest can be skipped.
  const end = tutorial.getByRole("button", { name: "Entrar en la app" });
  const skip = tutorial.getByRole("button", { name: "Saltar" });
  await expect(async () => {
    if (await skip.isVisible()) await skip.click();
    await expect(end).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 30_000 });
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/mi-zona"));
  await end.click();
  await expect(tutorial).toBeHidden();
  await saved;

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(tutorial).toBeHidden();

  // No section carries a tutorial of its own.
  await page.goto(`${APP}/avisos`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /tutorial/i })).toHaveCount(0);

  await page.goto("/account");
  await page.getByRole("button", { name: "Ver el tutorial" }).click();
  await expect(tutorial).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tutorial).toBeHidden();
});
