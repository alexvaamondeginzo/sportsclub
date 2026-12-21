import { mkdirSync, writeFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { OUT } from "./demo";

/**
 * Still captures for the in-app tutorials: each one is a screenshot of the
 * phone (390×844 at 3×) plus the boxes of the parts of the screen its texts
 * talk about, so the tutorial can highlight each part next to its text.
 * Files: <take>/NNNN.jpg and <take>.json with titles, texts and boxes.
 */
export type Callout = [Locator | null, string];
type Box = { x: number; y: number; w: number; h: number };

export class Shots {
  private list: { title: string; callouts: { text: string; box: Box | null }[] }[] = [];
  private missing: string[] = [];
  constructor(
    private page: Page,
    private take: string,
  ) {
    mkdirSync(`${OUT}/${take}`, { recursive: true });
  }

  /** Opens a page and waits until it is quiet. */
  async go(path: string) {
    await this.page.goto(path);
    await this.settle();
  }

  async settle(ms = 600) {
    await this.page.waitForLoadState("networkidle").catch(() => {});
    await this.page.waitForTimeout(ms);
  }

  /** Taps a link and waits for the next page. */
  async open(link: Locator) {
    const before = this.page.url();
    await link.first().click();
    await this.page.waitForURL((u) => u.toString() !== before, { timeout: 15_000 });
    await this.settle();
  }

  /** Scrolls so that `target` sits `offset` CSS px below the top of the screen. */
  async top(target: Locator, offset = 110) {
    const box = await target.first().boundingBox({ timeout: 8_000 });
    if (!box) throw new Error("no box");
    await this.page.evaluate((dy) => window.scrollBy(0, dy), box.y - offset);
    await this.page.waitForTimeout(400);
  }

  /** Waits until nothing moves: fonts and images loaded and the page no longer scrolling. */
  private async still() {
    await this.page.evaluate(() => document.fonts.ready).catch(() => {});
    await this.page
      .waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 5_000 })
      .catch(() => {});
    let last = -1;
    for (let i = 0; i < 20; i++) {
      const y = await this.page.evaluate(() => window.scrollY);
      if (y === last) break;
      last = y;
      await this.page.waitForTimeout(120);
    }
  }

  /**
   * The box of each callout, on screen. For plain text (a heading, a label) it
   * is the box of the letters themselves, not of the element: big headings set
   * tight line heights, so their letters stick out of the element's box.
   */
  private async boxes(callouts: Callout[]): Promise<(Box | null)[]> {
    const out: (Box | null)[] = [];
    for (const [loc] of callouts) {
      let box: Box | null = null;
      if (loc) {
        await loc.first().waitFor({ state: "attached", timeout: 4_000 }).catch(() => {});
        const n = Math.min(await loc.count(), 25);
        for (let i = 0; i < n && !box; i++) {
          const b = await loc
            .nth(i)
            .evaluate((el) => {
              const r = el.getBoundingClientRect();
              const plain =
                !["INPUT", "SELECT", "TEXTAREA", "BUTTON", "A", "IMG", "LI", "FORM", "FIELDSET"].includes(el.tagName) &&
                !el.querySelector("input,select,textarea,button,img,svg,a") &&
                (el.textContent ?? "").trim().length > 0;
              if (!plain) return { x: r.x, y: r.y, w: r.width, h: r.height };
              const range = document.createRange();
              range.selectNodeContents(el);
              const t = range.getBoundingClientRect();
              return t.width > 0 ? { x: t.x, y: t.y, w: t.width, h: t.height } : { x: r.x, y: r.y, w: r.width, h: r.height };
            })
            .catch(() => null);
          if (b && b.w > 0 && b.y >= -4 && b.y + b.h <= 848) box = b;
        }
      }
      out.push(box);
    }
    return out;
  }

  /**
   * One capture. The boxes are measured just before and just after the
   * screenshot; if anything moved in between, it is taken again, so a box
   * always matches its picture. A setup that fails only loses this capture.
   */
  async shot(title: string, callouts: Callout[], setup?: () => Promise<void>) {
    try {
      if (setup) await setup();
      await this.settle(400);
      const n = this.list.length;
      const path = `${OUT}/${this.take}/${String(n).padStart(4, "0")}.jpg`;
      const same = (a: (Box | null)[], b: (Box | null)[]) =>
        a.every((x, i) => {
          const y = b[i];
          if (!x || !y) return x === y;
          return Math.abs(x.x - y.x) < 1 && Math.abs(x.y - y.y) < 1 && Math.abs(x.w - y.w) < 1 && Math.abs(x.h - y.h) < 1;
        });
      let boxes: (Box | null)[] = [];
      for (let attempt = 0; attempt < 4; attempt++) {
        await this.still();
        const before = await this.boxes(callouts);
        await this.page.screenshot({ path, type: "jpeg", quality: 92 });
        boxes = await this.boxes(callouts);
        if (same(before, boxes)) break;
        await this.page.waitForTimeout(500);
      }
      callouts.forEach(([loc, text], i) => {
        if (loc && !boxes[i]) this.missing.push(`${title}: ${text.slice(0, 40)}`);
      });
      this.list.push({ title, callouts: callouts.map(([, text], i) => ({ text, box: boxes[i] })) });
    } catch (e) {
      this.missing.push(`CAPTURA «${title}»: ${String(e).split("\n")[0].slice(0, 200)}`);
      console.log(`shots: ${this.take} · «${title}» skipped: ${String(e).split("\n")[0]}`);
    }
  }

  done() {
    writeFileSync(`${OUT}/${this.take}.json`, JSON.stringify({ frames: this.list.length, shots: this.list, missing: this.missing }, null, 2));
  }
}
