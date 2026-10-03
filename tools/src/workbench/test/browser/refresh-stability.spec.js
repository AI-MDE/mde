import { test, expect } from "@playwright/test";
import { bootWorkbench, fileUrl } from "./support.js";

test("unchanged refresh preserves document and details nodes; changed content still renders", async ({ page }) => {
  const fixture = await bootWorkbench();
  fixture.app.write("stable.md", "# Stable page\n\n[Related](related.md)\n");
  fixture.app.write("related.md", "# Related\n");
  try {
    await page.goto(fileUrl(fixture.server.baseUrl, "stable.md"));
    await expect(page.locator("#doc")).toContainText("Stable page");
    await expect(page.locator("#detailsDerivesFrom")).not.toContainText("Loading");
    await expect(page.locator("#detailsPanel .details-facts")).toContainText("stable.md");
    await page.evaluate(() => {
      window.savedHeading = document.querySelector("#doc h1");
      window.savedDetails = document.querySelector("#detailsPanel .details-facts");
      document.querySelector("#detailsDerivesFrom").closest("details").open = false;
    });
    // Exercise the same loadFile path used by a background rebuild, including the
    // forced metadata refresh. Await the latter explicitly to check its completed DOM.
    await page.evaluate(async () => {
      const docs = await import("/views/doc-viewer.js");
      const details = await import("/components/file-details.js");
      await docs.loadFile("stable.md", { historyMode: "replace" });
      await details.loadFileDetails("stable.md", { force: true });
    });
    expect(await page.evaluate(() => ({
      documentStable: window.savedHeading === document.querySelector("#doc h1"),
      detailsStable: window.savedDetails === document.querySelector("#detailsPanel .details-facts"),
      linksClosed: !document.querySelector("#detailsDerivesFrom").closest("details").open,
    }))).toEqual({ documentStable: true, detailsStable: true, linksClosed: true });

    fixture.app.write("stable.md", "# Updated page\n");
    await page.evaluate(async () => {
      const docs = await import("/views/doc-viewer.js");
      await docs.loadFile("stable.md", { historyMode: "replace" });
    });
    await expect(page.locator("#doc")).toContainText("Updated page");
    await expect(page.locator("#detailsDerivesFrom")).toContainText("No outgoing links");
  } finally { await page.close(); await fixture.close(); }
});
