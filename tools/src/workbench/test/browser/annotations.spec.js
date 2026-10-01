// Annotation feature area: the header count badge, the full-project Annotations list view, and
// annotation mode toggling. A real click-to-place-a-marker flow (clicking an arbitrary rendered
// element to open the annotation editor) is NOT covered here — it needs a precise click target
// inside markdown-rendered content and is fragile to drive reliably; these tests instead seed
// annotations through the real API (the same one the UI itself calls) and assert the DISPLAY side
// — the count badge and list view — which is the part most likely to silently break.
import { test, expect } from "@playwright/test";
import { bootWorkbench, collectPageErrors, fileUrl } from "./support.js";

async function createPageAnnotation(baseUrl, { destination = "", pagePath, note }) {
  const res = await fetch(`${baseUrl}/api/annotations?destination=${encodeURIComponent(destination)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pagePath, target: { selector: "h1" }, note }),
  });
  if (!res.ok) throw new Error(`seeding annotation failed: ${res.status} ${await res.text()}`);
  return res.json();
}

test.describe("annotations", () => {
  test("a fresh app shows '0 notes' and an empty Annotations list", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      await expect(page.locator("#annotationCountBtn")).toContainText("0 notes", { timeout: 10_000 });

      await page.locator("#annotationCountBtn").click();
      await expect(page.locator("#docTitle")).toHaveText("Annotations", { timeout: 5_000 });
      await expect(page.locator("#doc")).toContainText(/no annotations yet/i);
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("an annotation created through the API appears in the count badge and the list view", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/widget.json", note: "Check this attribute list is complete." });

      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      await expect(page.locator("#annotationCountBtn")).toContainText("1 note", { timeout: 10_000 });

      await page.locator("#annotationCountBtn").click();
      await expect(page.locator("#docTitle")).toHaveText("Annotations", { timeout: 5_000 });
      await expect(page.locator("#doc")).toContainText("Check this attribute list is complete.");
      await expect(page.locator("#doc")).toContainText(/1 note/i);
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("multiple annotations across different pages all show in the list view, pluralized correctly", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/widget.json", note: "First note." });
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/order.json", note: "Second note." });

      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/entities/widget.json"));
      await expect(page.locator("#annotationCountBtn")).toContainText("2 notes", { timeout: 10_000 });

      await page.locator("#annotationCountBtn").click();
      await expect(page.locator("#doc")).toContainText("First note.", { timeout: 5_000 });
      await expect(page.locator("#doc")).toContainText("Second note.");
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the Annotate button toggles annotation mode on and off without error", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/entities/widget.json"));
      await expect(page.locator("#docTitle")).toContainText(/widget/i, { timeout: 10_000 });

      const annotateBtn = page.locator("#annotationMode");
      await expect(annotateBtn).toHaveText("Annotate");
      await annotateBtn.click();
      await expect(annotateBtn).toContainText(/annotating/i, { timeout: 5_000 });
      await expect(page.locator("body")).toHaveClass(/annotation-mode/);

      await annotateBtn.click();
      await expect(annotateBtn).toHaveText("Annotate", { timeout: 5_000 });
      await expect(page.locator("body")).not.toHaveClass(/annotation-mode/);

      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("clicking an annotation in the list view opens its source page", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/widget.json", note: "Go here." });

      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      // Wait for the badge to reflect the seeded annotation (fetchAnnotations() has resolved,
      // inside app.js's own async init() chain) before clicking it — clicking immediately after
      // goto() races init()'s own still-in-flight landing-page render, which can overwrite
      // whatever the click just triggered (see navigation.spec.js's own note on this same race).
      await expect(page.locator("#annotationCountBtn")).toContainText("1 note", { timeout: 10_000 });
      await page.locator("#annotationCountBtn").click();
      await expect(page.locator("#doc")).toContainText("Go here.", { timeout: 10_000 });

      await page.locator('[data-annotations-view-open]').first().click();
      await expect(page.locator("#docTitle")).toContainText(/widget/i, { timeout: 5_000 });
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  // Regression: with the annotation editor (Save/Cancel/Close) open, navigating in-app to another
  // node left the editor stuck open and the right-panel list stale until it was closed by hand.
  test("an open annotation editor closes when navigating to another item", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/widget.json", note: "Widget-only note." });
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/order.json", note: "Order-only note." });

      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/entities/widget.json"));
      const pageList = page.locator("#detailsPageAnnotationList");
      await expect(pageList).toContainText("Widget-only note.", { timeout: 10_000 });

      await pageList.locator("[data-annotation-edit]").first().click();
      await expect(page.locator("#annotationEditor")).toBeVisible({ timeout: 5_000 });

      // Move to order.json without a reload, via the sidebar tree (deep-linking to widget.json
      // already reveals its folder). NOT via the Annotations list view: its entries deliberately
      // re-open the editor on the target note.
      const folder = (name) => page.locator(".folder-toggle").filter({ has: page.locator(".folder-label", { hasText: name }) });
      const orderLink = page.locator('a.file-link[data-path*="order" i]');
      // Folder collapse state isn't predictable (see navigation.spec.js): open ancestors as needed.
      for (const name of ["Specs", "requirements", "entities"]) {
        if (await orderLink.isVisible()) break;
        const header = folder(name);
        if (await header.isVisible()) await header.click();
      }
      await orderLink.click();
      await expect(page.locator("#docTitle")).toContainText(/order/i, { timeout: 5_000 });

      await expect(page.locator("#annotationEditor")).toBeHidden({ timeout: 5_000 });
      await expect(pageList).toContainText("Order-only note.", { timeout: 5_000 });
      await expect(pageList).not.toContainText("Widget-only note.");
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the Details-panel annotation list follows the selected item when navigating in-app", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/widget.json", note: "Widget-only note." });
      await createPageAnnotation(wb.server.baseUrl, { pagePath: "specs/requirements/entities/order.json", note: "Order-only note." });

      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/entities/widget.json"));
      const pageList = page.locator("#detailsPageAnnotationList");
      await expect(pageList).toContainText("Widget-only note.", { timeout: 10_000 });
      await expect(pageList).not.toContainText("Order-only note.");

      // Switch items without a reload: via the project-wide list, then "open" an entry. The list
      // is sorted by page path, so the first entry is order.json's (entities/order < entities/widget).
      await page.locator("#annotationCountBtn").click();
      await expect(page.locator("#doc")).toContainText("Order-only note.", { timeout: 5_000 });
      await page.locator("[data-annotations-view-open]").first().click();
      await expect(page.locator("#docTitle")).toContainText(/order/i, { timeout: 5_000 });

      await expect(pageList).toContainText("Order-only note.", { timeout: 5_000 });
      await expect(pageList).not.toContainText("Widget-only note.");
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });
});
