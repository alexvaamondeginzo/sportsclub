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
  const tutorial = page.getByRole("dialog", { name: "Cómo funciona la app" });
  await expect(tutorial).toBeVisible();
  while (await tutorial.getByRole("button", { name: "Siguiente" }).count()) await tutorial.getByRole("button", { name: "Siguiente" }).click();
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/mi-zona"));
  await tutorial.getByRole("button", { name: "Terminar" }).click();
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
