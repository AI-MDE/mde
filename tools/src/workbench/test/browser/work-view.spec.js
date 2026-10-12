// Work view: shows work/current/status.md, and its "Release Current" button sends /release to the AI.
import { test, expect } from "./fixtures.js";
import { makeTestApp, startTestServer } from "../support/test-server.js";

// The Work summary is the config-declared view of the "work" folder: clicking that folder opens it.
async function openWorkView(page, baseUrl) {
  await page.goto(baseUrl);
  const header = page.locator(".folder-toggle").filter({ has: page.locator(".folder-label", { hasText: "Work" }) }).first();
  await expect(header).toBeVisible({ timeout: 10_000 });
  await header.click();
}

async function bootWorkApp() {
  const app = makeTestApp({ withGit: false });
  app.write("workbench.json", JSON.stringify({
    type: "app-config",
    Application: { name: "Work View App", specs: { entities: "specs/requirements/entities", data: "data.json", seed: "seed.json", notes: "notes.jsonl" } },
    navigation: { Work: "work" },
  }, null, 2));
  app.write("work/goal.md", "---\ntype: goal\n---\n\n# Goal\n\nShip the thing.\n");
  app.write("work/current/status.md", "---\ntype: status\n---\n\n# Status\n\n## Progress\n\nRequirements drafted.\n\n## Next\n\nReview the open questions.\n");
  const server = await startTestServer(app.appDir);
  return { app, server, async close() { await server.close(); app.cleanup(); } };
}

test.describe("work view", () => {
  test("shows work/current/status.md and a Release Current button", async ({ page }) => {
    const wb = await bootWorkApp();
    try {
      await openWorkView(page, wb.server.baseUrl);
      const status = page.locator("#doc .workstatus-current");
      await expect(status).toBeVisible({ timeout: 10_000 });
      await expect(status).toContainText("Requirements drafted.");
      await expect(status).toContainText("Review the open questions.");
      await expect(page.locator('#doc a[href="#release-current"]')).toBeVisible();
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("Release Current opens the AI panel and sends mde release", async ({ page }) => {
    const wb = await bootWorkApp();
    try {
      let asked = null;
      // Stand in for the AI CLI: capture what the panel asks, answer with an immediate "done".
      await page.route("**/ai/ask-stream*", async (route) => {
        asked = JSON.parse(new URL(route.request().url()).searchParams.get("payload"));
        await route.fulfill({ status: 200, contentType: "text/event-stream", body: `event: done\ndata: ${JSON.stringify({ answer: "ok", text: "ok" })}\n\n` });
      });
      await openWorkView(page, wb.server.baseUrl);
      const button = page.locator('#doc a[href="#release-current"]');
      await expect(button).toBeVisible({ timeout: 10_000 });
      await expect(page.locator("#aiAssistPanel")).toBeHidden();

      await button.click();

      await expect(page.locator("#aiAssistPanel")).toBeVisible();
      await expect.poll(() => asked?.question, { timeout: 5_000 }).toBe("mde release"); // the commands are text, `mde <command>`
    } finally {
      await page.close();
      await wb.close();
    }
  });
});
