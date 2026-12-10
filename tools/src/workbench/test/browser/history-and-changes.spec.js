// Moving between nodes — back and forward, reload, the named views — and the Changed files panel:
// the files changed on disk while the Workbench is open, newest first, each opening when clicked.
import fs from "node:fs";
import { test, expect } from "./fixtures.js";
import { collectPageErrors, fileUrl } from "./support.js";
import { bootCore } from "./core.js";

const heading = (page) => page.locator("#doc h2").first();
const currentPath = (page) => new URL(page.url()).searchParams.get("path");
const selected = (page) => page.locator(".file-link.selected");

test.describe("navigation between nodes", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootCore({ withGit: false }); });
  test.afterEach(async () => { await wb.close(); });

  test("back and forward move between documents, with the URL and the tree selection", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/overview.md"));
    await expect(heading(page)).toHaveText("Overview", { timeout: 10_000 });
    await page.locator("#doc a", { hasText: "Glossary" }).click();
    await expect(heading(page)).toHaveText("Glossary");
    await page.locator('.folder-toggle[data-node-id="Notes"]').click();
    await expect(heading(page)).toHaveText("Notes overview");

    await page.goBack();
    await expect(heading(page)).toHaveText("Glossary");
    expect(currentPath(page)).toBe("specs/requirements/glossary.md");
    await expect(selected(page)).toHaveAttribute("data-path", "specs/requirements/glossary.md");
    await page.goBack();
    await expect(heading(page)).toHaveText("Overview");
    await expect(selected(page)).toHaveAttribute("data-path", "specs/requirements/overview.md");
    await page.goForward();
    await expect(heading(page)).toHaveText("Glossary");
    await page.goForward();
    await expect(heading(page)).toHaveText("Notes overview");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("opening the document already open adds no history step", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toBeVisible({ timeout: 10_000 });
    const before = await page.evaluate(() => history.length);
    await page.locator('a.file-link[data-path="notes/plain.txt"]').click();
    await page.locator('a.file-link[data-path="notes/plain.txt"]').click();
    await expect(page.locator("#doc pre")).toBeVisible();
    expect(await page.evaluate(() => history.length)).toBe(before);
  });

  test("a reload keeps the open document", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "specs/design/screens.md"));
    await expect(heading(page)).toHaveText("Screens", { timeout: 10_000 });
    await page.locator('.folder-toggle[data-node-id="Work"]').click();
    await page.locator('.folder-toggle[data-node-id="Work/current"]').click();
    await page.locator('a.file-link[data-path="work/current/status.md"]').click();
    await expect(heading(page)).toHaveText("Status");
    await page.reload();
    await expect(heading(page)).toHaveText("Status", { timeout: 10_000 });
    await expect(selected(page)).toHaveAttribute("data-path", "work/current/status.md");
  });

  test("the named views (Types, Tags, Graph) are steps like documents, and their shortcut shows which is open", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toBeVisible({ timeout: 10_000 });
    for (const kind of ["types", "tags", "graph"]) {
      await page.locator(`.nav-shortcut[data-nav-kind="${kind}"]`).click();
      await expect(page.locator(`.nav-shortcut[data-nav-kind="${kind}"]`)).toHaveClass(/selected/, { timeout: 10_000 });
      await expect(page.locator(".nav-shortcut.selected")).toHaveCount(1);
    }
    await page.goBack();
    await expect(page.locator('.nav-shortcut[data-nav-kind="tags"]')).toHaveClass(/selected/, { timeout: 10_000 });
    await page.goBack();
    await page.goBack();
    await expect(page.locator("#doc pre")).toContainText("plain text line one", { timeout: 10_000 });
    await expect(page.locator(".nav-shortcut.selected")).toHaveCount(0);
    expect(errors, errors.join("\n")).toEqual([]);
  });
});

test.describe("changed files", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootCore({ withGit: false, changedFiles: true }); });
  test.afterEach(async () => { await wb.close(); });

  const list = (page) => page.locator("#changesList .changes-path");

  test("lists files changed on disk, newest first; a file changed again moves to the top", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#changes-section")).toBeHidden();

    wb.app.write("specs/design/screens.md", "# Screens\n\nOne.\n");
    await expect(list(page)).toHaveText(["specs/design/screens.md"], { timeout: 15_000 });
    wb.app.write("specs/requirements/glossary.md", "# Glossary\n\nTwo.\n");
    await expect(list(page)).toHaveText(["specs/requirements/glossary.md", "specs/design/screens.md"], { timeout: 15_000 });
    wb.app.write("specs/design/screens.md", "# Screens\n\nThree.\n");
    await expect(list(page)).toHaveText(["specs/design/screens.md", "specs/requirements/glossary.md"], { timeout: 15_000 });
  });

  test("a changed file opens when clicked, showing its new text", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toBeVisible({ timeout: 10_000 });
    wb.app.write("specs/requirements/glossary.md", "# Glossary\n\nEdited elsewhere.\n");
    await list(page).first().click({ timeout: 15_000 });
    await expect(page.locator("#doc")).toContainText("Edited elsewhere.", { timeout: 10_000 });
    expect(currentPath(page)).toBe("specs/requirements/glossary.md");
    await expect(selected(page)).toHaveAttribute("data-path", "specs/requirements/glossary.md");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a new file is listed and opens; × hides the list; Refresh clears it and reloads the tree", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toBeVisible({ timeout: 10_000 });
    wb.app.write("notes/fresh.md", "# Fresh\n\nNew file.\n");
    await expect(list(page)).toHaveText(["notes/fresh.md"], { timeout: 15_000 });
    await list(page).first().click();
    await expect(heading(page)).toHaveText("Fresh", { timeout: 10_000 });
    await expect(page.locator('a.file-link[data-path="notes/fresh.md"]')).toHaveClass(/selected/);

    await page.locator("#changesDismiss").click();
    await expect(page.locator("#changes-section")).toBeHidden();

    wb.app.write("notes/second.md", "# Second\n");
    await expect(list(page)).toHaveText(["notes/second.md"], { timeout: 15_000 }); // a fresh list, not the dismissed one
    await page.locator("#changesRefresh").click();
    await expect(page.locator("#changes-section")).toBeHidden();
    await expect(page.locator('a.file-link[data-path="notes/second.md"]')).toBeVisible();
  });

  test("a removed file is listed; opening it says it is gone", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(page.locator("#doc pre")).toBeVisible({ timeout: 10_000 });
    fs.rmSync(`${wb.app.appDir}/notes/data.json`);
    await expect(list(page)).toHaveText(["notes/data.json"], { timeout: 15_000 });
    await list(page).first().click();
    await expect(page.locator("#docTitle")).toHaveText("Could not open file", { timeout: 10_000 });
  });
});
