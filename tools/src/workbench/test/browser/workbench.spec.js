// Real-browser tests for the Workbench UI (see playwright.config.js's own header for why these
// exist alongside test/*.test.js). Each test boots its own server (test/browser/support.js) on an
// isolated fixture and drives a real Chromium page against it.
import { test, expect } from "@playwright/test";
import { bootWorkbench, collectPageErrors } from "./support.js";

test("the Workbench UI loads with no console errors and lists the fixture's own file", async ({ page }) => {
  const wb = await bootWorkbench({ withGit: false });
  try {
    const errors = collectPageErrors(page);
    await page.goto(wb.server.baseUrl);
    // #tree starts as an empty <div> (see index.html), then loadTree() populates it — but every
    // folder starts COLLAPSED on a fresh load (app.js's own loadTree(): "on first load collapse
    // everything"), via children.style.display = "none" on each folder's subtree. A collapsed
    // node's file links still exist in the DOM, just hidden — so this checks for the fixture's
    // widget.json's tree ENTRY (by its data-path attribute, present regardless of collapse state)
    // rather than visible text, which a collapsed-by-default tree would never show without first
    // clicking through every ancestor folder.
    await expect(page.locator('a.file-link[data-path*="widget" i]')).toHaveCount(1, { timeout: 10_000 });
    expect(errors, `console/page errors during load:\n${errors.join("\n")}`).toEqual([]);
  } finally {
    // The page holds a long-lived SSE connection (/api/events) open, same as a real browser tab
    // would — http.Server.close() (see test-server.js's own close()) waits for every open
    // connection to end before its callback fires, so it never resolves while this test's own
    // page is still connected. Close the page FIRST, which drops that connection, so the
    // server's own close() actually completes instead of hanging until Playwright's test timeout.
    await page.close();
    await wb.close();
  }
});

// The actual regression this suite was added for (see FileService.ts's own BINARY_EXTENSIONS
// comment): a .png reachable through the tree used to make the Workbench UI hang for a while —
// read as UTF-8 text server-side, HTML-escaped, sent to the client as a large blob, then set as
// .innerHTML and run through several DOM-processing passes. This drives the real click a user
// would make and asserts it resolves promptly with a plain "binary file" notice, not a hang.
test("clicking a .png in the tree shows the image promptly, without hanging", async ({ page }) => {
  // A genuinely decodable 1x1 PNG (the browser has to actually render it, unlike the byte-level
  // server tests where any bytes with the .png extension will do).
  const pngBytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  const wb = await bootWorkbench({ withGit: false });
  wb.app.write("specs/screenshot.png", pngBytes);
  try {
    const errors = collectPageErrors(page);
    await page.goto(wb.server.baseUrl);

    const link = page.locator('a.file-link[data-path$="screenshot.png"]');
    // The link exists in the DOM as soon as the tree loads. Its ancestor folder's collapse state
    // isn't something to assume either way here: loadTree()'s own revealSelectedTreePath()
    // auto-expands ancestors of whatever file ended up selected/auto-navigated on load, which can
    // make "Specs" already open before this test ever touches it — clicking it unconditionally
    // would then COLLAPSE it instead of expanding it. Only click if it's not visible yet.
    await expect(link).toHaveCount(1, { timeout: 10_000 });
    if (!(await link.isVisible())) {
      await page.locator(".folder-toggle .folder-label").filter({ hasText: "Specs" }).first().click();
    }
    await expect(link).toBeVisible({ timeout: 5_000 });

    const start = Date.now();
    await link.click();
    // A generous ceiling well above normal doc-load latency but far below "hung" — the bug this
    // guards against didn't crash the tab, it made it take a long time (multi-second-plus on a
    // real binary file) doing avoidable work (see the comment above).
    const image = page.locator("#doc img");
    await expect(image).toBeVisible({ timeout: 5_000 });
    await expect.poll(() => image.evaluate((el) => el.complete && el.naturalWidth), { timeout: 5_000 }).toBeGreaterThan(0);
    const elapsed = Date.now() - start;

    expect(elapsed, `loading the .png took ${elapsed}ms — expected a fast, small response`).toBeLessThan(5_000);
    // The doc panel must show the notice, not the file's own bytes decoded as text/mojibake.
    await expect(page.locator("#doc")).not.toContainText("PNG");
    expect(errors, `console/page errors while loading the .png:\n${errors.join("\n")}`).toEqual([]);
  } finally {
    // See the previous test's own comment: close the page (drops its long-lived SSE connection)
    // before the server, or server.close() hangs waiting for that connection to end.
    await page.close();
    await wb.close();
  }
});
