import { mkdirSync, writeFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { OUT } from "./demo";

/**
 * Still captures for the tutorials: each one is a screenshot of the phone
 * (390×844 at 3×) plus the boxes of the parts of the screen its texts talk
 * about, so the video can light each part up and put its text beside it.
 * Files: <take>/NNNN.jpg (the workflow packs them into <take>.mp4, one
 * picture per frame) and <take>.json with titles, texts and boxes.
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

  /** One capture. A setup that fails only loses this capture. */
  async shot(title: string, callouts: Callout[], setup?: () => Promise<void>) {
    try {
      if (setup) await setup();
      await this.settle(400);
      const out: { text: string; box: Box | null }[] = [];
      for (const [loc, text] of callouts) {
        let box: Box | null = null;
        if (loc) {
          // The first match that is on screen: «first()» can be one scrolled away.
          await loc.first().waitFor({ state: "attached", timeout: 4_000 }).catch(() => {});
          const n = Math.min(await loc.count(), 25);
          for (let i = 0; i < n && !box; i++) {
            const b = await loc.nth(i).boundingBox().catch(() => null);
            if (b && b.width > 0 && b.y >= -4 && b.y + b.height <= 848) box = { x: b.x, y: b.y, w: b.width, h: b.height };
          }
          if (!box) this.missing.push(`${title}: ${text.slice(0, 40)}`);
        }
        out.push({ text, box });
      }
      const n = this.list.length;
      await this.page.screenshot({ path: `${OUT}/${this.take}/${String(n).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92 });
      this.list.push({ title, callouts: out });
    } catch (e) {
      this.missing.push(`CAPTURA «${title}»: ${String(e).split("\n")[0].slice(0, 200)}`);
      console.log(`shots: ${this.take} · «${title}» skipped: ${String(e).split("\n")[0]}`);
    }
  }

  done() {
    writeFileSync(`${OUT}/${this.take}.json`, JSON.stringify({ frames: this.list.length, shots: this.list, missing: this.missing }, null, 2));
  }
}
