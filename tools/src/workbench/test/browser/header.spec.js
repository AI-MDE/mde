// Header: app icon, folder (project) switcher dropdown, review picker placed right before search,
// and the user/role avatar.
import { test, expect } from "./fixtures.js";
import { bootWorkbench, collectPageErrors } from "./support.js";

test.describe("header", () => {
  test("shows the app icon and a folder switcher with open/new actions", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      await expect(page.locator("header .app-logo")).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('link[rel="icon"]')).toHaveCount(1);

      const label = page.locator("#projectSwitcherBtn .project-switcher-label");
      await expect(label).not.toHaveText("Select folder");

      await page.locator("#projectSwitcherBtn").click();
      const menu = page.locator("#projectSwitcherMenu");
      await expect(menu).toBeVisible();
      await expect(menu.locator('[data-switcher-action="open"]')).toBeVisible();
      await expect(menu.locator('[data-switcher-action="new"]')).toBeVisible();

      // Visibility checks ignore clipping by an ancestor's overflow, so also prove the button is
      // really what a click at its position would hit (regression: the menu was clipped invisible).
      const hit = await menu.locator('[data-switcher-action="open"]').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
      expect(hit, "the dropdown's Open folder button is clipped or covered").toBe(true);

      await menu.locator('[data-switcher-action="open"]').click();
      await expect(menu.locator("form input")).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      // The test server mounts no /picker routes, so the project list 404s here (it exists in a real run).
      const unexpected = errors.filter((e) => !e.includes("404"));
      expect(unexpected, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the review picker sits immediately before the search box, on the right", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.goto(wb.server.baseUrl);
      const review = await page.locator("#reviewPickerBtn").boundingBox();
      const search = await page.locator(".header-search").boundingBox();
      const switcher = await page.locator("#projectSwitcherBtn").boundingBox();
      expect(review.x + review.width).toBeLessThanOrEqual(search.x);
      expect(search.x - (review.x + review.width)).toBeLessThan(40);
      expect(review.x).toBeGreaterThan(switcher.x + switcher.width);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the user toggle shows an avatar with initials once a user is set", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      await page.goto(wb.server.baseUrl);
      await expect(page.locator("#currentUserToggle .user-avatar-empty")).toBeVisible({ timeout: 10_000 });

      // The toggle is only wired once the app finishes initialising, so retry the click until the popover opens.
      await expect(async () => {
        if (await page.locator("#currentUserPopover").isHidden()) await page.locator("#currentUserToggle").click();
        await expect(page.locator("#currentUserName")).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 15_000 });
      await page.locator("#currentUserName").fill("Ada Lovelace");
      await page.locator("#currentUserSave").click();

      await expect(page.locator("#currentUserToggle .user-avatar")).toHaveText("AL");
      await expect(page.locator("#currentUserToggle")).toHaveAttribute("title", /Acting as Ada Lovelace/);
    } finally {
      await page.close();
      await wb.close();
    }
  });
});
