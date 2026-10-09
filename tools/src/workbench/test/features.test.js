// The unified Feature (method/metamodel/feature.md): optional Features read through their former
// names, applied in the requirements or the design, and their promises proven on each object.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readFeatureCatalog, canonicalId, normalizeCatalog, provesOf } from "../../cli/feature-catalog.mjs";
import { analyzeFeatures, checkFeatures, listedFeatures } from "../../cli/features-check.mjs";
import { migrateFeatures } from "../../cli/migrate-features.mjs";
import { analyzeDesign } from "../../cli/design-model.mjs";

const fc = readFeatureCatalog(null, {});

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-features-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text, null, 2));
  }
  return root;
}
const entity = (title, features = "", extra = "") => `---\ntype: entity\ntitle: ${title}\n---\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| id | uuid | Yes | x |\n\n## Operations\n\n- **Create** — x.\n- **Update** — x.\n${features ? `\n${features}\n` : ""}${extra}`;
const vocabulary = { type: "test-vocabulary", steps: { "operation.update": { keyword: "When", pattern: "{role} {who} updates {Entity} {label}", operation: "update" } } };

test("former Aspect and Design Term names resolve to one Feature id; the design vocabulary is not a Feature", () => {
  assert.equal(canonicalId("versioning", fc), "optimistic-concurrency");
  assert.equal(canonicalId("concurrency.version", fc), "optimistic-concurrency");
  assert.equal(canonicalId("softDelete", fc), "soft-delete");
  assert.equal(canonicalId("display.label", fc), "label");
  assert.ok(fc.vocabulary.has("guard"));
  assert.ok(!fc.features.has("guard"));
  const n = normalizeCatalog({ type: "design-catalog", terms: { "concurrency.version": { appliesTo: "entity", means: "m", realization: "r", implementedBy: "x.ts" }, "dispatch.window": { appliesTo: "operation", means: "m", realization: "r" } }, defaults: { app: ["errors.standard"] } }, fc);
  assert.equal(n.terms["optimistic-concurrency"].implementedBy, "x.ts", "the application's realization, under the Feature's id");
  assert.equal(n.terms["optimistic-concurrency"].source, "method");
  assert.equal(n.terms["dispatch.window"].source, "app", "a term no Method Feature names stays the application's own");
  assert.deepEqual(n.defaults.app, ["standard-errors"]);
  assert.deepEqual(n.renamed.find(([a]) => a === "concurrency.version"), ["concurrency.version", "optimistic-concurrency"]);
  const p = provesOf(["@feature:optimistic-concurrency/stale-rejected", "@term:versioning"], "optimistic-concurrency", fc);
  assert.ok(p.feature);
  assert.deepEqual([...p.promises], ["stale-rejected"], "the retired @term tag proves nothing");
  assert.ok(!provesOf(["@term:versioning"], "optimistic-concurrency").feature);
  assert.deepEqual(listedFeatures("- `optimistic-concurrency`\n- **audit-trail** (createdBy)\n- soft-delete: x\n"), ["optimistic-concurrency", "audit-trail", "soft-delete"]);
});

test("a Feature in the unified catalog form reads its meaning from the Method; the design checks it against its scope", () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order"),
    "specs/design/catalog.json": { type: "design-catalog", features: { "optimistic-concurrency": { realization: "version-column", implementedBy: "app/backend/src/c.ts" }, "standard-errors": { realization: "an error mapper" } }, defaults: { application: ["standard-errors"] } },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {}, unique: { columns: [["id"]] } }, operations: { update: { guard: { rule: "x" } } } } } },
  });
  const r = analyzeDesign(path.join(root, "specs"));
  assert.deepEqual(r.problems, []);
  fs.writeFileSync(path.join(root, "specs/design/capabilities/sales/design.json"), JSON.stringify({ type: "capability-design", capability: "sales", entities: { Order: { operations: { update: { "optimistic-concurrency": {} } } } } }));
  assert.match(analyzeDesign(path.join(root, "specs")).problems[0].problem, /`optimistic-concurrency` applies to entity, not operation/);
});

test("Features check: each promise proven on each object; one entity's proof does not stand for another", () => {
  const feature = [
    "Feature: Orders", "",
    "  @feature:optimistic-concurrency/stale-rejected @feature:optimistic-concurrency/increments", "  Scenario: Order versions",
    '    When clerk "Cy" updates Order "A"', "",
    "  @feature:optimistic-concurrency", "  Scenario: Invoice is exercised, no promise named",
    '    When clerk "Cy" updates Invoice "B"', "",
  ].join("\n");
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Features\n\n- optimistic-concurrency"),
    "specs/requirements/capabilities/sales/order/invoice.md": entity("Invoice", "## Features\n\n- optimistic-concurrency"),
    "specs/design/catalog.json": { type: "design-catalog", features: { "optimistic-concurrency": { realization: "version-column", implementedBy: "app/backend/src/c.ts" } } },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {} } }, Invoice: { features: { "optimistic-concurrency": {} } } } },
    "specs/design/test-vocabulary.json": vocabulary,
    "app/backend/src/c.ts": "export {};\n",
    "app/tests/features/orders.feature": feature,
    "evidence/tests/raw/api.json": [{ uri: "tests/features/orders.feature", elements: [
      { type: "scenario", line: 4, steps: [{ line: 5, result: { status: "passed" } }] },
      { type: "scenario", line: 8, steps: [{ line: 9, result: { status: "passed" } }] },
    ] }],
  });
  const r = analyzeFeatures({ project: root });
  assert.deepEqual(r.problems, []);
  const on = (object) => r.applications.find((a) => a.id === "optimistic-concurrency" && a.object === object);
  assert.deepEqual(on("Order").promises.map((p) => [p.id, p.state]), [["increments", "passed"], ["stale-rejected", "passed"], ["no-silent-overwrite", "unproven"]]);
  assert.deepEqual([...on("Invoice").in].sort(), ["design", "requirements"]);
  assert.ok(on("Invoice").promises.every((p) => p.state === "unproven"), "the Order's proof is not the Invoice's; a tag without a promise proves none");
  assert.equal(on("Invoice").untagged, 1);
  assert.equal(r.status, "partial");
  assert.deepEqual(r.count, { have: 2, want: 6 });
  const reportFile = path.join(root, "evidence/checks/features.md");
  checkFeatures({ project: root, reportFile });
  assert.match(fs.readFileSync(reportFile, "utf8"), /\| `optimistic-concurrency` \| Invoice \| requirements, design \| `app\/backend\/src\/c\.ts` \| 0 of 3 · 1 scenario tagged without a promise \|/);
});

test("Features check: the retired forms are reported, not read: ## Aspects, former names, @term and @check tags", () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Aspects\n\n- versioning"),
    "specs/requirements/capabilities/sales/order/invoice.md": entity("Invoice", "## Features\n\n- softDelete"),
    "app/tests/features/orders.feature": "Feature: x\n\n  @term:versioning @check:end-to-end-tests.3\n  Scenario: y\n    Then z\n",
  });
  const r = analyzeFeatures({ project: root });
  const problems = r.problems.map((p) => p.problem).join("\n");
  assert.match(problems, /the retired `## Aspects` section is not read: write `## Features`; run `mde migrate-features`/);
  assert.match(problems, /`softDelete` is a former name of `soft-delete`/);
  assert.match(problems, /1 scenario carries retired tags \(`@term:`, `@check:`\), which prove nothing/);
  assert.ok(!r.applications.some((a) => a.object === "Order"), "an ## Aspects section applies nothing");
});

test("Features check: where a Feature may be applied, and that the design realizes what the requirements ask", () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Features\n\n- storage-naming\n- soft-delete\n- no-such-feature"),
    "specs/design/catalog.json": { type: "design-catalog", features: {} },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { features: { bookmarks: {} } } } },
  });
  const problems = analyzeFeatures({ project: root }).problems.map((p) => p.problem);
  assert.ok(problems.some((p) => /`no-such-feature` is neither an optional Feature/.test(p)));
  assert.ok(problems.some((p) => /`storage-naming` is a design choice, not a business need/.test(p)));
  assert.ok(problems.some((p) => /`bookmarks` is a business need the requirements never asked for/.test(p)));
  assert.ok(problems.some((p) => /`soft-delete` is applied in the requirements but not realized/.test(p)));
});

test("Features check: the invocation convention the architecture declares", () => {
  const root = project({
    "specs/architecture/overview.md": "---\ntype: architecture\ninvocation:\n  entities: app/backend/src/entities\n  marker: \"MDE: {feature}\"\n---\n",
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Features\n\n- optimistic-concurrency\n- soft-delete"),
    "specs/design/catalog.json": { type: "design-catalog", features: { "optimistic-concurrency": { realization: "r", implementedBy: "app/backend/src/c.ts" }, "soft-delete": { realization: "r", implementedBy: "app/backend/src/c.ts" } } },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {}, "soft-delete": {} } } } },
    "app/backend/src/c.ts": "export {};\n",
    "app/backend/src/entities/order.ts": "// MDE: optimistic-concurrency\n// MDE: bookmarks\n",
  });
  const r = analyzeFeatures({ project: root });
  assert.ok(r.invocation.declared);
  assert.deepEqual(r.invocation.entities.map((e) => [e.entity, e.missing, e.extra]), [["Order", ["soft-delete"], ["bookmarks"]]]);
});

test("migrate-features: names to ids, terms to features, tags to Feature tags; nothing is written without --write", () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Aspects\n\n- versioning\n- audit (updatedBy)"),
    "specs/design/catalog.json": { type: "design-catalog", terms: { "concurrency.version": { appliesTo: "entity", means: "m", realization: "version column", implementedBy: "x.ts", adds: ["version"] }, guard: { appliesTo: "operation", means: "m", realization: "r" }, "dispatch.window": { appliesTo: "operation", means: "m", realization: "r" } }, defaults: { app: ["errors.standard"] } },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { terms: { "concurrency.version": {} }, operations: { update: { guard: { rule: "x" }, "input.default": { field: "d" } } } } } },
    "app/tests/features/orders.feature": "Feature: x\n\n  @term:concurrency.version @term:guard\n  Scenario: y\n    Then z\n",
  });
  const dry = migrateFeatures({ project: root });
  assert.ok(dry.changes.length >= 4);
  assert.match(fs.readFileSync(path.join(root, "specs/design/catalog.json"), "utf8"), /"terms"/, "a dry run writes nothing");
  const r = migrateFeatures({ project: root, write: true });
  assert.deepEqual(r.unknown, ["dispatch.window"]);
  assert.match(fs.readFileSync(path.join(root, "specs/requirements/capabilities/sales/order/order.md"), "utf8"), /## Features\n\n- optimistic-concurrency\n- audit-trail \(updatedBy\)/);
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "specs/design/catalog.json"), "utf8"));
  assert.deepEqual(catalog.features["optimistic-concurrency"], { realization: "version column", implementedBy: "x.ts", adds: ["version"] }, "a Method Feature keeps only the application's realization");
  assert.ok(catalog.features["dispatch.window"].means, "the application's own term stays whole");
  assert.equal(catalog.features.guard, undefined, "the design vocabulary is the Method's");
  assert.deepEqual(catalog.defaults, { application: ["standard-errors"] });
  const design = JSON.parse(fs.readFileSync(path.join(root, "specs/design/capabilities/sales/design.json"), "utf8"));
  assert.deepEqual(Object.keys(design.entities.Order.features), ["optimistic-concurrency"]);
  assert.deepEqual(Object.keys(design.entities.Order.operations.update), ["guard", "default"]);
  assert.match(fs.readFileSync(path.join(root, "app/tests/features/orders.feature"), "utf8"), /@feature:optimistic-concurrency @term:guard/);
  assert.deepEqual(r.needsPromise.map((n) => n.feature), ["optimistic-concurrency"], "a person says which promise it proves");
  assert.equal(migrateFeatures({ project: root }).changes.length, 0, "migrated once");
});
