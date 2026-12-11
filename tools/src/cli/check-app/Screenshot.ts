// A screenshot of a page as far as its content goes (mde specs/design/tools/check-app.md): the menu panel is as tall as
// the window, so a full-page shot keeps the empty window below the content; this one is cropped at the bottom of the
// page's own content (the lowest thing drawn in it), with a small margin, the menu beside it kept.
import type { Page } from "playwright";

export class Screenshot {
  /** The margin kept below the content, and the shortest a shot is cropped to. */
  static readonly MARGIN = 24;
  static readonly MIN_HEIGHT = 240;

  static async take(page: Page, file: string): Promise<void> {
    const box = await page.evaluate(() => {
      const content = document.querySelector("main.page, .custom-page, .guide, .inbox, .runtime-roles") ?? document.body;
      let bottom = 0;
      for (const el of content.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") bottom = Math.max(bottom, r.bottom + window.scrollY);
      }
      return { bottom: Math.ceil(bottom), width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight };
    });
    const height = Math.min(box.height, Math.max(Screenshot.MIN_HEIGHT, box.bottom + Screenshot.MARGIN));
    await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: 0, width: box.width, height } });
  }
}
