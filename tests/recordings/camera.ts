import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { devices, expect, type Browser, type Locator, type Page } from "@playwright/test";
import { OUT, PASSWORD } from "./demo";

/**
 * A frame-by-frame camera for the social videos. Chrome's screencast and
 * Playwright's video record at the window's CSS size (390 px), too soft
 * for 1080p, and screenshots in a loop come out at ~8 a second. So the
 * camera drives time itself: each frame it moves the page a little (a
 * scroll step, the touch circle growing) and takes one screenshot at 3×.
 * The workflow joins <take>/NNNN.jpg into <take>.mp4 at 30 fps.
 */
export const FPS = 30;
export const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  userAgent: devices["iPhone 13"].userAgent,
  locale: "es-ES",
  timezoneId: "Europe/Madrid",
  reducedMotion: "reduce" as const,
};

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

export async function signIn(browser: Browser, email: string) {
  const ctx = await browser.newContext(PHONE);
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Correo electrónico" }).fill(email);
  await page.getByLabel("Contraseña").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
  return { ctx, page };
}

export class Camera {
  private n = 0;
  private last = "";
  private marks: { frame: number; label: string }[] = [];
  private skipped: { label: string; error: string }[] = [];
  constructor(
    private page: Page,
    private take: string,
  ) {
    mkdirSync(`${OUT}/${take}`, { recursive: true });
  }

  private file(i: number) {
    return `${OUT}/${this.take}/${String(i).padStart(4, "0")}.jpg`;
  }

  /** One frame of whatever is on screen now. */
  async shot() {
    const f = this.file(this.n++);
    await this.page.screenshot({ path: f, type: "jpeg", quality: 90 });
    this.last = f;
  }

  /** The screen standing still: one screenshot, repeated. */
  async hold(seconds: number) {
    const frames = Math.round(seconds * FPS);
    if (frames <= 0) return;
    await this.shot();
    for (let i = 1; i < frames; i++) copyFileSync(this.last, this.file(this.n++));
  }

  mark(label: string) {
    this.marks.push({ frame: this.n, label });
  }

  /**
   * One step of a tutorial: a mark, then what it films. If anything in it
   * fails (a button that is not there), the step is cut out of the take
   * and the rest goes on, so one wrong selector never loses a whole video.
   */
  async step(label: string, run: () => Promise<void>) {
    const start = this.n;
    this.mark(label);
    try {
      await run();
    } catch (e) {
      this.n = start;
      this.marks = this.marks.filter((m) => m.frame < start || m.label !== label);
      this.skipped.push({ label, error: String(e).split("\n")[0].slice(0, 240) });
      console.log(`camera: ${this.take} · step «${label}» skipped: ${String(e).split("\n")[0]}`);
      await this.page.evaluate(() => document.getElementById("rec-touch")?.remove()).catch(() => {});
    }
  }

  /** Let the page settle (navigation, data) without filming it. */
  async settle(ms = 700) {
    await this.page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
    await this.page.waitForTimeout(ms);
  }

  /** A smooth scroll by dy CSS pixels (eased), or to an element's top minus offset. */
  async scroll(target: number | Locator, seconds = 1.2, offset = 120) {
    const from = await this.page.evaluate(() => window.scrollY);
    let to: number;
    if (typeof target === "number") to = from + target;
    else {
      const box = await target.boundingBox();
      if (!box) throw new Error("camera: element not visible for scroll");
      to = from + box.y - offset;
    }
    const max = await this.page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    to = Math.max(0, Math.min(max, to));
    const frames = Math.max(1, Math.round(seconds * FPS));
    for (let i = 1; i <= frames; i++) {
      const y = from + (to - from) * ease(i / frames);
      await this.page.evaluate((y) => window.scrollTo(0, y), y);
      await this.shot();
    }
  }

  /** A visible tap: the finger circle grows on the target, then the click happens. */
  async tap(target: Locator, opts: { wait?: number; navigates?: boolean } = {}) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (!box) throw new Error("camera: element not visible for tap");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const frames = 9;
    for (let i = 0; i < frames; i++) {
      const p = i / (frames - 1);
      await this.page.evaluate(
        ({ x, y, s, o }) => {
          let d = document.getElementById("rec-touch");
          if (!d) {
            d = document.createElement("div");
            d.id = "rec-touch";
            d.style.cssText =
              "position:fixed;z-index:2147483647;pointer-events:none;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;" +
              "background:rgba(255,255,255,.38);border:2.5px solid rgba(255,255,255,.95);box-shadow:0 0 0 1.5px rgba(0,0,0,.25),0 4px 14px rgba(0,0,0,.25)";
            document.documentElement.appendChild(d);
          }
          d.style.left = `${x}px`;
          d.style.top = `${y}px`;
          d.style.transform = `scale(${s})`;
          d.style.opacity = String(o);
        },
        { x, y, s: 0.55 + 0.45 * p, o: Math.min(1, p * 2.5) },
      );
      await this.shot();
    }
    await this.page.evaluate(() => document.getElementById("rec-touch")?.remove());
    await target.click();
    if (opts.navigates) await this.page.waitForLoadState("load").catch(() => {});
    await this.settle(opts.wait ?? 700);
  }

  /** Typing, one character per few frames, so the field fills in on screen. */
  async type(target: Locator, text: string, perChar = 0.12) {
    // Focus, not click: a field low on the screen can sit under the floating bar.
    await target.scrollIntoViewIfNeeded();
    await target.focus();
    await target.press("ControlOrMeta+a");
    await target.press("Backspace");
    await this.hold(0.15);
    for (const ch of text) {
      await target.pressSequentially(ch);
      await this.hold(perChar);
    }
  }

  async go(path: string) {
    await this.page.goto(path);
    await this.settle(900);
  }

  done() {
    // Frames left over from a step that was cut out.
    for (let i = this.n; existsSync(this.file(i)); i++) rmSync(this.file(i));
    writeFileSync(`${OUT}/${this.take}.json`, JSON.stringify({ frames: this.n, fps: FPS, marks: this.marks, skipped: this.skipped }, null, 2));
  }
}
