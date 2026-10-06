// The Entity Data window (entity-data.html) on an application organized by ABE: entities grouped
// by capability and ABE with the Primary Entity first, the conceptual and per-ABE data models,
// a description under the entity's name, the record with its System details, and a URL that
// follows where the user is.
import { test, expect } from "./fixtures.js";
import { collectPageErrors } from "./support.js";
import { makeTestApp, startTestServer } from "../support/test-server.js";
import { writeAbeProject } from "../support/abe-fixture.js";

const USER_KEY = "mde-workbench:current-user";

test.describe("Entity Data window", () => {
  let app, server;
  test.beforeEach(async ({ page }) => {
    app = makeTestApp({ withGit: false });
    writeAbeProject(app.appDir);
    server = await startTestServer(app.appDir);
    await page.addInitScript(([key, value]) => { localStorage.setItem(key, value); }, [USER_KEY, JSON.stringify({ name: "Ann", role: "Manager", bypassAuthorization: true })]);
  });
  test.afterEach(async () => { await server.close(); app.cleanup?.(); });

  const open = (page, query) => page.goto(`${server.baseUrl}/entity-data.html?folder=${encodeURIComponent(app.appDir)}&${query}`);
  const nav = (page) => page.locator("#entityDataList");

  test("lists entities by capability and ABE, the Primary Entity first and bold, legacy ones under Other", async ({ page }) => {
    const errors = collectPageErrors(page);
    await open(page, "entity=Resource");
    await expect(nav(page).locator(".entity-data-group")).toHaveText(["Scheduling", "Other"], { timeout: 10_000 });
    await expect(nav(page).locator("a.entity-data-diagram").first()).toHaveText("◇ Conceptual data model");
    await expect(nav(page).locator(".entity-data-abe-name")).toHaveText(["🧱 Location", "🧱 Resource"]);
    const resourceAbe = nav(page).locator(".entity-data-abe", { has: page.locator(".entity-data-abe-name", { hasText: "Resource" }) });
    await expect(resourceAbe.locator("a[data-entity]")).toHaveText(["Resource", "Availability"]);
    await expect(resourceAbe.locator("a.entity-data-primary")).toHaveText("Resource");
    await expect(nav(page).locator("a[data-entity='LegacyThing']")).toBeVisible();
    await expect(nav(page).locator("a.active[data-entity='Resource']")).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("shows the entity's description under its name, its record, and the record's System details", async ({ page }) => {
    const errors = collectPageErrors(page);
    await open(page, "entity=Resource");
    await expect(page.locator(".entity-data-view .entity-description")).toHaveText("A person or piece of equipment that can be scheduled.", { timeout: 10_000 });
    await expect(page.locator("#entityProfileDetail")).toContainText("Crane 7");
    await expect(page.locator("#systemInfoPanel")).toContainText("res-1", { timeout: 10_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("moving to another entity updates the URL, the marked entity, and the title", async ({ page }) => {
    await open(page, "entity=Resource");
    await expect(nav(page).locator("a.active[data-entity='Resource']")).toBeVisible({ timeout: 10_000 });
    await nav(page).locator("a[data-entity='Availability']").click();
    await expect(nav(page).locator("a.active[data-entity='Availability']")).toBeVisible();
    await expect(page).toHaveURL(/[?&]entity=Availability\b/);
    await expect(page).toHaveTitle(/Availability/);
  });

  test("an ABE's link shows its logical data model, the head link the conceptual one; the URL keeps it", async ({ page }) => {
    const errors = collectPageErrors(page);
    await open(page, "entity=Resource");
    await nav(page).locator(".entity-data-abe-name", { hasText: "Resource" }).click();
    await expect(page).toHaveURL(/[?&]diagram=specs%2Frequirements%2Fdiagrams%2Ferd-resource\.md/);
    await expect(page.locator("#doc")).toContainText("Resource", { timeout: 10_000 });
    await expect(page.locator("#doc .mermaid, #doc svg").first()).toBeVisible({ timeout: 10_000 });

    await nav(page).locator("a.entity-data-diagram", { hasText: "Conceptual data model" }).click();
    await expect(page).toHaveURL(/[?&]diagram=specs%2Frequirements%2Fdiagrams%2Ferd\.md/);
    await expect(page.locator("#doc")).toContainText("Conceptual Data Model");
    await page.reload();
    await expect(page.locator("#doc")).toContainText("Conceptual Data Model", { timeout: 10_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
