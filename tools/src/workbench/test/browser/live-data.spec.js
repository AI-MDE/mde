// The Live data view of entities written as Markdown specs (views/entity-data-view.js), run by the
// runtime against the project's seed data: Profile (the default) and Grid, read-only until editing
// is turned on, creating/editing/deleting records, operations under authorization, reference
// links, the entity picker, related records, and record labels.
import { test, expect } from "./fixtures.js";
import { collectPageErrors, fileUrl } from "./support.js";
import { bootProject } from "./project.js";

const USER_KEY = "mde-workbench:current-user";
const EDITING_KEY = "mde-workbench:entity-editing";

// The current user (x-actor/x-role) and edit mode, set before the page loads.
async function asUser(page, user, { editing = false } = {}) {
  await page.addInitScript(([key, value, editKey, edit]) => {
    localStorage.setItem(key, value);
    localStorage.setItem(editKey, edit ? "1" : "0");
  }, [USER_KEY, JSON.stringify(user), EDITING_KEY, editing]);
}

async function openLive(page, baseUrl, entityFile) {
  await page.goto(fileUrl(baseUrl, `specs/requirements/entities/${entityFile}`));
  const live = page.locator("#docLiveBtn");
  await expect(live).toBeVisible({ timeout: 10_000 });
  // Live opens the Entity Data window; follow its URL in this page, so the tests go on with `page`.
  const [popup] = await Promise.all([page.context().waitForEvent("page"), live.click()]);
  await popup.waitForLoadState();
  const url = popup.url();
  await popup.close();
  await page.goto(url);
  await expect(page.locator(".entity-data-view")).toBeVisible({ timeout: 10_000 });
}

const listRows = (page) => page.locator(".split-list > table tr.clickable-row");
const detail = (page) => page.locator("#entityProfileDetail");
const related = (page) => page.locator("#entityProfileChildren");
const field = (page, label) => detail(page).locator(".field", { has: page.locator("strong", { hasText: new RegExp(`^${label}$`) }) }).locator("span");

// Deferred: the data views are still settling; these run again once they have (see the
// "core first" testing priority). test.describe.fixme keeps them listed, not run.
test.describe.fixme("live data", () => {
  let wb;
  test.beforeEach(async () => { wb = await bootProject({ withGit: false }); });
  test.afterEach(async () => { await wb.close(); });

  test("opens as a read-only Profile: records, the first one's fields, and its related records", async ({ page }) => {
    const errors = collectPageErrors(page);
    await asUser(page, { name: "Ann", role: "Manager" });
    await openLive(page, wb.baseUrl, "client.md");

    await expect(page.locator(".entity-data-view h1")).toHaveText("Client");
    await expect(page.locator("#entityDataList a.active")).toHaveText("Client");
    await expect(page.locator(".entity-view-picker-btn.active")).toHaveText("Profile");
    await expect(listRows(page)).toHaveCount(2);
    await expect(listRows(page).first()).toContainText("Acme");
    // the seed's lowercase states and enum values load as declared
    await expect(field(page, "Status")).toHaveText("Active");
    await expect(field(page, "Industry")).toHaveText("Energy");
    // related records, each in its own open section
    await expect(related(page).locator("details.profile-section summary")).toHaveText(["Contacts", "Projects"]);
    await expect(related(page).locator("#entityChildContent-projects")).toContainText("Website");
    await expect(related(page).locator("#entityChildContent-contacts")).toContainText("Ada");
    // read-only: no editing controls
    await expect(page.locator("#entityCreateBtn")).toBeHidden();
    await expect(page.locator("#entityShowEditBtn")).toBeHidden();
    await expect(page.locator(".entity-op-btn")).toHaveCount(1);
    await expect(page.locator(".entity-op-btn")).toBeHidden();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("selecting a record shows it; the edit toggle shows the controls and is remembered", async ({ page }) => {
    const errors = collectPageErrors(page);
    await asUser(page, { name: "Ann", role: "Manager" });
    await openLive(page, wb.baseUrl, "client.md");
    await listRows(page).nth(1).click();
    await expect(detail(page).locator("h1")).toHaveText("Globex");
    await expect(listRows(page).nth(1)).toHaveClass(/selected/);

    const toggle = page.locator(".entity-edit-toggle");
    await expect(toggle).toHaveText(/Edit/);
    await toggle.click();
    await expect(page.locator(".entity-edit-toggle")).toHaveText(/Done/);
    await expect(page.locator("#entityCreateBtn")).toBeVisible();
    await expect(page.locator("#entityShowEditBtn")).toBeVisible();
    expect(await page.evaluate((k) => localStorage.getItem(k), EDITING_KEY)).toBe("1");

    await page.locator(".entity-edit-toggle").click();
    await expect(page.locator("#entityCreateBtn")).toBeHidden();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("creates, edits, and deletes a record in edit mode", async ({ page }) => {
    const errors = collectPageErrors(page);
    page.on("dialog", (dialog) => dialog.accept());
    await asUser(page, { name: "Ann", role: "Manager" }, { editing: true });
    await openLive(page, wb.baseUrl, "client.md");

    await page.locator("#entityCreateBtn").click();
    const form = page.locator("#entityForm");
    await expect(form).toBeVisible();
    await expect(page.locator(".types-view h1")).toHaveText("Create Client");
    await form.locator('input[name="name"]').fill("Initech");
    await form.locator('select[name="industry"]').selectOption("Finance");
    await form.locator('select[name="status"]').selectOption("Active");
    await form.locator('button[type="submit"]').click();
    // the new record is shown
    await expect(page.locator(".types-view h1")).toHaveText("Initech", { timeout: 10_000 });
    await expect(page.locator(".field", { hasText: "Industry" }).locator("span")).toHaveText("Finance");

    // edit it
    await page.locator("#entityShowEditBtn").click();
    await expect(page.locator(".types-view h1")).toHaveText("Edit Client");
    await page.locator('#entityForm input[name="name"]').fill("Initech Ltd");
    await page.locator('#entityForm button[type="submit"]').click();
    await expect(page.locator(".types-view h1")).toHaveText("Initech Ltd", { timeout: 10_000 });

    // cancel an edit returns to the record
    await page.locator("#entityShowEditBtn").click();
    await page.locator(".entity-edit-cancel").click();
    await expect(page.locator(".types-view h1")).toHaveText("Initech Ltd");

    // delete it
    await page.locator("#entityShowDeleteBtn").click();
    await expect(listRows(page)).toHaveCount(2, { timeout: 10_000 });
    const clients = await (await page.request.get(`${wb.baseUrl}/data/Client`)).json();
    expect(clients.map((c) => c.name).sort()).toEqual(["Acme", "Globex"]);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a create form names a required field and keeps the user on the form", async ({ page }) => {
    await asUser(page, { name: "Ann", role: "Manager" }, { editing: true });
    await openLive(page, wb.baseUrl, "client.md");
    await page.locator("#entityCreateBtn").click();
    await expect(page.locator('#entityForm input[name="name"]')).toHaveAttribute("required", "");
    await page.locator(".entity-edit-cancel").click();
    await expect(listRows(page)).toHaveCount(2);
  });

  test("an operation runs on the selected record and moves it to its next state", async ({ page }) => {
    const errors = collectPageErrors(page);
    await asUser(page, { name: "Ann", role: "Manager" }, { editing: true });
    await openLive(page, wb.baseUrl, "project.md");
    await listRows(page).filter({ hasText: "Website" }).click();
    await expect(detail(page).locator("h1")).toHaveText("Website");
    await expect(field(page, "Status")).toHaveText("Planned");
    // Close is not available while Planned; Start is
    await expect(detail(page).locator('button[title^="Not available while Planned"]')).toBeDisabled();
    await detail(page).locator('.entity-op-btn[data-op="start"]').click();
    await expect(page.locator(".types-view h1").first()).toBeVisible();
    await expect(page.locator(".field", { hasText: "Status" }).locator("span").first()).toHaveText("Active", { timeout: 10_000 });
    const p1 = await (await page.request.get(`${wb.baseUrl}/data/Project/p1`, { headers: { "x-role": "Manager" } })).json();
    expect(p1.status).toBe("Active");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a role the Authorization table refuses is told so; the bypass lets it through", async ({ page }) => {
    let alerted = "";
    page.on("dialog", (dialog) => { alerted = dialog.message(); dialog.accept(); });
    await asUser(page, { name: "Vic", role: "Viewer" }, { editing: true });
    await openLive(page, wb.baseUrl, "project.md");
    await listRows(page).filter({ hasText: "Website" }).click();
    await detail(page).locator('.entity-op-btn[data-op="start"]').click();
    await expect.poll(() => alerted).toMatch(/Viewer is not allowed to run Project\.start/);

    // the same user turns on the development bypass in their profile
    await page.locator("#currentUserToggle").click();
    await page.locator("#currentUserBypass").check();
    await page.locator("#currentUserSave").click();
    await expect(page.locator("#currentUserToggle .user-bypass")).toHaveText("bypass");
    await detail(page).locator('.entity-op-btn[data-op="start"]').click();
    await expect(page.locator(".field", { hasText: "Status" }).locator("span").first()).toHaveText("Active", { timeout: 10_000 });
  });

  test("a reference shows its record's label and opens that record", async ({ page }) => {
    const errors = collectPageErrors(page);
    await asUser(page, { name: "Ann", role: "Manager" });
    await openLive(page, wb.baseUrl, "contact.md");
    // a contact has no name: first and last name together
    await expect(listRows(page).first()).toContainText("Ada");
    await expect(detail(page).locator("h1")).toHaveText("Ada Lovelace");
    // headers are readable: "isPrimary" -> "Is primary", the reference "client" -> "Client"
    await expect(page.locator(".split-list th")).toContainText(["First name", "Last name", "Client", "Is primary"]);
    const link = listRows(page).first().locator("a.entity-ref-link");
    await expect(link).toHaveText(/Acme/);
    await link.click();
    await expect(page.locator(".types-view h1")).toHaveText("Acme", { timeout: 10_000 });
    await expect(page.locator("#docTitle")).toHaveText("Client");
    // back to the list
    await page.locator(".entity-back-nav").click();
    await expect(listRows(page)).toHaveCount(2);
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("the entity list switches to another entity; the Grid view lists and edits records in place", async ({ page }) => {
    const errors = collectPageErrors(page);
    page.on("dialog", (dialog) => dialog.accept());
    await asUser(page, { name: "Ann", role: "Manager" });
    await openLive(page, wb.baseUrl, "client.md");
    await page.locator('#entityDataList a[data-entity="Project"]').click();
    await expect(page.locator("#docTitle")).toHaveText("Project");
    await expect(listRows(page)).toHaveCount(2);

    await page.locator('.entity-view-picker-btn[data-view="grid"]').click();
    const grid = page.locator(".entity-grid-table");
    await expect(grid).toBeVisible();
    await expect(grid.locator("tbody tr[data-row]")).toHaveCount(2);
    await expect(page.locator(".types-view p.muted").first()).not.toContainText("double-click");
    // read-only: double-click does not edit
    await grid.locator('tr[data-row="p2"]').dblclick();
    await expect(grid.locator("tr.editing")).toHaveCount(0);

    await page.locator(".entity-edit-toggle").click();
    await expect(page.locator(".types-view p.muted").first()).toContainText("double-click to edit");
    await page.locator('.entity-grid-table tr[data-row="p2"]').dblclick();
    const editing = page.locator(".entity-grid-table tr.editing");
    await expect(editing).toHaveCount(1);
    await editing.locator('input[data-attr="name"]').fill("Audit 2026");
    await editing.locator(".entity-grid-save-btn").click();
    await expect(page.locator('.entity-grid-table tr[data-row="p2"]')).toContainText("Audit 2026", { timeout: 10_000 });

    // cancel an inline edit
    await page.locator('.entity-grid-table tr[data-row="p1"]').dblclick();
    await page.locator(".entity-grid-table .entity-grid-cancel-btn").click();
    await expect(page.locator(".entity-grid-table tr.editing")).toHaveCount(0);

    // search narrows the rows
    await page.locator("#entityQ").fill("web");
    await expect(page.locator(".entity-grid-table tbody tr[data-row]")).toHaveCount(1, { timeout: 5_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a related record is added, edited, and removed from its parent's Profile", async ({ page }) => {
    const errors = collectPageErrors(page);
    page.on("dialog", (dialog) => dialog.accept());
    await asUser(page, { name: "Ann", role: "Manager" }, { editing: true });
    await openLive(page, wb.baseUrl, "client.md");
    const contacts = related(page).locator("#entityChildContent-contacts");
    await expect(contacts).toContainText("Ada");

    await contacts.locator(".entity-child-add-btn").click();
    await contacts.locator('input[name="firstName"]').fill("Grace");
    await contacts.locator('input[name="lastName"]').fill("Hopper");
    await contacts.locator('#entityChildForm button[type="submit"]').click();
    await expect(contacts).toContainText("Grace", { timeout: 10_000 });

    await contacts.locator("tr", { hasText: "Grace" }).locator(".entity-child-edit-btn").click();
    await contacts.locator('input[name="lastName"]').fill("Hopper-Murray");
    await contacts.locator('#entityChildForm button[type="submit"]').click();
    await expect(contacts).toContainText("Hopper-Murray", { timeout: 10_000 });

    await contacts.locator("tr", { hasText: "Grace" }).locator(".entity-child-remove-btn").click();
    await expect(contacts).not.toContainText("Grace", { timeout: 10_000 });

    // a related record's row opens it
    await contacts.locator("tr.entity-child-row", { hasText: "Ada" }).locator("td").first().click();
    await expect(page.locator(".types-view h1")).toHaveText("Ada Lovelace", { timeout: 10_000 });
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
