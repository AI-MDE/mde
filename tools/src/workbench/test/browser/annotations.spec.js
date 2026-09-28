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
});
