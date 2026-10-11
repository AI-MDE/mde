import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeReuse, checkReuse, duplication, DUP_LINES } from "../../cli/reuse-check.mjs";
import { analyzeUi } from "../../cli/ui-check.mjs";
import { analyzeTerms, checkTerms } from "../../cli/terms-check.mjs";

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

test("terms: every applied Feature is described and verified by passing @feature scenarios, whatever implements it; without a backend there is nothing to check", () => {
  const catalog = { type: "design-catalog", features: {
    "tx-aggregate": term({ description: "All or nothing.", implementedBy: "app/backend/src/terms/tx.ts" }),
    "order-check": term({ options: { rule: "x" } }),
    "unused-feature": term(),
  }, defaults: { operation: ["tx-aggregate"] } };
  const design = { type: "capability-design", capability: "sales", entities: { Order: { operations: { submit: { "order-check": { rule: "has a line" } } } } } };
  assert.equal(analyzeTerms({ project: project({ catalog, design }) }).detail, "no backend yet");

  const feature = "@sales\nFeature: Orders\n\n  @feature:tx-aggregate\n  Scenario: All or nothing\n    Then it succeeds\n\n  @feature:order-check @rule:has-a-line\n  Scenario: Refused\n    Then it succeeds\n";
  const root = project({ catalog, design, files: { "app/backend/src/terms/tx.ts": "export const tx = 1;\n", "app/tests/features/orders.feature": feature } });
  let r = analyzeTerms({ project: root });
  assert.equal(r.status, "failed");
  const byId = Object.fromEntries(r.terms.map((t) => [t.id, t]));
  assert.deepEqual(byId["tx-aggregate"].appliedBy, ["default"]);
  assert.deepEqual(byId["order-check"].appliedBy, ["Order.submit"]);
  assert.deepEqual(byId["order-check"].problems, ["no description", "a verifying scenario has not run"], "the catalog names no implementation, and none is asked for");
  assert.deepEqual(byId["unused-feature"].problems, [], "a Feature nothing applies is not checked");
  assert.equal(byId["tx-aggregate"].scenarios[0].line, 5);

  // The last Cucumber report: the order check's scenario failed, the transaction's passed.
  const report = [{ uri: "tests/features/orders.feature", elements: [
    { type: "scenario", line: 5, steps: [{ line: 6, result: { status: "passed" } }] },
    { type: "scenario", line: 9, steps: [{ line: 10, result: { status: "failed", error_message: "x" } }] },
  ] }];
  fs.mkdirSync(path.join(root, "evidence", "tests"), { recursive: true });
  fs.writeFileSync(path.join(root, "evidence", "tests", "scenarios.json"), JSON.stringify(report));
  r = analyzeTerms({ project: root });
  assert.equal(r.terms.find((t) => t.id === "tx-aggregate").verified, "passed");
  assert.equal(r.terms.find((t) => t.id === "order-check").verified, "failed");
  assert.equal(r.detail, "of 2 applied terms, 1 not described, 1 not verified");
  const reportFile = path.join(root, "evidence", "terms", "report.md");
  checkTerms({ project: root, manifest: {}, reportFile });
  assert.match(fs.readFileSync(reportFile, "utf8"), /\| `order-check` \| — \| ❌ failed \(1\) \| no description; a verifying scenario failed \|/);
  assert.match(fs.readFileSync(reportFile, "utf8"), /\| `tx-aggregate` \| All or nothing\. \| ✅ passed \(1\) \| — \|/);
});

test("reuse: duplication and lines per entity; without a backend there is nothing to check", () => {
  assert.equal(analyzeReuse({ project: project({}) }).detail, "no backend yet");
  const root = project({ files: { "app/backend/src/a.ts": "export const a = 1;\n" } });
  const r = analyzeReuse({ project: root });
  assert.equal(r.status, "passed");
  assert.equal(r.detail, "0% duplicated code; 1 lines per entity");
  const reportFile = path.join(root, "evidence", "reuse", "report.md");
  checkReuse({ project: root, manifest: {}, reportFile });
  assert.match(fs.readFileSync(reportFile, "utf8"), /# Reuse — no repeated code/);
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

test("tests: each business rule of the requirements, in its entity's Rules or its own file, needs scenarios tagged @rule:<id>", () => {
  const files = {
    "specs/requirements/capabilities/sales/order/order.md": "---\ntype: entity\ntitle: Order\n---\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| id | uuid | Yes | x |\n\n## Operations\n\n- **Create** — x.\n- **Submit** — x.\n\n## Rules\n\n- **An order has a line** — An order is submitted only with a line.\n- [Credit limit](../../../rules/credit-limit.md).\n",
    "specs/requirements/rules/credit-limit.md": "---\ntype: business-rule\ntitle: Credit limit\n---\n\n# Credit limit\n",
  };
  const without = analyzeUi({ project: project({ files: { ...files, "app/tests/order.feature": "@take-order\nFeature: x\n" } }) });
  assert.deepEqual(without.rules.map((r) => [r.tag, r.covered, r.entity]), [["rule:an-order-has-a-line", false, "Order"], ["rule:credit-limit", false, null]], "a link to a rule's own file is that rule, not another");
  assert.match(without.detail, /2 of 2 business rules have no scenario/);
  const proven = analyzeUi({ project: project({ files: { ...files, "app/tests/order.feature": "@take-order\nFeature: x\n  @rule:an-order-has-a-line\n  Scenario: no line\n  @rule:credit-limit\n  Scenario: over the limit\n" } }) });
  assert.equal(proven.status, "passed");
});
