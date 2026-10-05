// Choosing a project, on the real multi-project server (main.ts): the header's project switcher
// (components/project-switcher.js), the picker page (public/picker), and each tab staying on its
// own project when two are open at once.
import { test, expect } from "./fixtures.js";
import { collectPageErrors } from "./support.js";
import { bootMultiProject } from "./core.js";

const switcher = (page) => page.locator("#projectSwitcherBtn");
const menu = (page) => page.locator("#projectSwitcherMenu");
const treeLink = (page, rel) => page.locator(`a.file-link[data-path="${rel}"]`);
const name = (app) => app.appDir.replace(/\\/g, "/").split("/").pop();

async function showRequirements(page) {
  for (const id of ["Specs", "Specs/requirements"]) {
    const chevron = page.locator(`.folder-toggle[data-node-id="${id}"] .chevron`);
    await expect(chevron).toHaveText(/[▸▾]/, { timeout: 10_000 });
    if ((await chevron.textContent()) === "▸") await page.locator(`.folder-toggle[data-node-id="${id}"]`).click();
  }
}

test.describe("project selector", () => {
  let mp;
  test.beforeEach(async () => { mp = await bootMultiProject({ count: 2 }); });
  test.afterEach(async () => { await mp.close(); });

  test("the switcher names the open project and lists every registered one, the open one marked", async ({ page }) => {
    const errors = collectPageErrors(page);
    const [a, b] = mp.apps;
    await page.goto(mp.folderUrl(a));
    await expect(switcher(page).locator(".project-switcher-label")).toHaveText(name(a), { timeout: 10_000 });
    await expect(switcher(page)).toHaveAttribute("title", /app-/);
    await switcher(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(switcher(page)).toHaveAttribute("aria-expanded", "true");
    await expect(menu(page).locator(".project-switcher-item")).toHaveCount(2);
    await expect(menu(page).locator(".project-switcher-item.current .project-switcher-path")).toContainText(name(a));
    await expect(menu(page).locator(".project-switcher-item:not(.current) .project-switcher-path")).toContainText(name(b));
    // Escape closes it; so does a click elsewhere; the button toggles it
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await switcher(page).click();
    await page.locator("#doc").click();
    await expect(menu(page)).toBeHidden();
    await switcher(page).click();
    await switcher(page).click();
    await expect(menu(page)).toBeHidden();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("choosing another project opens it: its own tree, its own name", async ({ page }) => {
    const [a, b] = mp.apps;
    await page.goto(mp.folderUrl(a));
    await showRequirements(page);
    await expect(treeLink(page, "specs/requirements/only-in-a.md")).toBeVisible();
    await switcher(page).click();
    await menu(page).locator(".project-switcher-item:not(.current)").click();
    await expect(switcher(page).locator(".project-switcher-label")).toHaveText(name(b), { timeout: 10_000 });
    await showRequirements(page);
    await expect(treeLink(page, "specs/requirements/only-in-b.md")).toBeVisible();
    await expect(treeLink(page, "specs/requirements/only-in-a.md")).toHaveCount(0);
  });

  test("Open folder… refuses a path that is not a project, on the page", async ({ page }) => {
    await page.goto(mp.folderUrl(mp.apps[0]));
    await switcher(page).click();
    await menu(page).locator('[data-switcher-action="open"]').click();
    const input = menu(page).locator(".project-switcher-form input");
    await expect(input).toHaveAttribute("placeholder", /existing project/);
    await input.press("Enter"); // empty: nothing happens
    await expect(menu(page).locator(".project-switcher-error")).toBeHidden();
    await input.fill("Z:/nowhere/at/all");
    await input.press("Enter");
    await expect(menu(page).locator(".project-switcher-error")).toContainText("No mde.json", { timeout: 10_000 });
    // switching to New folder… clears the error
    await menu(page).locator('[data-switcher-action="new"]').click();
    await expect(menu(page).locator(".project-switcher-error")).toBeHidden();
  });

  test("the switcher reports a server it cannot reach", async ({ page }) => {
    await page.goto(mp.folderUrl(mp.apps[0]));
    await page.route("**/picker/open", (route) => route.abort());
    await page.route("**/picker/projects", (route) => route.abort());
    await switcher(page).click();
    await expect(menu(page).locator(".project-switcher-empty")).toBeVisible();
    await menu(page).locator('[data-switcher-action="open"]').click();
    await menu(page).locator(".project-switcher-form input").fill("C:/any");
    await menu(page).locator(".project-switcher-form input").press("Enter");
    await expect(menu(page).locator(".project-switcher-error")).toContainText("Could not reach the server", { timeout: 10_000 });
  });

  test("Open folder… opens a project by its path, and says so when the path is not one", async ({ page }) => {
    const [a, b] = mp.apps;
    await page.goto(mp.folderUrl(a));
    await switcher(page).click();
    await menu(page).locator('[data-switcher-action="open"]').click();
    const input = menu(page).locator(".project-switcher-form input");
    await expect(input).toBeFocused();
    await input.fill(`${a.appDir}/no-such-folder`);
    await input.press("Enter");
    await expect(menu(page).locator(".project-switcher-error")).toBeVisible({ timeout: 10_000 });
    await expect(menu(page).locator(".project-switcher-error")).not.toBeEmpty();

    await input.fill(b.appDir);
    await input.press("Enter");
    await expect(switcher(page).locator(".project-switcher-label")).toHaveText(name(b), { timeout: 10_000 });
  });

  test("New folder… takes the path to the setup wizard for it", async ({ page }) => {
    await page.goto(mp.folderUrl(mp.apps[0]));
    await switcher(page).click();
    await menu(page).locator('[data-switcher-action="new"]').click();
    const input = menu(page).locator(".project-switcher-form input");
    await expect(input).toHaveAttribute("placeholder", /new or empty/);
    await input.fill("C:/somewhere/brand-new");
    await Promise.all([page.waitForURL(/\/new\?folder=/), input.press("Enter")]);
    expect(new URL(page.url()).searchParams.get("folder")).toBe("C:/somewhere/brand-new");
  });

  test("two tabs on two projects each stay on their own project", async ({ page, context }) => {
    const [a, b] = mp.apps;
    await page.goto(mp.folderUrl(a));
    await showRequirements(page);
    const other = await context.newPage();
    await other.goto(mp.folderUrl(b)); // the project cookie now names b
    await showRequirements(other);
    await expect(treeLink(other, "specs/requirements/only-in-b.md")).toBeVisible();

    // the first tab keeps reading project a, whatever the cookie says
    await treeLink(page, "specs/requirements/only-in-a.md").click();
    await expect(page.locator("#doc h2").first()).toHaveText("Only in project A", { timeout: 10_000 });
    await page.locator('.nav-shortcut[data-nav-kind="types"]').click();
    await expect(page.locator(".nav-shortcut.selected")).toHaveAttribute("data-nav-kind", "types", { timeout: 10_000 });
    const model = await page.evaluate(async () => (await fetch(`/model?folder=${encodeURIComponent(document.body.dataset.projectRoot)}`)).ok);
    expect(model).toBe(true);
    await page.reload();
    await expect(page.locator(".project-switcher-label")).toHaveText(name(a), { timeout: 10_000 });
    await other.close();
  });
});

test.describe("picker page", () => {
  let mp;
  test.beforeEach(async () => { mp = await bootMultiProject({ count: 2 }); });
  test.afterEach(async () => { await mp.close(); });

  test("lists the registered projects; choosing one opens it", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(`${mp.baseUrl}/picker`);
    const items = page.locator("#project-list a");
    await expect(items).toHaveCount(2, { timeout: 10_000 });
    await items.filter({ hasText: name(mp.apps[1]) }).click();
    await expect(page.locator(".project-switcher-label")).toHaveText(name(mp.apps[1]), { timeout: 10_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a path that is not a project is refused on the page itself", async ({ page }) => {
    await page.goto(`${mp.baseUrl}/picker`);
    await expect(page.locator("#project-list a")).toHaveCount(2, { timeout: 10_000 });
    await page.locator("#open-path").fill("   ");
    await page.locator("#open-form button, #open-form [type=submit]").first().click();
    await expect(page.locator("#open-error")).toBeHidden();
    await page.locator("#open-path").fill("Z:/nowhere/at/all");
    await page.locator("#open-form button, #open-form [type=submit]").first().click();
    await expect(page.locator("#open-error")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#open-error")).toContainText("No mde.json");
  });

  test("with no projects registered, it says so", async ({ page }) => {
    const { readdirSync, rmSync } = await import("node:fs");
    for (const f of readdirSync(mp.registry)) rmSync(`${mp.registry}/${f}`, { force: true });
    await page.goto(`${mp.baseUrl}/picker`);
    await expect(page.locator("#project-list")).toContainText("No projects yet", { timeout: 10_000 });
  });

  test("a server that cannot list projects is reported", async ({ page }) => {
    await page.route("**/picker/projects", (route) => route.abort());
    await page.goto(`${mp.baseUrl}/picker`);
    await expect(page.locator("#project-list")).toContainText("Could not load projects", { timeout: 10_000 });
  });

  test("opens a project by path, says so for a path that is not one, and starts a new one", async ({ page }) => {
    await page.goto(`${mp.baseUrl}/picker`);
    await page.locator("#open-path").fill("Z:/nowhere/at/all");
    await page.locator("#open-form button, #open-form [type=submit]").first().click();
    await expect(page.locator("#open-error")).toBeVisible({ timeout: 10_000 });

    await page.locator("#open-path").fill(mp.apps[0].appDir);
    await page.locator("#open-form button, #open-form [type=submit]").first().click();
    await expect(page.locator(".project-switcher-label")).toHaveText(name(mp.apps[0]), { timeout: 10_000 });

    await page.goto(`${mp.baseUrl}/picker`);
    await page.locator("#new-path").fill("C:/somewhere/new-app");
    await Promise.all([page.waitForURL(/\/new\?folder=/), page.locator("#new-form button, #new-form [type=submit]").first().click()]);
  });
});
