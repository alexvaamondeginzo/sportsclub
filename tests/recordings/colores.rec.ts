import { test } from "@playwright/test";
import { Camera, signIn } from "./camera";
import { DEMO, OTHER_CLUBS } from "./demo";

/**
 * Takes for video 4 («Tu club, tus colores»): the home page of each demo
 * club down to the line in its sport's words («En el campo / la pista / la
 * piscina hoy»), and the club settings where the colour, crest and cover
 * photo are changed (the colour is typed, never saved).
 */
test.setTimeout(360_000);

const CLUBS = [{ slug: DEMO.slug, email: DEMO.admin.email }, ...OTHER_CLUBS.map((o) => ({ slug: o.slug, email: o.admin.email }))];

for (const c of CLUBS) {
  test(`inicio ${c.slug}`, async ({ browser }) => {
    const { ctx, page } = await signIn(browser, c.email);
    const cam = new Camera(page, `club-${c.slug}`);
    await cam.go(`/club/${c.slug}/mi-zona`);
    await cam.hold(1.0);
    await cam.scroll(page.getByText(/^En (el|la) .+ hoy$/i).first(), 2.0, 260);
    cam.mark("hoy");
    await cam.hold(1.2);
    cam.done();
    await ctx.close();
  });
}

test("ajustes", async ({ browser }) => {
  const corales = OTHER_CLUBS[2];
  const { ctx, page } = await signIn(browser, corales.admin.email);
  const cam = new Camera(page, "ajustes");
  await cam.go(`/club/${corales.slug}/gestion/ajustes`);
  await cam.hold(0.8);
  const color = page.getByRole("textbox", { name: "Color principal", exact: true });
  await cam.scroll(color, 1.6, 300);
  cam.mark("color");
  await cam.hold(0.5);
  await cam.type(color, "#E11D48", 0.1);
  await cam.hold(0.6);
  await cam.scroll(page.getByLabel("Vista previa", { exact: true }), 1.2, 160);
  cam.mark("vista-previa");
  await cam.hold(1.4);
  await cam.scroll(page.getByRole("heading", { name: "Logotipo" }), 1.6, 120);
  cam.mark("logo");
  await cam.hold(1.2);
  await cam.scroll(page.getByRole("heading", { name: "Foto de portada" }), 1.4, 120);
  cam.mark("portada");
  await cam.hold(1.2);
  cam.done();
  await ctx.close();
});
