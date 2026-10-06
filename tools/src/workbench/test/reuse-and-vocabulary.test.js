import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeReuse, checkReuse, duplication, DUP_LINES } from "../../cli/reuse-check.mjs";
import { analyzeUi, unknownSteps } from "../../cli/ui-check.mjs";

function project({ catalog, design, files = {} }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-reuse-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text, null, 2)); };
  w("specs/requirements/capabilities/sales/order/order.md", "---\ntype: entity\ntitle: Order\n---\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| id | uuid | Yes | x |\n\n## Operations\n\n- **Create** — x.\n- **Submit** — x.\n");
  w("specs/requirements/roles/clerk.md", "---\ntype: role\nid: clerk\n---\n");
  w("specs/requirements/capabilities/sales/use-cases/take-order.md", "---\ntype: use-case\ntitle: Take order\n---\n\n## Actors\n\n- [Clerk](../../../roles/clerk.md)\n\n## Invoked Entity Operations\n\n- [Order](../order/order.md) — Create, Submit\n");
  if (catalog) w("specs/design/catalog.json", catalog);
  if (design) w("specs/design/capabilities/sales/design.json", design);
  for (const [rel, text] of Object.entries(files)) w(rel, text);
  return root;
}
const term = (extra = {}) => ({ appliesTo: "operation", means: "m", realization: "r", ...extra });

test("reuse: every applied term needs an implementedBy that exists; without a backend there is nothing to check", () => {
  const catalog = { type: "design-catalog", terms: { "tx.aggregate": term({ implementedBy: "app/backend/src/terms/tx.ts" }), guard: term({ options: { rule: "x" } }) }, defaults: { operation: ["tx.aggregate"] } };
  const design = { type: "capability-design", capability: "sales", entities: { Order: { operations: { submit: { guard: { rule: "has a line" } } } } } };
  assert.equal(analyzeReuse({ project: project({ catalog, design }) }).detail, "no backend yet");

  const root = project({ catalog, design, files: { "app/backend/src/terms/tx.ts": "export const tx = 1;\n" } });
  const r = analyzeReuse({ project: root });
  assert.equal(r.status, "failed");
  assert.deepEqual(r.terms.map((t) => [t.id, t.ok]), [["guard", false], ["tx.aggregate", true]]);
  const reportFile = path.join(root, "evidence", "reuse", "report.md");
  checkReuse({ project: root, manifest: {}, reportFile });
  assert.match(fs.readFileSync(reportFile, "utf8"), /\| `guard` \| ❌ no `implementedBy` \|/);
});

test("reuse: a block of code repeated in two files counts as duplicated, with where it is", () => {
  const block = Array.from({ length: DUP_LINES + 2 }, (_, i) => `  const value${i} = compute(${i}, input.field${i});`).join("\n");
  const root = project({ files: {
    "app/backend/src/a.service.ts": `import x from "y";\nexport function a(input) {\n${block}\n  return 1;\n}\n`,
    "app/backend/src/b.service.ts": `// a copy\nexport function b(input) {\n${block}\n  return 2;\n}\n`,
    "app/backend/src/c.service.ts": "export const c = () => 3;\n",
  } });
  const files = ["a", "b", "c"].map((n) => path.join(root, "app/backend/src", `${n}.service.ts`));
  const d = duplication(files, root);
  assert.equal(d.duplicatedLines, 2 * (DUP_LINES + 2), "both copies of the repeated lines");
  assert.ok(d.percent > 50);
  assert.equal(d.blocks.length, 1, "one block per repeated run, not one per window");
  assert.deepEqual(d.blocks[0].places, ["app/backend/src/a.service.ts:3", "app/backend/src/b.service.ts:3"]);
});

test("tests: each guard the design names needs a rejection scenario tagged @rule:<rule>", () => {
  const catalog = { type: "design-catalog", terms: { guard: term({ options: { rule: "x" } }) } };
  const design = { type: "capability-design", capability: "sales", entities: { Order: { operations: { submit: { guard: { rule: "An order has a line" } } } } } };
  const without = analyzeUi({ project: project({ catalog, design, files: { "app/tests/order.feature": "@take-order\nFeature: x\n" } }) });
  assert.deepEqual(without.rules.map((r) => [r.tag, r.covered, r.on]), [["rule:an-order-has-a-line", false, ["Order.submit"]]]);
  assert.match(without.detail, /1 of 1 guard rules have no rejection scenario/);
  const proven = analyzeUi({ project: project({ catalog, design, files: { "app/tests/order.feature": "@take-order\nFeature: x\n  @rule:an-order-has-a-line\n  Scenario: no line\n" } }) });
  assert.equal(proven.status, "passed");
});

test("tests: every step must be a phrase of the test vocabulary; And continues the previous keyword", () => {
  const vocabulary = { type: "test-vocabulary", steps: {
    "records.exist": { keyword: "Given", pattern: "these {Entity} exist:" },
    "operation.run": { keyword: "When", pattern: "{role} {who} {operation}s {Entity} {label}" },
    "state.is": { keyword: "Then", pattern: "{Entity} {label} is {state}" },
  } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-vocab-"));
  const file = path.join(dir, "a.feature");
  fs.writeFileSync(file, [
    "Feature: x", "  Scenario: y",
    "    Given these Orders exist:", "      | name |", "      | A |",
    '    When clerk "Ann" submits Order "A"',
    '    And clerk "Ann" approves Order "A"',
    '    Then Order "A" is "Submitted"',
    '    And the order is shipped',
    '    Then Order 7 is "x"',
  ].join("\n"));
  assert.deepEqual(unknownSteps([file], vocabulary).map((s) => `${s.line} ${s.keyword} ${s.text}`), [
    "9 Then the order is shipped",
    '10 Then Order 7 is "x"',
  ]);
});
