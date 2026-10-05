// Display feature area: rendering a document once it's been navigated to — markdown, JSON/entity
// spec formatting, breadcrumb, table of contents, and the entity/use-case [Live] view toggle (the
// bug this browser suite was originally added to catch — see workbench.spec.js's own header).
//
// These tests deep-link straight to the file under test via "?path=" (see support.js's fileUrl())
// rather than navigating to "/" and clicking through the tree — which file lands on "/" by
// default, and therefore which tree folders start expanded/collapsed, isn't something a display
// test should have to predict just to reach a known, different file.
import { test, expect } from "./fixtures.js";
import { bootWorkbench, collectPageErrors, fileUrl } from "./support.js";

test.describe("display", () => {
  test("an entity spec renders as formatted markdown with a breadcrumb", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/entities/widget.json"));

      await expect(page.locator("#docTitle")).toContainText(/widget/i, { timeout: 10_000 });
      await expect(page.locator("#doc")).toContainText("Attributes");
      await expect(page.locator("#doc")).toContainText("id");
      await expect(page.locator("#docBreadcrumb")).toContainText("widget");
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("a markdown file with enough headings shows a table of contents", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    wb.app.write("specs/guide.md", "# Guide\n\n## First\n\nSome text.\n\n## Second\n\nMore text.\n\n## Third\n\nEven more.\n");
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/guide.md"));

      await expect(page.locator("#docTitle")).toContainText(/guide/i, { timeout: 10_000 });
      const tocToggle = page.locator("#docTocToggle");
      await expect(tocToggle).toBeVisible();
      await tocToggle.click();
      await expect(page.locator("#docTocList")).toContainText("First");
      await expect(page.locator("#docTocList")).toContainText("Second");
      await expect(page.locator("#docTocList")).toContainText("Third");
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the document header (title, breadcrumb, actions) stays in view while a long document scrolls", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    wb.app.write("specs/long.md", "# Long\n\n" + Array.from({ length: 120 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n") + "\n");
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/long.md"));
      await expect(page.locator("#doc")).toContainText("Paragraph 120", { timeout: 10_000 });
      const center = page.locator("section.center");
      const toolbar = page.locator(".doc-toolbar");
      const before = await toolbar.boundingBox();
      await center.evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await expect.poll(() => center.evaluate((el) => el.scrollTop)).toBeGreaterThan(500);
      const after = await toolbar.boundingBox();
      const pane = await center.boundingBox();
      expect(after.y, "the header is still at the top of the pane").toBeLessThanOrEqual(before.y);
      expect(after.y).toBeGreaterThanOrEqual(pane.y - 1);
      await expect(page.locator("#docTitle")).toBeInViewport();
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("a markdown file with fewer than 3 headings shows no table-of-contents toggle", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    wb.app.write("specs/short.md", "# Short\n\nJust one section, no TOC needed.\n");
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/short.md"));
      await expect(page.locator("#docTitle")).toContainText(/short/i, { timeout: 10_000 });
      await expect(page.locator("#docTocToggle")).toBeHidden();
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("a plain (non-artifact) JSON file renders as a formatted JSON block, not markdown", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    wb.app.write("specs/config.json", JSON.stringify({ some: "config", nested: { value: 1 } }, null, 2));
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/config.json"));
      await expect(page.locator("#doc pre")).toContainText('"nested"', { timeout: 10_000 });
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  // An entity's [Live] opens the Entity Data window (entity-data.html): its own URL naming the
  // project and the entity, the project's entities on its left, the records on its right. The
  // spec stays open in the Workbench.
  test("the [Live] button opens the entity's data in the Entity Data window, leaving the spec open", async ({ page, context }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/entities/widget.json"));
      await expect(page.locator("#docTitle")).toContainText(/widget/i, { timeout: 10_000 });

      const liveBtn = page.locator("#docLiveBtn");
      await expect(liveBtn).toBeVisible();
      await expect(liveBtn).toContainText("Live");
      const [popup] = await Promise.all([context.waitForEvent("page"), liveBtn.click()]);
      const popupErrors = collectPageErrors(popup);
      await popup.waitForLoadState();

      const url = new URL(popup.url());
      expect(url.pathname).toBe("/entity-data.html");
      expect(url.searchParams.get("entity")).toBe("Widget");
      expect(url.searchParams.get("folder")).toBeTruthy();
      await expect(popup.locator("#entityDataList a.active")).toHaveText("Widget", { timeout: 10_000 });
      await expect(popup.locator(".entity-data-view")).toBeVisible({ timeout: 10_000 });

      await expect(liveBtn).toContainText("Live", { timeout: 5_000 });
      await expect(page.locator("#docTitle")).toContainText(/widget/i);
      expect([...errors, ...popupErrors], `console/page errors:\n${[...errors, ...popupErrors].join("\n")}`).toEqual([]);
      await popup.close();
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the use-case runner opens from a use-case document's [Live] button", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    wb.app.write("specs/requirements/use-cases/create-widget.json", JSON.stringify({
      type: "use-case", name: "CreateWidget", title: "Create Widget", goal: "Create a new widget",
      inputs: {}, steps: [{ invoke: { entity: "Widget", operation: "create" } }],
    }, null, 2));
    // The fixture's default workbench.json doesn't configure specs.useCases — write one that does, same
    // pattern support.js's own bootWorkbench() uses for entities/navigation.
    wb.app.write("workbench.json", JSON.stringify({
      type: "app-config",
      Application: {
        name: "Browser Test App",
        specs: {
          entities: "specs/requirements/entities", useCases: "specs/requirements/use-cases",
          data: "data.json", seed: "seed.json", notes: "notes.jsonl",
        },
      },
      navigation: { Specs: "specs" },
    }, null, 2));
    try {
      const errors = collectPageErrors(page);
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/use-cases/create-widget.json"));
      await expect(page.locator("#docTitle")).toContainText(/create.?widget/i, { timeout: 10_000 });

      const liveBtn = page.locator("#docLiveBtn");
      await expect(liveBtn).toBeVisible({ timeout: 5_000 });
      await liveBtn.click();
      await expect(page.locator("#docTitle")).toContainText(/run/i, { timeout: 5_000 });
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });
});
