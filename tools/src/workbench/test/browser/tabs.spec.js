// Document tabs (components/doc-tabs.js): one preview tab that the next page replaces; a tab kept
// by its 📌, a double-click on it, a double-click in the tree, Ctrl+click, or a middle click; the
// next page then opening a new preview; a page already open activating its tab; switching; closing;
// the tabs surviving a reload. Opening a folder in the tree opens its view: a page like any other.
import { test, expect } from "./fixtures.js";
import { collectPageErrors, fileUrl } from "./support.js";
import { bootCore } from "./core.js";

const fileLink = (page, rel) => page.locator(`a.file-link[data-path="${rel}"]`);
const tabs = (page) => page.locator(".doc-tab");
const keptTabs = (page) => page.locator(".doc-tab:not(.preview)");
const previewTab = (page) => page.locator(".doc-tab.preview");
const activeTab = (page) => page.locator(".doc-tab.active .doc-tab-name");
const tabNamed = (page, name) => page.locator(".doc-tab", { hasText: name });
// Opens tree folders, each only if closed (opening a folder opens its view, in the preview tab).
const openFolders = async (page, ...ids) => {
  for (const id of ids) {
    const chevron = page.locator(`.folder-toggle[data-node-id="${id}"] .chevron`);
    await expect(chevron).toHaveText(/[▸▾]/);
    if ((await chevron.textContent()) === "▸") await page.locator(`.folder-toggle[data-node-id="${id}"]`).click();
    await expect(chevron).toHaveText("▾");
  }
};

test.describe("document tabs", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootCore({ withGit: false }); });
  test.afterEach(async () => { await wb.close(); });

  test("one preview tab, replaced by the next page; 📌 and a double-click on the tab keep it, and the next page opens a new preview", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/glossary.md"));
    await expect(activeTab(page)).toHaveText(/glossary/, { timeout: 10_000 });
    await expect(tabs(page)).toHaveCount(1);
    await expect(previewTab(page)).toHaveCount(1);
    await expect(page.locator(".doc-tab.preview .doc-tab-keep")).toBeVisible();

    await openFolders(page, "Specs", "Specs/design");
    await fileLink(page, "specs/design/screens.md").click();
    await expect(activeTab(page)).toHaveText(/screens/);
    await expect(tabs(page)).toHaveCount(1); // the preview, replaced
    await expect(previewTab(page)).toHaveCount(1);

    await page.locator(".doc-tab.preview .doc-tab-keep").click(); // 📌
    await expect(keptTabs(page)).toHaveCount(1);
    await expect(previewTab(page)).toHaveCount(0);
    await expect(page.locator(".doc-tab-keep")).toHaveCount(0);

    await openFolders(page, "Specs/requirements");
    await fileLink(page, "specs/requirements/glossary.md").click();
    await expect(activeTab(page)).toHaveText(/glossary/);
    await expect(tabNamed(page, "screens")).toHaveCount(1); // the kept one stays
    await expect(previewTab(page)).toHaveCount(1); // the next page, in a new preview

    await page.locator(".doc-tab.preview").dblclick();
    await expect(previewTab(page)).toHaveCount(0);
    await expect(keptTabs(page)).toHaveCount(2);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a double-click in the tree, Ctrl+click, and a middle click open a kept tab; a page already open goes to its tab", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "specs/requirements/glossary.md"));
    await expect(activeTab(page)).toHaveText(/glossary/, { timeout: 10_000 });
    await openFolders(page, "Specs", "Specs/design", "Specs/design/deep", "Specs/design/deep/nested");

    await fileLink(page, "specs/design/screens.md").dblclick();
    await expect(activeTab(page)).toHaveText(/screens/);
    await expect(page.locator(".doc-tab.active")).not.toHaveClass(/preview/);

    await fileLink(page, "specs/design/deep/nested/leaf.md").click({ modifiers: ["Control"] });
    await expect(activeTab(page)).toHaveText(/leaf/);
    await expect(page.locator(".doc-tab.active")).not.toHaveClass(/preview/);

    await fileLink(page, "specs/design/deep/README.md").click({ button: "middle" });
    await expect(page.locator(".doc-tab.active")).not.toHaveClass(/preview/);
    await expect(keptTabs(page)).toHaveCount(3);

    const count = await tabs(page).count();
    await fileLink(page, "specs/design/screens.md").click();
    await expect(activeTab(page)).toHaveText(/screens/);
    await expect(tabs(page)).toHaveCount(count); // its tab, not another
  });

  test("pages with the same name in different folders each keep their own tab, which says its folder", async ({ page }) => {
    await wb.close();
    wb = await bootCore({ withGit: false, files: { "specs/requirements/README.md": "# Requirements\n\nThe requirements' README.\n" } });
    await page.goto(fileUrl(wb.baseUrl, "specs/design/deep/README.md"));
    await expect(page.locator("#doc")).toContainText("This folder's README.", { timeout: 10_000 });
    await page.locator(".doc-tab.preview .doc-tab-keep").click();
    await openFolders(page, "Specs", "Specs/requirements");
    await fileLink(page, "specs/requirements/README.md").click({ modifiers: ["Control"] });
    await expect(page.locator("#doc")).toContainText("The requirements' README.");

    const readmes = page.locator(".doc-tab", { hasText: "README" });
    await expect(readmes).toHaveCount(2);
    await expect(readmes.locator(".doc-tab-where")).toHaveText(["deep", "requirements"]);

    await readmes.first().click();
    await expect(page.locator("#doc")).toContainText("This folder's README.");
    await readmes.last().click();
    await expect(page.locator("#doc")).toContainText("The requirements' README.");
    await expect(readmes).toHaveCount(2);
  });

  test("switching tabs opens the page held, closing one leaves the others, and the tabs survive a reload", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "specs/design/screens.md"));
    await expect(activeTab(page)).toHaveText(/screens/, { timeout: 10_000 });
    await page.locator(".doc-tab.preview .doc-tab-keep").click();
    await openFolders(page, "Specs", "Specs/requirements");
    await fileLink(page, "specs/requirements/glossary.md").click({ modifiers: ["Control"] });
    await expect(activeTab(page)).toHaveText(/glossary/);

    await tabNamed(page, "screens").click();
    await expect(page.locator("#doc")).toContainText("The screens of the application.");
    await expect(page).toHaveURL(/screens\.md/);

    await page.reload();
    await expect(tabNamed(page, "glossary")).toHaveCount(1, { timeout: 10_000 });
    await expect(tabNamed(page, "screens")).toHaveCount(1);

    await tabNamed(page, "glossary").click();
    await expect(activeTab(page)).toHaveText(/glossary/);
    await page.locator(".doc-tab.active .doc-tab-close").click();
    await expect(tabNamed(page, "glossary")).toHaveCount(0);
    await expect(tabNamed(page, "screens")).toHaveCount(1);
  });
});
