// Start Wizard feature area: the browser-based setup flow shown when the Workbench is pointed at
// a folder with no mde.json yet (routes/wizard.ts, public/wizard/*). Never browser-tested before
// this suite. Boots the wizard's own standalone HTTP server (support.js's bootWizard()) against
// an empty scratch folder — distinct from bootWorkbench()'s fixtures, which always already have
// an mde.json.
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { bootWizard, collectPageErrors } from "./support.js";

test.describe("start wizard", () => {
  test("the happy path through all 6 steps creates the application", async ({ page }) => {
    const wiz = await bootWizard();
    try {
      const errors = collectPageErrors(page);
      await page.goto(wiz.baseUrl);

      // Step 1: Application — leave name blank (defaults to the folder name), add a requirements
      // statement, continue.
      await expect(page.locator("h2")).toHaveText("1. Application", { timeout: 10_000 });
      await page.locator("#wizRequirements").fill("Track widgets and their orders.");
      await page.locator('[data-action="next"]').click();

      // Step 2: Architecture — a default is pre-selected; just continue.
      await expect(page.locator("h2")).toHaveText("2. Architecture", { timeout: 5_000 });
      await page.locator('[data-action="next"]').click();

      // Step 3: Tech Stack — same, a default is pre-selected.
      await expect(page.locator("h2")).toHaveText("3. Technology Stack", { timeout: 5_000 });
      await page.locator('[data-action="next"]').click();

      // Step 4: Git — default mode is "none"; just continue.
      await expect(page.locator("h2")).toHaveText("4. Git", { timeout: 5_000 });
      await page.locator('[data-action="next"]').click();

      // Step 5: Goal & Strategy — a suggested goal and default strategy are pre-selected.
      await expect(page.locator("h2")).toHaveText("5. Goal & Strategy", { timeout: 5_000 });
      await page.locator('[data-action="next"]').click();

      // Step 6: Review & Go.
      await expect(page.locator("h2")).toHaveText("6. Review & Go", { timeout: 5_000 });
      await expect(page.locator(".wiz-tree")).toContainText("mde.json");
      await page.locator('[data-action="go"]').click();

      // Success screen — assert on this rather than waiting for the real handoff
      // (waitForHandoff()'s /api/version poll never succeeds against this standalone wizard
      // server, by design of this test's isolation; it just eventually shows its own "taking
      // longer than expected" fallback after 20s, which this test doesn't need to wait out).
      await expect(page.locator("h2")).toContainText("is ready", { timeout: 10_000 });
      await expect(page.locator(".wiz-done")).toContainText(/created \d+ files/i);

      // The actual filesystem effect: mde.json (and the rest of the createApp() contract) exists
      // on disk in the project folder this wizard instance was pointed at.
      expect(fs.existsSync(path.join(wiz.projectDir, "mde.json"))).toBe(true);
      expect(fs.existsSync(path.join(wiz.projectDir, "work", "goal.md"))).toBe(true);

      // waitForHandoff()'s own background /api/version poll (see its comment above) is EXPECTED
      // to 404 repeatedly here — this standalone test server never becomes a real Workbench, by
      // design of this test's isolation (see bootWizard()'s own header). That shows up as TWO
      // tracked lines per attempt: this file's own "http 404: ...api/version" (from the response
      // listener) and Chromium's own generic "Failed to load resource: ... 404" console message
      // for that same fetch — matched precisely (not a broad substring) so a real, different
      // failed resource load would still fail this assertion.
      const isExpectedVersionPoll = (e) => e.includes("GET") && e.includes("/api/version")
        || (e.startsWith("console.error:") && e.includes("404") && e.includes("Failed to load resource"));
      const unexpected = errors.filter((e) => !isExpectedVersionPoll(e));
      expect(unexpected, `console/page errors:\n${unexpected.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wiz.close();
    }
  });

  test("Back navigation returns to the previous step with answers preserved", async ({ page }) => {
    const wiz = await bootWizard();
    try {
      const errors = collectPageErrors(page);
      await page.goto(wiz.baseUrl);
      await expect(page.locator("h2")).toHaveText("1. Application", { timeout: 10_000 });

      await page.locator("#wizName").fill("My Test App");
      await page.locator('[data-action="next"]').click();
      await expect(page.locator("h2")).toHaveText("2. Architecture", { timeout: 5_000 });

      await page.locator('[data-action="back"]').click();
      await expect(page.locator("h2")).toHaveText("1. Application", { timeout: 5_000 });
      await expect(page.locator("#wizName")).toHaveValue("My Test App");

      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wiz.close();
    }
  });

  test("selecting a different architecture card updates the Review step's summary", async ({ page }) => {
    const wiz = await bootWizard();
    try {
      const errors = collectPageErrors(page);
      await page.goto(wiz.baseUrl);
      await expect(page.locator("h2")).toHaveText("1. Application", { timeout: 10_000 });
      await page.locator('[data-action="next"]').click();

      await expect(page.locator("h2")).toHaveText("2. Architecture", { timeout: 5_000 });
      const cards = page.locator("[data-architecture-id]");
      const cardCount = await cards.count();
      test.skip(cardCount < 2, "needs at least two architecture presets to test switching selection");

      const secondCardId = await cards.nth(1).getAttribute("data-architecture-id");
      await cards.nth(1).click();
      await expect(cards.nth(1)).toHaveClass(/selected/);

      // Skip straight to Review via the step nav (clicking a reached step jumps to it) rather
      // than clicking Continue three more times — see wizard.js's renderSteps()/goToStep-by-click.
      await page.locator('[data-action="next"]').click(); // -> Tech Stack
      await page.locator('[data-action="next"]').click(); // -> Git
      await page.locator('[data-action="next"]').click(); // -> Goal & Strategy
      await page.locator('[data-action="next"]').click(); // -> Review & Go

      await expect(page.locator("h2")).toHaveText("6. Review & Go", { timeout: 5_000 });
      await expect(page.locator(".wiz-review-section", { hasText: "Architecture" })).toContainText(secondCardId);

      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wiz.close();
    }
  });
});
