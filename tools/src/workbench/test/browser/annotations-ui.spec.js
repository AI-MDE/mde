// Annotations through the real UI (families/annotations/annotations.js): annotating an element by clicking it,
// the editor (save, edit, close/reopen, delete, cancel), markers on the page, the count, the
// Details list, the list view, screenshots, and annotations staying correct with two tabs open
// and with two projects.
import { test, expect } from "./fixtures.js";
import { collectPageErrors, fileUrl } from "./support.js";
import { bootCore, bootMultiProject } from "./core.js";

const OVERVIEW = "specs/requirements/overview.md";
const editor = (page) => page.locator("#annotationEditor");
const markers = (page) => page.locator(".annotation-marker");
const status = (page) => page.locator("#annotationActiveNote");
const scope = (page) => page.locator("#doc h3", { hasText: "Scope" });

async function annotate(page, element, note) {
  await page.locator("#annotationMode").click();
  await expect(page.locator("#annotationMode")).toContainText("click an element");
  await expect(page.locator("body")).toHaveClass(/annotation-mode/);
  await element.click();
  await expect(editor(page)).toBeVisible();
  if (note !== undefined) {
    await page.locator("#annotationNote").fill(note);
    await page.locator("#annotationSave").click();
    await expect(editor(page)).toBeHidden({ timeout: 10_000 });
  }
}

const stored = async (baseUrl) => (await (await fetch(`${baseUrl}/api/annotations`)).json()).annotations;

test.describe("annotations in the browser", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootCore({ withGit: false }); });
  test.afterEach(async () => { await wb.close(); });

  test("clicking an element in annotation mode opens the editor on it; saving places a marker", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#annotationCountBtn")).toHaveText("0 notes");

    await annotate(page, scope(page));
    await expect(page.locator("#annotationMode")).toHaveText("Annotate"); // one click, then back
    await expect(page.locator("#annotationTargetMeta")).toContainText(OVERVIEW);
    await expect(page.locator("#annotationTargetMeta")).toContainText("<h3>");
    await expect(page.locator("#annotationTargetMeta")).toContainText("Scope");
    await expect(page.locator("#annotationNote")).toBeFocused();
    await expect(page.locator("#annotationDelete")).toBeDisabled(); // nothing saved yet
    await expect(page.locator("#annotationDone")).toBeDisabled();

    // an empty note is refused, and the editor stays
    await page.locator("#annotationSave").click();
    await expect(status(page)).toHaveText("Enter a note before saving.");
    await expect(editor(page)).toBeVisible();

    await page.locator("#annotationNote").fill("Say who decides the scope.");
    await page.locator("#annotationSave").click();
    await expect(editor(page)).toBeHidden({ timeout: 10_000 });
    await expect(markers(page)).toHaveCount(1);
    await expect(markers(page).first()).toHaveText("1");
    await expect(markers(page).first()).toHaveAttribute("title", "Say who decides the scope.");
    await expect(page.locator("#annotationCountBtn")).toHaveText("1 note");
    await expect(page.locator("#detailsPageAnnotationList")).toContainText("Say who decides the scope.");

    const [saved] = await stored(wb.baseUrl);
    expect(saved).toMatchObject({ pagePath: OVERVIEW, note: "Say who decides the scope.", done: false, screenshot: null });
    expect(saved.target).toMatchObject({ tag: "h3", text: "Scope" });
    // the marker sits at its element
    const box = await scope(page).boundingBox();
    const mark = await markers(page).first().boundingBox();
    expect(Math.abs(mark.y - (box.y - 8))).toBeLessThan(24);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a page with annotations goes quiet: no re-rendering while nothing changes", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, scope(page), "Quiet please");
    await page.waitForTimeout(1000);
    const rerenders = await page.evaluate(() => new Promise((resolve) => {
      let count = 0;
      const observer = new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) if (n.classList?.contains("annotation-marker")) count++; });
      observer.observe(document.body, { childList: true });
      setTimeout(() => { observer.disconnect(); resolve(count); }, 2000);
    }));
    expect(rerenders).toBe(0);
  });

  test("Annotate again, Cancel, or a click on the annotation panel itself annotates nothing", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await page.locator("#annotationMode").click();
    await page.locator("#annotationMode").click(); // off again
    await expect(page.locator("body")).not.toHaveClass(/annotation-mode/);
    await scope(page).click();
    await expect(editor(page)).toBeHidden();

    await annotate(page, scope(page));
    await page.locator("#annotationNote").fill("Not kept");
    await page.locator("#annotationCancel").click();
    await expect(editor(page)).toBeHidden();
    await expect(markers(page)).toHaveCount(0);
    expect(await stored(wb.baseUrl)).toEqual([]);
  });

  test("a marker opens its annotation: edit it, close it, reopen it, delete it", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, scope(page), "First wording");

    await markers(page).first().click();
    await expect(editor(page)).toBeVisible();
    await expect(page.locator("#annotationNote")).toHaveValue("First wording");
    await expect(page.locator("#annotationDelete")).toBeEnabled();
    await expect(page.locator("#annotationDone")).toHaveText("Close");
    await page.locator("#annotationNote").fill("Second wording");
    await page.locator("#annotationSave").click();
    await expect(editor(page)).toBeHidden({ timeout: 10_000 });
    await expect(markers(page).first()).toHaveAttribute("title", "Second wording");
    expect((await stored(wb.baseUrl))[0].note).toBe("Second wording");

    await markers(page).first().click();
    await page.locator("#annotationDone").click();
    await expect(page.locator("#detailsPageAnnotationList li.annotation-done")).toHaveCount(1, { timeout: 10_000 });
    expect((await stored(wb.baseUrl))[0].done).toBe(true);
    await markers(page).first().click();
    await expect(page.locator("#annotationDone")).toHaveText("Reopen");
    await page.locator("#annotationDone").click();
    await expect(page.locator("#detailsPageAnnotationList li.annotation-done")).toHaveCount(0, { timeout: 10_000 });
    expect((await stored(wb.baseUrl))[0].done).toBe(false);

    await markers(page).first().click();
    await page.locator("#annotationDelete").click();
    await expect(markers(page)).toHaveCount(0, { timeout: 10_000 });
    await expect(page.locator("#annotationCountBtn")).toHaveText("0 notes");
    await expect(page.locator("#detailsPageAnnotationList")).toContainText("No annotations on this page.");
    expect(await stored(wb.baseUrl)).toEqual([]);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("the Details list goes to an annotation, and its ✎ edits it", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 420 });
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, page.locator("#doc h3", { hasText: "Rules" }), "About the rules");
    await page.locator("#doc").evaluate((el) => el.closest(".doc-scroll, main, body")?.scrollTo?.(0, 0));

    await page.locator("[data-annotation-focus]").first().click();
    await expect(page.locator("#doc h3", { hasText: "Rules" })).toBeInViewport();
    await expect(page.locator("#doc h3", { hasText: "Rules" })).toHaveClass(/annotation-target-flash/);
    await expect(editor(page)).toBeHidden(); // going to it does not open the editor

    await page.locator("[data-annotation-edit]").first().click();
    await expect(editor(page)).toBeVisible();
    await expect(page.locator("#annotationNote")).toHaveValue("About the rules");
  });

  test("annotations come back after a reload, each marker on its element; one whose element is gone keeps its note", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, scope(page), "On scope");
    await annotate(page, page.locator("#doc h3", { hasText: "Actors" }), "On actors");
    await page.reload();
    await expect(markers(page)).toHaveCount(2, { timeout: 10_000 });
    await expect(markers(page)).toHaveText(["1", "2"]);
    await expect(page.locator("#annotationCountBtn")).toHaveText("2 notes");

    // the document loses its "Actors" section: that marker goes, the note stays listed
    wb.app.write(OVERVIEW, "# Overview\n\n## Scope\n\nWhat it covers.\n");
    await expect(page.locator("#doc h3", { hasText: "Actors" })).toHaveCount(0, { timeout: 15_000 });
    await expect(markers(page)).toHaveCount(1, { timeout: 10_000 });
    await expect(page.locator("#detailsPageAnnotationList")).toContainText("On actors");
  });

  test("an annotation belongs to its page: other pages show none; the list view shows all and opens each", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, scope(page), "Overview note");
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/glossary.md"));
    await expect(page.locator("#doc h3").first()).toBeVisible({ timeout: 10_000 });
    await annotate(page, page.locator("#doc h3", { hasText: "Order" }), "Glossary note");
    await expect(markers(page)).toHaveCount(1);
    await expect(page.locator("#detailsPageAnnotationList")).not.toContainText("Overview note");
    await expect(page.locator("#annotationCountBtn")).toHaveText("2 notes");

    await page.locator("#annotationCountBtn").click();
    await expect(page.locator("#docTitle")).toHaveText("Annotations");
    await expect(page.locator("#doc .types-view-subtitle")).toHaveText("2 notes across the project.");
    await expect(page.locator("#doc [data-annotations-view-open]")).toHaveText(["specs/requirements/glossary.md", OVERVIEW]);
    await page.locator("#doc [data-annotations-view-open]", { hasText: OVERVIEW }).click();
    await expect(page.locator("#doc h2").first()).toHaveText("Overview", { timeout: 10_000 });
    await expect(editor(page)).toBeVisible();
    await expect(page.locator("#annotationNote")).toHaveValue("Overview note");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a screenshot is attached, previewed, removed or kept, and shown with the note", async ({ page }) => {
    // A fake screen: getDisplayMedia returns a canvas's stream, as a real capture would.
    await page.addInitScript(() => {
      navigator.mediaDevices.getDisplayMedia = async () => {
        const canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 48 });
        const ctx = canvas.getContext("2d");
        const draw = () => { ctx.fillStyle = "#c33"; ctx.fillRect(0, 0, 64, 48); };
        draw(); setInterval(draw, 30);
        return canvas.captureStream(30);
      };
    });
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, scope(page));
    await page.locator("#annotationScreenshot").click();
    await expect(page.locator("#annotationScreenshotPreview")).toBeVisible({ timeout: 10_000 });
    await expect(status(page)).toHaveText("Screenshot captured.");
    await page.locator("#annotationScreenshotRemove").click();
    await expect(page.locator("#annotationScreenshotPreview")).toBeHidden();
    await page.locator("#annotationScreenshot").click();
    await expect(page.locator("#annotationScreenshotPreview")).toBeVisible({ timeout: 10_000 });
    await page.locator("#annotationNote").fill("With a picture");
    await page.locator("#annotationSave").click();
    await expect(editor(page)).toBeHidden({ timeout: 10_000 });

    const [saved] = await stored(wb.baseUrl);
    expect(saved.screenshot).toMatch(/\.png$/);
    const thumb = page.locator("#detailsPageAnnotationList img.annotation-note-thumb");
    await expect(thumb).toBeVisible();
    await expect.poll(() => thumb.evaluate((img) => img.naturalWidth)).toBe(64);
    // reopened for editing, its saved screenshot shows
    await markers(page).first().click();
    await expect(page.locator("#annotationScreenshotPreview")).toBeVisible();
  });

  test("screenshot capture that is cancelled or unsupported says so, without breaking the editor", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getDisplayMedia = async () => { throw new DOMException("denied", "NotAllowedError"); };
    });
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, scope(page));
    await page.locator("#annotationScreenshot").click();
    await expect(page.locator("#annotationScreenshotPreview")).toBeHidden();
    await expect(status(page)).not.toHaveClass(/annotation-error/); // a cancelled picker is not an error
    await page.evaluate(() => { delete navigator.mediaDevices.getDisplayMedia; Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", { value: undefined }); });
    await page.locator("#annotationScreenshot").click();
    await expect(status(page)).toHaveText("Screenshot capture isn't supported in this browser.");
    await page.locator("#annotationNote").fill("Still saves");
    await page.locator("#annotationSave").click();
    await expect(editor(page)).toBeHidden({ timeout: 10_000 });
  });

  test("a save the server refuses is reported and keeps the editor and the note", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await page.route("**/api/annotations?**", (route) => route.request().method() === "POST" ? route.fulfill({ status: 500, body: "{}" }) : route.fallback());
    await annotate(page, scope(page));
    await page.locator("#annotationNote").fill("Will fail");
    await page.locator("#annotationSave").click();
    await expect(status(page)).toContainText("Annotation save failed");
    await expect(status(page)).toHaveClass(/annotation-error/);
    await expect(editor(page)).toBeVisible();
    await expect(page.locator("#annotationNote")).toHaveValue("Will fail");
  });

  test("two tabs: editing one annotation keeps the one the other tab added meanwhile", async ({ page, context }) => {
    await page.goto(fileUrl(wb.baseUrl, OVERVIEW));
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    await annotate(page, scope(page), "From tab one");

    const other = await context.newPage();
    await other.goto(fileUrl(wb.baseUrl, "specs/requirements/glossary.md"));
    await expect(other.locator("#doc h3").first()).toBeVisible({ timeout: 10_000 });
    await annotate(other, other.locator("#doc h3", { hasText: "Order" }), "From tab two");

    // tab one has not seen tab two's annotation; it edits and closes its own
    await markers(page).first().click();
    await page.locator("#annotationNote").fill("From tab one, edited");
    await page.locator("#annotationSave").click();
    await expect(editor(page)).toBeHidden({ timeout: 10_000 });
    await markers(page).first().click();
    await page.locator("#annotationDone").click();
    await expect(page.locator("#detailsPageAnnotationList li.annotation-done")).toHaveCount(1, { timeout: 10_000 });

    const notes = (await stored(wb.baseUrl)).map((a) => a.note).sort();
    expect(notes).toEqual(["From tab one, edited", "From tab two"]);
    await other.close();
  });
});

test.describe("annotations and projects", () => {
  let mp;
  test.beforeEach(async () => { mp = await bootMultiProject({ count: 2 }); });
  test.afterEach(async () => { await mp.close(); });

  test("each tab's annotations go to its own project, deletes included", async ({ page, context }) => {
    const [a, b] = mp.apps;
    await page.goto(`${mp.folderUrl(a)}&path=${encodeURIComponent(OVERVIEW)}`);
    await expect(scope(page)).toBeVisible({ timeout: 10_000 });
    const other = await context.newPage();
    await other.goto(mp.folderUrl(b)); // the project cookie now names b
    await expect(other.locator("#tree .folder-toggle").first()).toBeVisible({ timeout: 10_000 });

    await annotate(page, scope(page), "Belongs to A");
    const inA = async () => (await (await page.request.get(`${mp.baseUrl}/api/annotations?folder=${encodeURIComponent(a.appDir)}`)).json()).annotations;
    const inB = async () => (await (await page.request.get(`${mp.baseUrl}/api/annotations?folder=${encodeURIComponent(b.appDir)}`)).json()).annotations;
    expect((await inA()).map((x) => x.note)).toEqual(["Belongs to A"]);
    expect(await inB()).toEqual([]);

    await markers(page).first().click();
    await page.locator("#annotationDelete").click();
    await expect(markers(page)).toHaveCount(0, { timeout: 10_000 });
    expect(await inA()).toEqual([]);
    await other.close();
  });
});
