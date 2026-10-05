// The document viewer (views/doc-viewer.js): each kind of file it shows, links inside a document
// (relative, to a heading in another file, to a parent folder, in-page, external), the breadcrumb,
// the table of contents, editing, git history, and a file that cannot be opened.
import { test, expect } from "./fixtures.js";
import { collectPageErrors, fileUrl } from "./support.js";
import { bootCore } from "./core.js";

const heading = (page) => page.locator("#doc h2").first();
const currentPath = (page) => new URL(page.url()).searchParams.get("path");

test.describe("viewer", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootCore(); });
  test.afterEach(async () => { await wb.close(); });

  test("a Markdown document: title, breadcrumb, headings, and its git history", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/overview.md"));
    await expect(page.locator("#docTitle")).toHaveText("overview", { timeout: 10_000 });
    await expect(page.locator("#docBreadcrumb .breadcrumb-segment")).toHaveText(["specs", "requirements", "overview"]);
    await expect(page.locator("#docBreadcrumb .breadcrumb-current")).toHaveText("overview");
    await expect(page.locator("#doc h2")).toHaveText(["Overview"]);
    await expect(page.locator("#doc h3")).toHaveText(["Scope", "Actors", "Rules"]);
    await expect(page.locator("#history-section")).toBeVisible();
    await expect(page.locator("#historyList .history-subject")).toHaveText(["first version"]);
    await expect(page.locator("#historyList .history-author")).toHaveText(["Test"]);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a relative link opens the file in the Workbench, and the tree follows", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/overview.md"));
    await page.locator("#doc a", { hasText: "Glossary" }).click();
    await expect(heading(page)).toHaveText("Glossary", { timeout: 10_000 });
    expect(currentPath(page)).toBe("specs/requirements/glossary.md");
    await expect(page.locator('a.file-link[data-path="specs/requirements/glossary.md"]')).toHaveClass(/selected/);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a link to a heading in another file opens that file at the heading", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/overview.md"));
    await page.locator("#doc a", { hasText: "Order term" }).click();
    await expect(heading(page)).toHaveText("Glossary", { timeout: 10_000 });
    expect(currentPath(page)).toBe("specs/requirements/glossary.md");
    await expect(page.locator("#doc h3", { hasText: "Order" })).toBeInViewport();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a link up a folder resolves, and the tree shows the file it opened", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/overview.md"));
    await page.locator("#doc a", { hasText: "a deep page" }).click();
    await expect(heading(page)).toHaveText("Leaf", { timeout: 10_000 });
    expect(currentPath(page)).toBe("specs/design/deep/nested/leaf.md");
    const link = page.locator('a.file-link[data-path="specs/design/deep/nested/leaf.md"]');
    await expect(link).toBeVisible();
    await expect(link).toHaveClass(/selected/);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("an in-page link scrolls to its heading; an external link leaves the Workbench alone", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 400 });
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/overview.md"));
    await expect(heading(page)).toHaveText("Overview", { timeout: 10_000 });
    await page.locator("#doc a", { hasText: "Back to scope" }).click();
    await expect(page.locator("#doc h3", { hasText: "Scope" })).toBeInViewport();
    expect(currentPath(page)).toBe("specs/requirements/overview.md");
    const external = page.locator("#doc a", { hasText: "example" });
    await expect(external).toHaveAttribute("href", "https://example.com/");
    await expect(external).not.toHaveAttribute("data-workbench-file", /.*/);
  });

  test("the table of contents lists the headings and jumps to one", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 400 });
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/overview.md"));
    const toggle = page.locator("#docTocToggle");
    await expect(toggle).toBeVisible({ timeout: 10_000 });
    await toggle.click();
    const toc = page.locator("#docToc");
    await expect(toc).toBeVisible();
    await expect(page.locator("#docTocList a")).toContainText(["Scope", "Actors", "Rules"]);
    await page.locator("#docTocList a", { hasText: "Rules" }).click();
    await expect(page.locator("#doc h3", { hasText: "Rules" })).toBeInViewport();
    await page.locator("#docTocClose").click();
    await expect(toc).toBeHidden();
  });

  test("editing a document: cancel keeps it; save writes it and shows the new text", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "specs/design/screens.md"));
    await expect(heading(page)).toHaveText("Screens", { timeout: 10_000 });
    await page.locator("#docEditToggle").click();
    const editor = page.locator("#docEditor");
    await expect(editor).toBeVisible();
    await expect(editor).toHaveValue(/# Screens/);
    await editor.fill("# Screens\n\nChanged and cancelled.\n");
    await page.locator("#docEditCancel").click();
    await expect(editor).toBeHidden();
    await expect(page.locator("#doc")).toContainText("The screens of the application.");

    await page.locator("#docEditToggle").click();
    await page.locator("#docEditor").fill("# Screens\n\nSaved from the browser.\n");
    await page.locator("#docEditSave").click();
    await expect(page.locator("#doc")).toContainText("Saved from the browser.", { timeout: 10_000 });
    await expect(page.locator("#docEditor")).toBeHidden();
    const { readFileSync } = await import("node:fs");
    expect(readFileSync(`${wb.app.appDir}/specs/design/screens.md`, "utf8")).toContain("Saved from the browser.");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("each kind of file is shown its own way", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toContainText("plain text line one", { timeout: 10_000 });

    await page.goto(fileUrl(wb.baseUrl, "notes/records.jsonl"));
    const table = page.locator("#doc table.jsonl-table");
    await expect(table).toBeVisible({ timeout: 10_000 });
    await expect(table.locator("th")).toHaveText(["at", "who", "what", "extra"]); // every line's fields
    await expect(table.locator("tbody tr")).toHaveCount(2);

    await page.goto(fileUrl(wb.baseUrl, "notes/data.json"));
    await expect(page.locator("#doc pre")).toContainText('"settings"', { timeout: 10_000 });

    await page.goto(fileUrl(wb.baseUrl, "assets/pixel.png"));
    const img = page.locator("#doc figure.doc-image img");
    await expect(img).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBe(1);

    await page.goto(fileUrl(wb.baseUrl, "assets/blob.bin"));
    await expect(page.locator("#doc")).toContainText("binary file", { timeout: 10_000 });

    await page.goto(fileUrl(wb.baseUrl, "notes/page.html"));
    const frame = page.frameLocator("#doc iframe.doc-page-frame");
    await expect(frame.locator("h1")).toHaveText("Hello page", { timeout: 10_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a file that is not there says so, and the Workbench stays usable", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/missing.md"));
    await expect(page.locator("#docTitle")).toHaveText("Could not open file", { timeout: 10_000 });
    await expect(page.locator("#doc")).toContainText("missing.md");
    await expect(page.locator("#docLiveBtn")).toBeHidden();
    await page.locator('.folder-toggle[data-node-id="Notes"]').click();
    await expect(heading(page)).toHaveText("Notes overview", { timeout: 10_000 });
  });

  test("a document changed on disk while open shows the new text", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "specs/design/screens.md"));
    await expect(heading(page)).toHaveText("Screens", { timeout: 10_000 });
    wb.app.write("specs/design/screens.md", "# Screens\n\nRewritten on disk.\n");
    await expect(page.locator("#doc")).toContainText("Rewritten on disk.", { timeout: 15_000 });
  });

  test("the title goes Home: the landing page", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toBeVisible({ timeout: 10_000 });
    await page.locator("#docTitle").click();
    await expect(heading(page)).toHaveText("Screens", { timeout: 10_000 }); // the tree's first file
  });
});
