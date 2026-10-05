// The core Workbench against a full, real project (the test bed, see testbed.js): every document
// opens, every link in them leads somewhere, every folder opens, and moving around a large tree
// keeps working — the cases a small fixture cannot show.
import { test, expect } from "./fixtures.js";
import { collectPageErrors, fileUrl } from "./support.js";
import { bootTestbed, testbedAvailable, treeEntries } from "./testbed.js";

test.skip(!testbedAvailable, "no test bed (C:/mde/ws/hr-testbed or MDE_TESTBED)");

test.describe("real project", () => {
  let tb;
  test.beforeEach(async () => { tb = await bootTestbed(); });
  test.afterEach(async () => { await tb.close(); });

  test("opens with its configured areas and no errors", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(tb.baseUrl);
    await expect(page.locator("#tree > div > .folder-toggle .folder-label")).toHaveText(["Specs", "Evidence", "Work", "App", "Method"], { timeout: 15_000 });
    await expect(page.locator("#doc")).not.toBeEmpty();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("every document in the tree opens without an error, and every link in them leads to a file", async ({ page }) => {
    test.setTimeout(900_000);
    const { files } = await treeEntries(tb.baseUrl);
    expect(files.length).toBeGreaterThan(100);
    const problems = [];
    const linkFrom = new Map(); // link target -> a document that links to it
    const errors = collectPageErrors(page);
    await page.goto(tb.baseUrl);
    await expect(page.locator("#tree .folder-toggle").first()).toBeVisible({ timeout: 15_000 });
    for (const file of files) {
      errors.length = 0;
      // in-app navigation, as a click on a link does (loadFile through the browser history)
      await page.evaluate((p) => { history.pushState({ workbenchView: true, path: p }, "", `?path=${encodeURIComponent(p)}`); dispatchEvent(new PopStateEvent("popstate", { state: { workbenchView: true, path: p } })); }, file);
      try {
        await expect(page.locator("#docTitle")).not.toHaveText(/^(Could not open file|Loading…)?$/, { timeout: 10_000 });
        await expect.poll(() => page.evaluate(() => new URL(location.href).searchParams.get("path"))).toBe(file);
      } catch (error) { problems.push(`${file}: ${String(error.message).split("\n")[0]}`); }
      const links = await page.locator("#doc a[data-workbench-file]").evaluateAll((all) => all.map((a) => a.dataset.workbenchFile));
      for (const target of links) if (!linkFrom.has(target)) linkFrom.set(target, file);
      const title = await page.locator("#docTitle").textContent();
      if (title === "Could not open file") problems.push(`${file}: could not open (${await page.locator("#doc").textContent()})`);
      // A project's own HTML page runs sandboxed in a frame; what it does in there (a dev-server
      // page that cannot run alone, a report that wants storage) is the page's, not the Workbench's.
      if (/\.html?$/i.test(file)) await expect(page.locator("#doc iframe.doc-page-frame")).toBeVisible();
      else if (errors.length) problems.push(`${file}: ${errors.join("; ")}`);
    }
    // Every link met on the way is resolved by the Workbench to a clean path inside the project (no
    // "..", no "#", nothing %-escaped). Whether its file is there is the project's content: links
    // to nothing are listed in the report, not failed — the test bed is a frozen copy of a project.
    expect(linkFrom.size).toBeGreaterThan(20);
    const dangling = [];
    for (const [target, from] of linkFrom) {
      if (/(^|\/)\.\.?(\/|$)|#|%[0-9a-f]{2}|^\//i.test(target)) problems.push(`${from}: a link resolved to "${target}"`);
      const res = await page.request.get(`${tb.baseUrl}/api/file?path=${encodeURIComponent(target)}`);
      if (res.status() >= 500) problems.push(`${from} -> ${target}: the server failed (${res.status()})`);
      else if (!res.ok()) dangling.push(`${from} -> ${target}`);
    }
    if (dangling.length) test.info().annotations.push({ type: "links to nothing (project content)", description: dangling.join("\n") });
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("every folder opens, its view or its contents, without an error", async ({ page }) => {
    test.setTimeout(300_000);
    const { folders } = await treeEntries(tb.baseUrl);
    const errors = collectPageErrors(page);
    await page.goto(tb.baseUrl);
    await expect(page.locator("#tree .folder-toggle").first()).toBeVisible({ timeout: 15_000 });
    const problems = [];
    for (const { id } of folders) {
      const header = page.locator(`.folder-toggle[data-node-id="${id}"]`);
      if (!(await header.isVisible())) continue; // inside a folder this walk has not opened
      errors.length = 0;
      const chevron = header.locator(".chevron");
      if ((await chevron.textContent()) === "▸") await header.click();
      else { await header.click(); await header.click(); }
      try { await expect(chevron).toHaveText("▾", { timeout: 5_000 }); } catch { problems.push(`${id}: did not open`); }
      await page.waitForTimeout(50);
      if ((await page.locator("#docTitle").textContent()) === "Could not open file") problems.push(`${id}: its view could not open`);
      if (errors.length) problems.push(`${id}: ${errors.join("; ")}`);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("the named views work on the real model", async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectPageErrors(page);
    await page.goto(tb.baseUrl);
    await expect(page.locator("#tree .folder-toggle").first()).toBeVisible({ timeout: 15_000 });
    await page.locator('.nav-shortcut[data-nav-kind="types"]').click();
    await expect(page.locator("#doc")).toContainText(/entity/i, { timeout: 10_000 });
    await page.locator('.nav-shortcut[data-nav-kind="tags"]').click();
    await expect(page.locator(".nav-shortcut.selected")).toHaveAttribute("data-nav-kind", "tags");
    await page.locator('.nav-shortcut[data-nav-kind="graph"]').click();
    await expect(page.locator(".nav-shortcut.selected")).toHaveAttribute("data-nav-kind", "graph");
    await expect(page.locator("#doc")).not.toBeEmpty();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("search finds a real entity and opens it", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto(tb.baseUrl);
    await expect(page.locator("#tree .folder-toggle").first()).toBeVisible({ timeout: 15_000 });
    await page.locator("#searchBox, input[placeholder^='Search']").first().fill("Employee");
    const result = page.locator("#searchResults a, #searchResults [data-path], #searchResults li").first();
    await expect(result).toBeVisible({ timeout: 10_000 });
    await result.click();
    await expect(page.locator("#docTitle")).toContainText(/employee/i, { timeout: 10_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
