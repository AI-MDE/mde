import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeUi, checkUi, entityOperations } from "../../cli/ui-check.mjs";

// A small application: an employee entity, one role, two pages, a catalog, and a feature file.
function app({ actions, catalogRows, withoutPage = [], tags = [] }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ui-app-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  w("specs/requirements/entities/employee.md", "---\ntype: entity\ntitle: Employee\n---\n\n## Operations\n\n- **Create** — register.\n- **Read** — view.\n- **Deactivate** — set inactive.\n- **Delete** — not permitted.\n");
  w("specs/requirements/roles/hr-manager.md", "---\ntype: role\n---\n# HR Manager\n");
  const page = (id, acts) => w(`specs/design/pages/${id}.md`, `---\ntype: page\ntitle: ${id}\n---\n\n## Users\n\n- [HR Manager](../../requirements/roles/hr-manager.md)\n\n## Actions\n\n${acts.map((a) => `- ${a}`).join("\n")}\n\n## Navigation\n\n- [Profile](employee-profile.md)\n`);
  page("employees-list", actions.list);
  page("employee-profile", actions.profile);
  w("specs/design/ui-catalog.md", ["---", "type: ui-catalog", "---", "", "| Page | Route | Capability | Canvas Type | Panel | Panel Type | Source | Purpose | Services |", "|---|---|---|---|---|---|---|---|---|", ...catalogRows, "", ...(withoutPage.length ? ["## Operations without a page", "", ...withoutPage.map((o) => `- \`${o}\` — system job`), ""] : [])].join("\n"));
  if (tags.length) w("app/test/employees.feature", `Feature: Employees\n${tags.map((t) => `  @${t}\n  Scenario: ${t}\n    Given x`).join("\n")}\n`);
  return root;
}
const rows = ["| employees-list | /employees | staff | List | employees | List | Employee | Maintenance | Create |", "| employee-profile | /employees/:id | staff | Detail | employee | Detail | Employee | Maintenance | Operate |"];

test("an entity's operations are read from its Operations list, with prohibited ones marked", () => {
  assert.deepEqual(entityOperations("## Operations\n\n- **Create** — x.\n- **Delete** — not permitted.\n"), [{ name: "create", prohibited: false }, { name: "delete", prohibited: true }]);
});

test("pages, catalog, operations, and tests that agree pass", () => {
  const root = app({ actions: { list: ["**Register** — `employee.create`"], profile: ["**Deactivate** — `employee.deactivate`"] }, catalogRows: rows, tags: ["employee.create", "employee.deactivate"] });
  const r = analyzeUi({ project: root, manifest: { specs: "./specs", app: "./app" } });
  assert.equal(r.status, "passed", JSON.stringify([...r.problems]));
});

test("drift is reported: an unknown operation, a catalog row that is no page, a page with no row, an operation on no page, an offered operation with no scenario", () => {
  const root = app({
    actions: { list: ["**Register** — `employee.register`"], profile: ["**Deactivate** — `employee.deactivate`"] },
    catalogRows: ["| Employees List | /employees | staff | List | employees | List | Employee | Maintenance | Create |"],
    tags: [],
  });
  const r = analyzeUi({ project: root, manifest: { specs: "./specs", app: "./app" } });
  const all = [...r.problems].flatMap(([w, l]) => l.map((p) => `${w}: ${p}`));
  assert.ok(all.some((p) => /`employee.register`, but `employee` has no operation `register`/.test(p)));
  assert.ok(all.some((p) => /UI catalog: row names page `Employees List`, which is not a page spec/.test(p)));
  assert.ok(all.some((p) => /UI catalog: page `employees-list` has no row/.test(p)));
  assert.ok(all.some((p) => /Operation coverage: `employee.create` is offered on no page/.test(p)));
  assert.ok(all.some((p) => /Tests: `employee.deactivate` .* has no scenario tagged `@employee.deactivate`/.test(p)));
  assert.ok(!all.some((p) => /employee.delete/.test(p)), "a prohibited operation needs no page");
});

test("an operation listed under Operations without a page needs no page, and checkUi writes the report", () => {
  const root = app({ actions: { list: ["**Register** — `employee.create`"], profile: ["**Open** — [Profile](employee-profile.md)"] }, catalogRows: rows, withoutPage: ["employee.deactivate"], tags: ["employee.create"] });
  const report = path.join(root, "evidence", "ui", "report.md");
  const r = checkUi({ project: root, manifest: { specs: "./specs", app: "./app" }, reportFile: report });
  assert.equal(r.status, "passed", fs.existsSync(report) ? fs.readFileSync(report, "utf8") : "");
  assert.match(fs.readFileSync(report, "utf8"), /\*\*Agrees\.\*\*/);
});

// Entities in their ABE folders (specs/requirements/capabilities/<capability>/<abe>/), and catalog
// Page cells written as links, are both read: an entity moved into an ABE is still found, and a
// linked page is still the page.
test("entities in ABE folders are found, and a catalog Page cell may be a link to the page", () => {
  const root = app({
    actions: { list: ["**Register** — `employee.create`"], profile: ["**Deactivate** — `employee.deactivate`"] },
    catalogRows: [
      "| [employees-list](pages/employees-list.md) | /employees | staff | List | employees | List | Employee | Maintenance | Create |",
      "| [employee-profile](pages/employee-profile.md) | /employees/:id | staff | Detail | employee | Detail | Employee | Maintenance | Operate |",
    ],
    tags: ["employee.create", "employee.deactivate"],
  });
  const moved = path.join(root, "specs/requirements/capabilities/staffing/employee/employee.md");
  fs.mkdirSync(path.dirname(moved), { recursive: true });
  fs.renameSync(path.join(root, "specs/requirements/entities/employee.md"), moved);
  fs.mkdirSync(path.join(root, "specs/requirements/capabilities/staffing/use-cases"), { recursive: true });
  fs.writeFileSync(path.join(root, "specs/requirements/capabilities/staffing/use-cases/hire.md"), "---\ntype: use-case\n---\n# Hire\n");
  const r = analyzeUi({ project: root, manifest: { specs: "./specs", app: "./app" } });
  assert.equal(r.status, "passed", JSON.stringify([...r.problems]));
});

test("an operation written in one word with capitals is named with hyphens, as a page names it", () => {
  assert.deepEqual(entityOperations("## Operations\n\n- **AssignSkill** — x.\n- **Remove Skill** — y.\n").map((o) => o.name), ["assign-skill", "remove-skill"]);
});
