import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeTestCoverage, analyzeCodeCoverage, analyzeSurfaces, readScope, writeApiCoverage, writePagesCoverage } from "../../cli/coverage-report.mjs";

// A small project: one entity (Create, Read, Submit, and a provisional Reopen), one use case, a
// guard, two terms, a vocabulary whose phrases name the operations they perform (two act through
// the pages), two API scenarios and one end-to-end scenario.
function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-coverage-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text, null, 2)); };
  w("specs/requirements/capabilities/sales/order/order.md", "---\ntype: entity\ntitle: Order\n---\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| id | uuid | Yes | x |\n\n## Operations\n\n- **Create** — x.\n- **Read** — x.\n- **Submit** — x.\n\n## Transitions\n\n- Draft → Submitted: Submit\n- Submitted → Draft: Reopen (provisional)\n");
  w("specs/requirements/roles/clerk.md", "---\ntype: role\nid: clerk\n---\n");
  w("specs/requirements/capabilities/sales/use-cases/take-order.md", "---\ntype: use-case\ntitle: Take order\n---\n\n## Actors\n\n- [Clerk](../../../roles/clerk.md)\n\n## Invoked Entity Operations\n\n- [Order](../order/order.md) — Create, Submit\n");
  w("specs/design/catalog.json", { type: "design-catalog", terms: {
    "tx.aggregate": { appliesTo: "operation", description: "All or nothing.", means: "m", realization: "r", implementedBy: "app/backend/src/tx.ts" },
    guard: { appliesTo: "operation", description: "A rule.", means: "m", realization: "r", implementedBy: "app/backend/src/guard.ts" },
  }, defaults: { operation: ["tx.aggregate"] } });
  w("specs/design/capabilities/sales/design.json", { type: "capability-design", capability: "sales", entities: { Order: { operations: { submit: { guard: { rule: "has a line" } } } } } });
  w("specs/design/test-vocabulary.json", { type: "test-vocabulary", steps: {
    "operation.create": { keyword: "When", pattern: "{role} {who} creates a {Entity} with:", operation: "create" },
    "operation.run": { keyword: "When", pattern: "{role} {who} {operation}s {Entity} {label}", operation: "{operation}" },
    "outcome.cannot": { keyword: "Then", pattern: "{role} {who} cannot {operation} {Entity} {label}", operation: "{operation}", refusal: true },
    "outcome.succeeds": { keyword: "Then", pattern: "it succeeds" },
    "outcome.rejected": { keyword: "Then", pattern: "it is rejected with {code}" },
    "ui.open": { keyword: "When", pattern: "{role} {who} opens {page}", surface: "ui" },
    "ui.perform": { keyword: "When", pattern: "{role} {who} {operation}s a {Entity} on {page}", operation: "{operation}", surface: "ui" },
  } });
  w("app/backend/src/tx.ts", "export const tx = 1;\n");
  w("app/backend/src/guard.ts", "export const guard = 1;\n");
  w("app/migrations/001.sql", "CREATE TABLE orders (id UUID PRIMARY KEY);\n");
  w("app/tests/features/orders.feature", [
    "Feature: Orders", "",
    "  @take-order @term:tx.aggregate", "  Scenario: An order is taken",
    '    When clerk "Cy" creates a Order with:', "      | id |", "      | x  |", '    And clerk "Cy" submits Order "A1"', "    Then it succeeds", "",
    "  @rule:has-a-line @term:guard", "  Scenario: An empty order is refused",
    '    When clerk "Cy" submits Order "A2"', '    Then it is rejected with "RULE_VIOLATION"',
    '    And auditor "Al" cannot create Order "A2"', "",
  ].join("\n"));
  w("app/tests/features/orders-e2e.feature", [
    "Feature: Orders in the browser", "",
    "  @e2e @take-order", "  Scenario: A clerk takes an order on the page",
    '    When clerk "Cy" opens "Order list"', '    And clerk "Cy" creates a Order on "Order list"', "    Then it succeeds", "",
  ].join("\n"));
  return { root, w };
}
const passed = (line, steps) => ({ type: "scenario", line, steps: steps.map((l) => ({ line: l, result: { status: "passed" } })) });

test("requirements from the Specs, proven by tags and by the operations scenarios perform; end-to-end scenarios are kept apart", () => {
  const { root, w } = project();
  let r = analyzeTestCoverage({ project: root });
  const group = (name) => r.groups.find((g) => g.name === name).rows;
  assert.deepEqual(group("Use cases").map((x) => [x.key, x.capability, x.status]), [["use-case:take-order", "sales", "not-run"]]);
  assert.deepEqual(group("Business rules (guards)").map((x) => [x.key, x.ref]), [["rule:has-a-line", "Order.submit"]]);
  const ops = Object.fromEntries(group("Entity operations").map((x) => [x.operation, x]));
  assert.deepEqual(Object.keys(ops).sort(), ["create", "read", "submit"], "a provisional transition has no row");
  assert.equal(ops.create.scenarios.length, 1, "the end-to-end scenario does not count as an API proof; a refusal does not perform");
  assert.equal(ops.create.refusals.length, 1);
  assert.equal(r.ui.length, 1);
  assert.deepEqual(r.ui[0].steps.filter((s) => s.surface === "ui").map((s) => [s.page, s.operation]), [["Order list", null], ["Order list", "create"]]);

  w("evidence/tests/raw/api.json", [{ uri: "tests/features/orders.feature", elements: [passed(4, [5]), { type: "scenario", line: 12, steps: [{ line: 13, result: { status: "failed" } }] }] }]);
  r = analyzeTestCoverage({ project: root });
  assert.equal(group("Use cases")[0].status, "proven");
  assert.equal(group("Business rules (guards)")[0].status, "failing");
});

test("API: each requirement tested, built but not tested, deferred by the current slice, or missed", () => {
  const { root, w } = project();
  w("evidence/tests/raw/api.json", [{ uri: "tests/features/orders.feature", elements: [passed(4, [5, 8, 9]), passed(12, [13, 14, 15])] }]);
  let s = analyzeSurfaces({ project: root });
  const row = (key) => s.api.groups.flatMap((g) => g.rows).find((x) => x.key === key);
  assert.equal(row("operation:Order.submit").state, "tested");
  assert.equal(row("operation:Order.read").state, "missed", "in scope, nothing shows it built");
  assert.equal(row("feature:tx.aggregate").state, "tested", "an application Feature, proven by its older @term tag");
  assert.equal(row("term:guard"), undefined, "the design vocabulary (guard) is not a Feature: the guard rule is its row");

  w("evidence/coverage/raw/implementation.json", { requirements: { "operation:Order.read": { api: ["app/backend/src/tx.ts"] } } });
  s = analyzeSurfaces({ project: root });
  assert.equal(row("operation:Order.read").state, "untested", "the map shows it built; no scenario proves it");

  w("evidence/coverage/raw/implementation.json", { requirements: {} });
  w("work/current/scope.json", { slice: "Slice 1: taking orders", deferred: [{ items: ["operation:Order.read"], until: "Slice 2", reason: "lists come with the pages" }] });
  assert.equal(readScope(root).slice, "Slice 1: taking orders");
  s = analyzeSurfaces({ project: root });
  assert.equal(row("operation:Order.read").state, "deferred");

  const reportFile = path.join(root, "evidence", "coverage", "api.md");
  const out = writeApiCoverage({ project: root, manifest: {}, reportFile });
  assert.equal(out.status, "partial");
  assert.deepEqual([out.want, out.built, out.tested, out.exercised], [7, 6, 6, null]);
  assert.equal(out.detail, "6 of 7 requirements tested (86%)");
  const md = fs.readFileSync(reportFile, "utf8");
  assert.match(md, /\| Requirements built \| 7 \| 6 \| 86% \|\n\| Requirements tested \| 7 \| 6 \| 86% \|\n\| Backend code exercised \| 80% of its lines \| not measured \| — \|/);
  assert.match(md, /Current slice: \*\*Slice 1: taking orders\*\*\. Deferred by the current work \(`work\/current\/scope\.json`\): operation:Order\.read, until Slice 2 \(lists come with the pages\)\./);
  assert.match(md, /\| Order · read \| 🗓️ deferred until Slice 2 \| — \|/);
  assert.match(md, /## Code exercised by the tests\n\nNot measured yet/);
});

test("pages: the application's page inventory, built on the real API, and the Specs' entities, operations and use cases on it", () => {
  const { root, w } = project();
  const reportFile = path.join(root, "evidence", "coverage", "pages.md");
  let out = writePagesCoverage({ project: root, manifest: {}, reportFile });
  assert.equal(out.status, "missing");
  assert.equal(out.detail, "The application does not report its pages yet");
  assert.deepEqual([out.entities, out.operations, out.useCases], [{ want: 1, on: null }, { want: 3, on: null, tested: 0 }, { want: 1, on: null, walked: 0 }], "nothing is claimed on a page without an inventory");
  assert.match(fs.readFileSync(reportFile, "utf8"), /\| Entities on pages \| 1 \| not reported \| — \|/);

  w("app/frontend/src/OrderList.jsx", "export default 1;\n");
  w("app/frontend/src/OrderDetail.jsx", "export default 1;\n");
  w("evidence/coverage/raw/implementation.json", { pages: [
    { page: "Order list", kind: "list", abe: "order", file: "app/frontend/src/OrderList.jsx", dataSource: "api", entities: ["Order"], operations: ["Order.read", "Order.create"], useCases: ["take-order"] },
    { page: "Order detail", kind: "detail", abe: "order", file: "app/frontend/src/OrderDetail.jsx", dataSource: "prototype", entities: ["Order"], operations: ["Order.submit"] },
  ] });
  w("evidence/tests/raw/e2e.json", [{ uri: "tests/features/orders-e2e.feature", elements: [passed(4, [5, 6, 7])] }]);
  w("evidence/coverage/raw/frontend/coverage-summary.json", { total: { lines: { covered: 20, total: 100, pct: 20 }, branches: { covered: 1, total: 2, pct: 50 }, functions: { pct: 50 } } });
  w("evidence/coverage/raw/frontend/run.json", { run: "End-to-end scenarios", tool: "Playwright with V8", layer: "frontend", excluded: [] });
  const s = analyzeSurfaces({ project: root });
  assert.deepEqual(s.pages.rows.map((p) => [p.page, p.built, p.state]), [["Order list", true, "tested"], ["Order detail", false, "missed"]], "a page still on a prototype data source is not built");
  assert.deepEqual(s.pages.operations.rows.map((o) => [o.operation, o.onPage, o.tested]), [["Order.create", true, true], ["Order.read", true, false], ["Order.submit", false, false]], "an operation counts on a page only when the page is built");

  w("work/current/scope.json", { slice: "Slice 1", deferred: [{ items: ["page:Order detail"], until: "Slice 2" }] });
  out = writePagesCoverage({ project: root, manifest: {}, reportFile });
  assert.deepEqual([out.listed, out.built, out.tested, out.entities, out.operations, out.useCases, out.exercised], [2, 1, 1, { want: 1, on: 1 }, { want: 3, on: 2, tested: 1 }, { want: 1, on: 1, walked: 1 }, 20]);
  assert.equal(out.detail, "1 of 2 pages built on the real API");
  assert.equal(out.status, "partial");
  const md = fs.readFileSync(reportFile, "utf8");
  assert.match(md, /\| Pages built \(of those reported\) \| 2 \| 1 \| 50% \|\n\| Entities on pages \| 1 \| 1 \| 100% \|\n\| Operations on pages \| 3 \| 2 \| 67% \|\n\| Use cases on pages \| 1 \| 1 \| 100% \|\n\| Pages tested \| 2 \| 1 \| 50% \|\n\| Operations tested through pages \| 3 \| 1 \| 33% \|/);
  assert.match(md, /\| \[Order list\]\(\.\.\/\.\.\/app\/frontend\/src\/OrderList\.jsx\) \| list \(order\) \| real API \| Order \| Order\.read, Order\.create \| ✅ tested \|/);
  assert.match(md, /\| \[Order detail\]\([^)]+\) \| detail \(order\) \| ⚠️ prototype \| Order \| Order\.submit \| 🗓️ deferred until Slice 2 \|/);
  assert.match(md, /\| Order\.submit \| ❌ \| — \|/);
  assert.match(md, /The tests exercised \*\*20% of the frontend's lines\*\* \(20 of 100\)/);
  assert.equal(analyzeCodeCoverage({ project: root }).runs[0].name, "frontend");
});
