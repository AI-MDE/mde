// Navigation feature area: the sidebar tree, folder expand/collapse, header search, and the
// Types/Tags/Graph concept views (reached via the bottom nav-shortcut buttons) — everything
// concerned with FINDING/reaching a document, as opposed to display.spec.js (rendering it once
// reached) or annotations.spec.js (commenting on it).
import { test, expect } from "@playwright/test";
import { bootWorkbench, collectPageErrors, fileUrl } from "./support.js";

test.describe("navigation", () => {
  test("the tree lists every configured area and expands/collapses on click", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      // Deep-link to the "Roles" leaf (see support.js's fileUrl()) rather than "/" — landing on
      // "/" auto-selects SOME file and auto-expands its ancestor folders
      // (revealSelectedTreePath()), which would make "Specs"'s own starting collapse state
      // unpredictable. Landing on "roles:" instead (a leaf outside "Specs" entirely) guarantees
      // "Specs" starts genuinely collapsed, so this test can assert BOTH directions of the toggle
      // instead of only "click once and see what state it's in."
      await page.goto(fileUrl(wb.server.baseUrl, "roles:"));

      // Every top-level navigation.* label from support.js's own config should appear as a
      // folder header, regardless of collapse state (folder headers are never hidden, only their
      // children are — see workbench.spec.js's own comment on collapse-by-default).
      await expect(page.locator(".folder-label", { hasText: "Specs" })).toHaveCount(1, { timeout: 10_000 });
      await expect(page.locator(".folder-label", { hasText: "Roles" })).toHaveCount(1);
      await expect(page.locator(".folder-label", { hasText: "Notes" })).toHaveCount(1);

      // order.json lives THREE folders deep: specs/requirements/entities/order.json. Each
      // folder's own starting collapse state (persisted per-browser in localStorage under app.js's
      // own collapseKey()) isn't something to assume either way — observed both expanded and
      // collapsed by default across runs on this same fixture. Expand every ancestor
      // unconditionally (click only if its child isn't already visible) before asserting the
      // actual thing under test: that "Specs" toggles both directions from there.
      const specsHeader = page.locator(".folder-toggle").filter({ has: page.locator(".folder-label", { hasText: "Specs" }) });
      const requirementsHeader = page.locator(".folder-toggle").filter({ has: page.locator(".folder-label", { hasText: "requirements" }) });
      const entitiesHeader = page.locator(".folder-toggle").filter({ has: page.locator(".folder-label", { hasText: "entities" }) });
      const orderLink = page.locator('a.file-link[data-path*="order" i]');

      if (!(await requirementsHeader.isVisible())) await specsHeader.click();
      await expect(requirementsHeader).toBeVisible({ timeout: 5_000 });
      if (!(await entitiesHeader.isVisible())) await requirementsHeader.click();
      await expect(entitiesHeader).toBeVisible({ timeout: 5_000 });
      if (!(await orderLink.isVisible())) await entitiesHeader.click();
      await expect(orderLink).toBeVisible({ timeout: 5_000 });

      // Now the actual toggle assertion: collapsing "Specs" hides order.json (and everything else
      // under it). Re-expanding "Specs" does NOT restore its descendants' own expanded state —
      // app.js's collapseImmediateChildFolders() deliberately force-collapses a folder's
      // immediate children whenever IT is (re)opened, so "requirements" (and, transitively,
      // "entities") come back collapsed even though they were open a moment ago. That's real,
      // intentional behavior (avoids restoring a surprisingly deep tree on a single click), so
      // the second assertion is "Specs itself is visibly open again," not "order.json is visible."
      await specsHeader.click();
      await expect(orderLink).toBeHidden();

      await specsHeader.click();
      await expect(requirementsHeader).toBeVisible({ timeout: 5_000 });
      await expect(orderLink).toBeHidden();

      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the Roles and Notes tree entries open their own editor views", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      // "Roles"/"Notes" (source: "roles"/"notes") each render as an ORDINARY collapsible folder
      // containing one file link ("roles:"/"notes:") — app.js's renderTreeNode has a dead
      // `node.leaf_file` special case for rendering a single-file node as a direct link instead,
      // but NavigationService never actually sets that field server-side, so it never fires:
      // clicking the folder LABEL only toggles collapse, same as any other folder. Click the
      // header to expand, then the file link inside it, matching what real navigation does.
      await page.goto(fileUrl(wb.server.baseUrl, "specs/requirements/entities/widget.json"));
      await expect(page.locator("#docTitle")).toContainText(/widget/i, { timeout: 10_000 });

      await page.locator(".folder-label", { hasText: "Roles" }).click();
      await page.locator('a.file-link[data-path="roles:"]').click();
      await expect(page.locator("#docTitle")).toHaveText("Roles", { timeout: 5_000 });
      // .roles-table has no intrinsic height with zero <tr> rows (the fixture has no roles
      // configured) — assert its toolbar instead, which is always present regardless of row count.
      await expect(page.locator("#rolesAddBtn")).toBeVisible();

      await page.locator(".folder-label", { hasText: "Notes" }).click();
      await page.locator('a.file-link[data-path="notes:"]').click();
      await expect(page.locator("#docTitle")).toHaveText("Notes", { timeout: 5_000 });
      await expect(page.locator(".notes-card")).toBeVisible();

      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("header search finds an entity by name and navigates to it", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      await expect(page.locator('a.file-link[data-path*="widget" i]')).toHaveCount(1, { timeout: 10_000 });

      await page.locator("#searchBox").fill("widget");
      const result = page.locator("#searchResults .result a").first();
      await expect(result).toBeVisible({ timeout: 5_000 });
      await expect(result).toContainText(/widget/i);
      await result.click();

      await expect(page.locator("#doc")).toContainText(/widget/i, { timeout: 5_000 });
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("header search with no matches shows the empty-scope message, not an error", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      // Wait for the tree (a reliable proxy for "init()'s async landing-page load has finished")
      // before interacting — a real, reproducible race otherwise: app.js's own init() is still
      // awaiting loadLandingPage() when the click/fill below fires, and its OWN later render can
      // overwrite whatever the interaction just triggered (last-writer-wins). Every interaction
      // in this file now waits on real content first, not just "the static element exists".
      await expect(page.locator('a.file-link[data-path*="widget" i]')).toHaveCount(1, { timeout: 10_000 });
      await page.locator("#searchBox").fill("zzz-no-such-thing-zzz");
      await expect(page.locator("#searchResults")).toContainText(/no matches/i, { timeout: 5_000 });
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the Types view groups concepts and is reachable from the bottom nav shortcut", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      await expect(page.locator('a.file-link[data-path*="widget" i]')).toHaveCount(1, { timeout: 10_000 });
      await page.locator('.nav-shortcut[data-nav-kind="types"]').click();
      await expect(page.locator(".types-view")).toBeVisible({ timeout: 5_000 });
      await expect(page.locator(".types-view")).toContainText(/widget/i);
      await expect(page.locator(".types-view")).toContainText(/order/i);
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the Tags view groups the fixture's Order entity under its 'commerce' tag", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      await expect(page.locator('a.file-link[data-path*="widget" i]')).toHaveCount(1, { timeout: 10_000 });
      await page.locator('.nav-shortcut[data-nav-kind="tags"]').click();
      await expect(page.locator(".types-view")).toBeVisible({ timeout: 5_000 });
      await expect(page.locator(".types-view")).toContainText(/commerce/i);
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("on a first visit every folder starts collapsed; a folder the user opened is still open after reload", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      // A leaf outside "Specs", so revealing the selected file opens nothing under Specs.
      await page.goto(fileUrl(wb.server.baseUrl, "roles:"));
      const specsHeader = page.locator(".folder-toggle").filter({ has: page.locator(".folder-label", { hasText: "Specs" }) });
      const requirementsHeader = page.locator(".folder-toggle").filter({ has: page.locator(".folder-label", { hasText: "requirements" }) });
      await expect(specsHeader).toHaveCount(1, { timeout: 10_000 });
      await expect(requirementsHeader).toBeHidden();

      await specsHeader.click();
      await expect(requirementsHeader).toBeVisible();
      await page.reload();
      await expect(requirementsHeader).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('a.file-link[data-path*="order" i]')).toBeHidden();
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });

  test("the Graph view renders without error for a multi-entity model", async ({ page }) => {
    const wb = await bootWorkbench({ withGit: false });
    try {
      const errors = collectPageErrors(page);
      await page.goto(wb.server.baseUrl);
      await expect(page.locator('a.file-link[data-path*="widget" i]')).toHaveCount(1, { timeout: 10_000 });
      await page.locator('.nav-shortcut[data-nav-kind="graph"]').click();
      // cytoscape.js renders into a canvas — assert the container mounted rather than pixel
      // content, which is what "did this feature load without crashing" actually needs.
      await expect(page.locator("#doc")).toBeVisible({ timeout: 5_000 });
      expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);
    } finally {
      await page.close();
      await wb.close();
    }
  });
});
