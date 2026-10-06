import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeUi, checkUi, entityOperations } from "../../cli/ui-check.mjs";

// A small application: an Employee ABE with two use cases, one role, and the App area's tests.
function app({ tests = {}, pages = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ui-app-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  const cap = "specs/requirements/capabilities/staff";
  w(`${cap}/employee/employee.md`, "---\ntype: entity\ntitle: Employee\n---\n\n## Operations\n\n- **Create** — register.\n- **Read** — view.\n- **Deactivate** — set inactive.\n- **AssignSkill** — record a skill.\n");
  w("specs/requirements/roles/hr-manager.md", "---\ntype: role\nid: hrManager\n---\n# HR Manager\n");
  const useCase = (file, ops) => w(`${cap}/use-cases/${file}.md`, `---\ntype: use-case\ntitle: ${file}\n---\n\n## Actors\n\n- [HR Manager](../../../roles/hr-manager.md)\n\n## Invoked Entity Operations\n\n- [Employee](../employee/employee.md) — ${ops}\n`);
  useCase("onboard-employee", "Create, AssignSkill, Read");
  useCase("offboard-employee", "Read, Deactivate");
  for (const [rel, text] of Object.entries(tests)) w(rel, text);
  for (const id of pages) w(`specs/design/pages/${id}.md`, "---\ntype: page\n---\n");
  return root;
}

test("an entity's operations are read from its Operations list, with prohibited ones marked", () => {
  assert.deepEqual(entityOperations("## Operations\n\n- **Create** — x.\n- **AssignSkill** — y.\n- **Delete** — not permitted.\n"),
    [{ name: "create", prohibited: false }, { name: "assign-skill", prohibited: false }, { name: "delete", prohibited: true }]);
});

test("a use case is proven by a scenario tagged with it, or by one for each operation it invokes", () => {
  const root = app({ tests: {
    "app/test/onboard.feature": "Feature: Onboarding\n  @onboard-employee\n  Scenario: a new employee\n    Given x\n",
    "app/frontend/src/offboard.test.jsx": 'it("deactivates an employee @employee.deactivate", () => {});\n',
  } });
  const r = analyzeUi({ project: root });
  assert.equal(r.status, "passed");
  assert.deepEqual(r.useCases.map((u) => [u.tag, u.covered]), [["offboard-employee", true], ["onboard-employee", true]]);
  assert.deepEqual(r.useCases.find((u) => u.tag === "onboard-employee").operations, ["employee.create", "employee.assign-skill"], "Read needs no scenario of its own");
});

test("a use case without its scenario, or missing one of its operations', is not proven, and the report says what to tag", () => {
  const root = app({ tests: { "app/test/employees.feature": "Feature: x\n  @employee.create\n  Scenario: create\n    Given x\n" }, pages: ["employee-detail"] });
  const r = analyzeUi({ project: root });
  assert.equal(r.status, "failed");
  assert.deepEqual(r.useCases.find((u) => u.tag === "onboard-employee").missing, ["employee.assign-skill"]);
  assert.equal(r.useCases.find((u) => u.tag === "offboard-employee").covered, false);
  const reportFile = path.join(root, "evidence", "ui", "report.md");
  const out = checkUi({ project: root, manifest: {}, reportFile });
  assert.equal(out.status, "failed");
  const report = fs.readFileSync(reportFile, "utf8");
  assert.match(report, /\*\*onboard-employee\*\*: tag a scenario `@onboard-employee`, or one for each of `@employee\.assign-skill`/);
  assert.match(report, /## Page specifications no longer used\n\n`specs\/design\/pages\/` holds 1 page specification\./);
});

test("an email address or a package name in a test is not a tag", () => {
  const root = app({ tests: { "app/test/a.test.js": 'import x from "pkg"; // mail hr@onboard-employee.com\n' } });
  assert.equal(analyzeUi({ project: root }).useCases.find((u) => u.tag === "onboard-employee").covered, false);
});
