import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Phase 12: what must be in place before opening to the public. */
test("the legal pages are public, linked and accessible", async ({ page }) => {
  await page.goto("/login");
  const legal = page.getByRole("navigation", { name: "Textos legales" });
  for (const [link, heading] of [
    ["Privacidad", "Política de privacidad"],
    ["Términos", "Términos de uso"],
    ["Aviso legal", "Aviso legal"],
  ]) {
    await page.goto("/login");
    await legal.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), heading).toEqual([]);
  }
  // CI has no owner details configured: the gap is shown, not hidden.
  await expect(page.getByText("Faltan los datos del titular.")).toBeVisible();
});

test("signing up names the terms and the privacy policy", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("link", { name: "términos de uso" })).toHaveAttribute("href", "/legal/terminos");
  await expect(page.getByRole("link", { name: "política de privacidad" })).toHaveAttribute("href", "/legal/privacidad");
});

test("uptime monitors get a plain yes or no", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  const body = await res.json();
  expect(body.ok).toBe(true);
  expect(JSON.stringify(body)).not.toMatch(/sb_secret|sb_publishable|https?:\/\//);
});
