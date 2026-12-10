import { test, expect } from "./fixtures.js";
import fs from "node:fs";
import path from "node:path";
import { bootWorkbench, fileUrl } from "./support.js";
import { fillDocEditor, docEditorText } from "./editor.js";

test("document saves use versions and preserve edits on conflict", async ({ page }) => {
  const fixture = await bootWorkbench();
  fixture.app.write("edit.md", "# Original\n");
  try {
    await page.goto(fileUrl(fixture.server.baseUrl, "edit.md"));
    await expect(page.locator("#doc")).toContainText("Original");
    expect(fixture.server.bundle.runtime.status).toBe("unloaded");
    await page.locator("#docEditToggle").click();
    await fillDocEditor(page, "# My edit\n");
    fixture.app.write("edit.md", "# External edit\n");
    const alert = page.waitForEvent("dialog").then(async dialog => {
      const message = dialog.message();
      await dialog.accept();
      return message;
    });
    await page.locator("#docEditSave").click();
    expect(await alert).toContain("changed since it was opened");
    await expect.poll(() => docEditorText(page)).toBe("# My edit\n");
    expect(fs.readFileSync(path.join(fixture.app.appDir, "edit.md"), "utf8")).toContain("External edit");
    await page.reload();
    await expect(page.locator("#doc")).toContainText("External edit");
    await page.locator("#docEditToggle").click();
    await fillDocEditor(page, "# Reconciled\n");
    await page.locator("#docEditSave").click();
    await expect(page.locator("#doc")).toContainText("Reconciled");
    expect(fs.readFileSync(path.join(fixture.app.appDir, "edit.md"), "utf8")).toContain("Reconciled");
  } finally { await page.close(); await fixture.close(); }
});

test("leaving a loading document cancels it before it can replace the new view", async ({ page }) => {
  const fixture = await bootWorkbench();
  fixture.app.write("first.md", "# First\n");
  fixture.app.write("slow.md", "# Obsolete\n");
  try {
    await page.goto(fileUrl(fixture.server.baseUrl, "first.md"));
    await expect(page.locator("#doc")).toContainText("First");
    await page.route("**/api/file?**", async route => {
      if (new URL(route.request().url()).searchParams.get("path") === "slow.md") {
        await new Promise(resolve => setTimeout(resolve, 350));
      }
      await route.continue().catch(() => {});
    });
    await page.evaluate(async () => {
      const docs = await import("/views/doc-viewer.js");
      const concepts = await import("/views/concepts-view.js");
      await Promise.all([docs.loadFile("slow.md"), concepts.loadTypesView()]);
    });
    await expect(page.locator("#docTitle")).toHaveText("Types");
    await expect(page.locator(".types-view")).toBeVisible();
    await expect(page.locator("#doc")).not.toContainText("Obsolete");
  } finally { await page.close(); await fixture.close(); }
});
