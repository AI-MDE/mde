// The navigation tree (components/tree-nav.js): its structure from workbench.json's navigation,
// expanding and collapsing folders (one level at a time) and remembering it, selection following
// what is open, revealing a deep-linked file, folder views and READMEs, and following files that
// appear or disappear on disk.
import { test, expect } from "./fixtures.js";
import { collectPageErrors, fileUrl } from "./support.js";
import { bootCore } from "./core.js";

const folder = (page, nodeId) => page.locator(`.folder-toggle[data-node-id="${nodeId}"]`);
const children = (page, nodeId) => folder(page, nodeId).locator("xpath=following-sibling::div[contains(@class,'folder-children')][1]");
const fileLink = (page, rel) => page.locator(`a.file-link[data-path="${rel}"]`);
// Opens a folder (only if it is closed), and waits for it to show open.
const open = async (page, nodeId) => {
  const chevron = folder(page, nodeId).locator(".chevron");
  await expect(chevron).toHaveText(/[▸▾]/);
  if ((await chevron.textContent()) === "▸") await folder(page, nodeId).click();
  await expect(chevron).toHaveText("▾");
};

test.describe("tree", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootCore({ withGit: false }); });
  test.afterEach(async () => { await wb.close(); });

  test("shows the configured areas in order, every folder collapsed on a first visit", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(wb.baseUrl);
    await expect(page.locator("#tree > div > .folder-toggle .folder-label")).toHaveText(["Specs", "Work", "Notes", "Assets"], { timeout: 10_000 });
    for (const id of ["Specs", "Work", "Notes", "Assets"]) {
      await expect(folder(page, id).locator(".chevron")).toHaveText("▸");
      await expect(children(page, id)).toBeHidden();
    }
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("opening a folder shows one level: its own files and its subfolders, collapsed", async ({ page }) => {
    await page.goto(wb.baseUrl);
    await open(page, "Specs");
    await expect(children(page, "Specs").locator(":scope > div > .folder-toggle .folder-label")).toHaveText(["design", "requirements"]);
    await expect(children(page, "Specs/design")).toBeHidden();
    await open(page, "Specs/design");
    await expect(fileLink(page, "specs/design/screens.md")).toBeVisible();
    await expect(fileLink(page, "specs/design/screens.md")).toHaveText(/^screens/); // .md hidden
    await expect(children(page, "Specs/design/deep")).toBeHidden();
    // closing and reopening a parent shows its subfolders collapsed again
    await open(page, "Specs/design/deep");
    await folder(page, "Specs").click();
    await expect(children(page, "Specs")).toBeHidden();
    await open(page, "Specs");
    await expect(children(page, "Specs/design")).toBeHidden();
  });

  test("remembers opened folders across a reload, and forgets a folder that no longer exists", async ({ page }) => {
    await page.goto(wb.baseUrl);
    await open(page, "Notes");
    await open(page, "Assets");
    await folder(page, "Assets").click(); // closed again
    await page.reload();
    await expect(folder(page, "Notes").locator(".chevron")).toHaveText("▾", { timeout: 10_000 });
    await expect(fileLink(page, "notes/plain.txt")).toBeVisible();
    await expect(folder(page, "Assets").locator(".chevron")).toHaveText("▸");

    // a remembered folder that has since gone is dropped from what is remembered
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith("mde-workbench:tree-expanded:"));
      localStorage.setItem(key, JSON.stringify([...JSON.parse(localStorage.getItem(key)), "Specs/gone"]));
    });
    await page.reload();
    await expect(folder(page, "Notes").locator(".chevron")).toHaveText("▾", { timeout: 10_000 });
    const remembered = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith("mde-workbench:tree-expanded:"));
      return JSON.parse(localStorage.getItem(key));
    });
    expect(remembered).not.toContain("Specs/gone");
    expect(remembered).toContain("Notes");
  });

  test("clicking a file opens it and selects it; selecting another moves the selection", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(wb.baseUrl);
    await open(page, "Specs");
    await open(page, "Specs/requirements");
    await fileLink(page, "specs/requirements/overview.md").click();
    await expect(page.locator("#doc h2").first()).toHaveText("Overview", { timeout: 10_000 });
    await expect(fileLink(page, "specs/requirements/overview.md")).toHaveClass(/selected/);
    await expect(folder(page, "Specs/requirements")).toHaveClass(/selected/);
    expect(new URL(page.url()).searchParams.get("path")).toBe("specs/requirements/overview.md");

    await fileLink(page, "specs/requirements/glossary.md").click();
    await expect(page.locator("#doc h2").first()).toHaveText("Glossary");
    await expect(fileLink(page, "specs/requirements/glossary.md")).toHaveClass(/selected/);
    await expect(fileLink(page, "specs/requirements/overview.md")).not.toHaveClass(/selected/);
    await expect(page.locator(".file-link.selected")).toHaveCount(1);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a deep link opens the file and reveals it in the tree, every ancestor opened", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "specs/design/deep/nested/leaf.md"));
    await expect(page.locator("#doc h2").first()).toHaveText("Leaf", { timeout: 10_000 });
    const link = fileLink(page, "specs/design/deep/nested/leaf.md");
    await expect(link).toBeVisible();
    await expect(link).toHaveClass(/selected/);
    for (const id of ["Specs", "Specs/design", "Specs/design/deep", "Specs/design/deep/nested"]) {
      await expect(folder(page, id)).toHaveClass(/selected/);
      await expect(folder(page, id).locator(".chevron")).toHaveText("▾");
    }
  });

  test("a folder opens its view; a folder without one opens its README; a plain folder only toggles", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(wb.baseUrl);
    // the project's own view for Notes
    await folder(page, "Notes").click();
    await expect(page.locator("#doc h2").first()).toHaveText("Notes overview", { timeout: 10_000 });
    await expect(folder(page, "Notes")).toHaveAttribute("title", /overview/);
    // a built-in view (Specs > requirements)
    await open(page, "Specs");
    await folder(page, "Specs/requirements").click();
    await expect(page.locator("#docTitle")).not.toHaveText("Notes overview");
    // a README
    await open(page, "Specs/design");
    await folder(page, "Specs/design/deep").click();
    await expect(page.locator("#doc h2").first()).toHaveText("Deep designs", { timeout: 10_000 });
    await expect(folder(page, "Specs/design/deep")).toHaveAttribute("title", /README/);
    // a folder with neither leaves the open document as it is
    await folder(page, "Assets").click();
    await expect(fileLink(page, "assets/pixel.png")).toBeVisible();
    await expect(page.locator("#doc h2").first()).toHaveText("Deep designs");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a file added on disk appears in the tree, and one removed disappears, keeping what is open", async ({ page }) => {
    await page.goto(fileUrl(wb.baseUrl, "notes/plain.txt"));
    await expect(fileLink(page, "notes/plain.txt")).toHaveClass(/selected/, { timeout: 10_000 });
    wb.app.write("notes/added.md", "# Added\n");
    await expect(fileLink(page, "notes/added.md")).toBeVisible({ timeout: 15_000 });
    await expect(fileLink(page, "notes/plain.txt")).toHaveClass(/selected/);
    await expect(folder(page, "Notes").locator(".chevron")).toHaveText("▾");

    const { rmSync } = await import("node:fs");
    rmSync(`${wb.app.appDir}/notes/records.jsonl`);
    await expect(fileLink(page, "notes/records.jsonl")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator("#doc pre")).toContainText("plain text line one");
  });

  test("a tree that cannot load says so instead of staying blank", async ({ page }) => {
    await page.route("**/api/tree**", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "boom" }) }));
    await page.goto(wb.baseUrl);
    await expect(page.locator("#tree")).toContainText(/Error|boom/, { timeout: 10_000 });
  });

  test("the tree keeps its scroll position across a reload", async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 360 });
    await page.goto(wb.baseUrl);
    for (const id of ["Specs", "Specs/design", "Specs/requirements", "Work", "Notes", "Assets"]) await open(page, id);
    const container = page.locator(".left-scroll-section");
    const scrollable = await container.evaluate((el) => el.scrollHeight > el.clientHeight);
    test.skip(!scrollable, "the tree fits the window; nothing to scroll");
    await container.evaluate((el) => { el.scrollTop = 120; el.dispatchEvent(new Event("scroll")); });
    await page.waitForTimeout(100);
    await page.reload();
    await expect(folder(page, "Assets").locator(".chevron")).toHaveText("▾", { timeout: 10_000 });
    await expect.poll(() => container.evaluate((el) => el.scrollTop)).toBeGreaterThan(60);
  });
});

// The tree filter: find a concept by name, optionally of one type (only the types present), with
// the matches' folders open, an icon per concept type, and the user's own open folders untouched.
test.describe("tree filter", () => {
  let wb;
  const concept = (type, title) => `---\ntype: ${type}\ntitle: ${title}\n---\n\n# ${title}\n`;
  test.beforeEach(async () => {
    wb = await bootCore({ withGit: false, files: {
      "specs/requirements/entities/customer.md": concept("entity", "Customer"),
      "specs/requirements/entities/service-request.md": concept("entity", "Service Request"),
      "specs/requirements/roles/dispatcher.md": concept("role", "Dispatcher"),
    } });
  });
  test.afterEach(async () => { await wb.close(); });

  test("filters by name and by type, opens the matches' folders, and restores the user's folders when cleared", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(wb.baseUrl);
    await expect(folder(page, "Specs").locator(".chevron")).toHaveText("▸", { timeout: 10_000 });

    // Only the types present are offered.
    await page.locator("#treeFilterTypeButton").click();
    const types = page.locator("#treeFilterTypeList .tree-type-option");
    await expect(types).toHaveText([/All types/, /entity\s*3/, /role\s*1/]); // the core project's widget.json is an entity too
    // The icon column has the same width with or without an icon ("All types" has none).
    const widths = await types.locator(".tree-type-icon").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(new Set(widths).size).toBe(1);
    await page.keyboard.press("Escape");

    // By name: the match, with its folders open and its name highlighted; nothing else.
    await page.locator("#treeFilterText").fill("request");
    await expect(page.locator("#treeFilterCount")).toHaveText("1 match");
    await expect(fileLink(page, "specs/requirements/entities/service-request.md")).toBeVisible();
    await expect(fileLink(page, "specs/requirements/entities/customer.md")).toHaveCount(0);
    await expect(page.locator("#tree mark.tree-filter-mark")).toHaveText("request");
    await expect(fileLink(page, "specs/requirements/entities/service-request.md").locator(".tree-type-icon")).not.toHaveText("");

    // By type alone: every entity (the two specs and the core project's widget.json).
    await page.locator("#treeFilterText").fill("");
    await page.locator("#treeFilterTypeButton").click();
    await page.locator('#treeFilterTypeList .tree-type-option[data-type="entity"]').click();
    await expect(page.locator("#treeFilterTypeButton")).toContainText("entity");
    await expect(page.locator("#treeFilterCount")).toHaveText("3 matches");
    await expect(fileLink(page, "specs/requirements/roles/dispatcher.md")).toHaveCount(0);

    // Esc clears it: the tree is as the user left it (Specs closed), and stays that way on reload.
    await page.locator("#treeFilterText").press("Escape");
    await expect(page.locator("#treeFilterCount")).toBeHidden();
    await expect(folder(page, "Specs").locator(".chevron")).toHaveText("▸");
    await page.reload();
    await expect(folder(page, "Specs").locator(".chevron")).toHaveText("▸", { timeout: 10_000 });
    expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
  });

  test("/ focuses the filter from anywhere outside a text field", async ({ page }) => {
    await page.goto(wb.baseUrl);
    await expect(folder(page, "Specs")).toBeVisible({ timeout: 10_000 });
    await page.locator("body").press("/");
    await expect(page.locator("#treeFilterText")).toBeFocused();
  });
});

// ABEs in the tree: an ABE folder shows the ABE icon, and its Primary Entity is listed first, bold.
test.describe("tree ABEs", () => {
  let wb;
  test.beforeEach(async () => {
    const { ABE_FILES } = await import("../support/abe-fixture.js");
    wb = await bootCore({ withGit: false, files: ABE_FILES });
  });
  test.afterEach(async () => { await wb.close(); });

  test("an ABE folder has its icon and lists its Primary Entity first, in bold", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(wb.baseUrl);
    for (const id of ["Specs", "Specs/requirements", "Specs/requirements/capabilities", "Specs/requirements/capabilities/scheduling", "Specs/requirements/capabilities/scheduling/resource"]) await open(page, id);
    const abe = folder(page, "Specs/requirements/capabilities/scheduling/resource");
    await expect(abe.locator(".tree-type-icon")).not.toHaveText("");
    await expect(folder(page, "Specs/requirements/capabilities/scheduling/use-cases").locator(".tree-type-icon")).toHaveCount(0);
    const files = children(page, "Specs/requirements/capabilities/scheduling/resource").locator(":scope > .file-row a.file-link");
    await expect(files.first()).toHaveAttribute("data-path", "specs/requirements/capabilities/scheduling/resource/resource.md");
    await expect(files.first()).toHaveClass(/file-link-primary/);
    await expect(files.nth(1)).not.toHaveClass(/file-link-primary/);
    expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
  });
});

// Closing a folder that has a README also shows the README, which is inside the folder: the
// folder must stay closed, not be revealed straight back open.
test.describe("tree close", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootCore({ withGit: false }); });
  test.afterEach(async () => { await wb.close(); });

  test("a folder with a README, once opened, can be closed again and stays closed", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(wb.baseUrl);
    for (const id of ["Specs", "Specs/design", "Specs/design/deep"]) await open(page, id);
    await expect(page.locator("#docTitle")).toContainText(/deep|README/i, { timeout: 10_000 });
    await folder(page, "Specs/design/deep").click();
    await expect(folder(page, "Specs/design/deep").locator(".chevron")).toHaveText("▸");
    await page.waitForTimeout(800); // the README it opened has loaded and been revealed by now
    await expect(folder(page, "Specs/design/deep").locator(".chevron")).toHaveText("▸");
    await expect(children(page, "Specs/design/deep")).toBeHidden();

    // Moving to another page and back into the folder by a link still reveals it.
    await fileLink(page, "specs/design/screens.md").click();
    await expect(page.locator("#docTitle")).toContainText(/screens/i);
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
