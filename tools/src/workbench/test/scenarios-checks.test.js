// The Scenarios row (method/features/ui-design/operation-coverage.md, use-cases-proven): every use
// case proven by a scenario tagged with it, or by one for each operation it invokes; every business
// rule by scenarios tagged @rule:<id>. Run through the Features' checks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rowsOf } from "./checks-support.js";

// A small application: an Employee ABE with two use cases, one role, and the App area's tests.
function app({ tests = {}, extra = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ui-app-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  const cap = "specs/requirements/capabilities/staff";
  w(`${cap}/employee/employee.md`, "---\ntype: entity\ntitle: Employee\n---\n\n## Operations\n\n- **Create** — register.\n- **Read** — view.\n- **Deactivate** — set inactive.\n- **AssignSkill** — record a skill.\n");
  w("specs/requirements/roles/hr-manager.md", "---\ntype: role\nid: hrManager\n---\n# HR Manager\n");
  const useCase = (file, ops) => w(`${cap}/use-cases/${file}.md`, `---\ntype: use-case\ntitle: ${file}\n---\n\n## Actors\n\n- [HR Manager](../../../roles/hr-manager.md)\n\n## Invoked Entity Operations\n\n- [Employee](../employee/employee.md) — ${ops}\n`);
  useCase("onboard-employee", "Create, AssignSkill, Read");
  useCase("offboard-employee", "Read, Deactivate");
  for (const [rel, text] of Object.entries({ ...tests, ...extra })) w(rel, text);
  return root;
}
const scenarios = async (root) => (await rowsOf(root)).get("scenarios");

test("a use case is proven by a scenario tagged with it, or by one for each operation it invokes (Read needs none)", async () => {
  const r = await scenarios(app({ tests: {
    "app/test/onboard.feature": "Feature: Onboarding\n  @onboard-employee\n  Scenario: a new employee\n    Given x\n",
    "app/frontend/src/offboard.test.jsx": 'it("deactivates an employee @employee.deactivate", () => {});\n',
  } }));
  assert.equal(r.status, "passed", r.failures.join("\n"));
});

test("a use case without its scenario, or missing one of its operations', is not proven, and says what to tag", async () => {
  const r = await scenarios(app({ tests: { "app/test/employees.feature": "Feature: x\n  @employee.create\n  Scenario: create\n    Given x\n" } }));
  assert.equal(r.status, "failed");
  const text = r.failures.join("\n");
  assert.match(text, /onboard-employee: tag a scenario `@onboard-employee`, or one for each of `@employee\.assign-skill`/);
  assert.match(text, /offboard-employee: tag a scenario `@offboard-employee`, or one for each of `@employee\.deactivate`/);
});

test("an email address or a package name in a test is not a tag", async () => {
  const r = await scenarios(app({ tests: { "app/test/a.test.js": 'import x from "pkg"; // mail hr@onboard-employee.com\n' } }));
  assert.match(r.failures.join("\n"), /onboard-employee: tag a scenario/);
});

test("each business rule, in its entity's Rules or its own file, needs scenarios tagged @rule:<id>", async () => {
  const rules = {
    "specs/requirements/capabilities/staff/employee/employee.md": "---\ntype: entity\ntitle: Employee\n---\n\n## Operations\n\n- **Create** — register.\n- **Read** — view.\n- **Deactivate** — set inactive.\n- **AssignSkill** — record a skill.\n\n## Rules\n\n- **An employee has a manager** — Each employee reports to someone.\n- [Credit limit](../../../rules/credit-limit.md).\n",
    "specs/requirements/rules/credit-limit.md": "---\ntype: business-rule\ntitle: Credit limit\n---\n\n# Credit limit\n",
  };
  const proving = "Feature: x\n  @onboard-employee\n  Scenario: a\n  @offboard-employee\n  Scenario: b\n";
  const without = await scenarios(app({ extra: rules, tests: { "app/tests/e.feature": proving } }));
  assert.match(without.failures.join("\n"), /2 of 2 business rules have no scenario \(@rule:an-employee-has-a-manager, @rule:credit-limit\)/, "a link to a rule's own file is that rule, not another");
  const proven = await scenarios(app({ extra: rules, tests: { "app/tests/e.feature": `${proving}  @rule:an-employee-has-a-manager\n  Scenario: c\n  @rule:credit-limit\n  Scenario: d\n` } }));
  assert.equal(proven.status, "passed", proven.failures.join("\n"));
});
