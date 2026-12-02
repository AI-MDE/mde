// The unified Feature (method/metamodel/shared/feature.md): optional Features read through their former
// names, applied in the requirements or the design, and their promises proven on each object.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readFeatureCatalog, canonicalId, normalizeCatalog, provesOf } from "../../cli/feature-catalog.mjs";
import { fileURLToPath } from "node:url";
import { listedFeatures } from "../../cli/features-check.mjs";
import { migrateFeatures } from "../../cli/migrate-features.mjs";
import { runFeatureChecks } from "../../cli/feature-checks.mjs";
import { loadFacts } from "../../cli/check-facts.mjs";

// The Features row's rules are the Features' checks (method/features/application-design/aspect-realization.md),
// run from their steps; these run them on a fixture and read one check's result.
const methodDir = fileURLToPath(new URL("../../../../method", import.meta.url));
async function check(root, id) {
  const { results } = await runFeatureChecks({ project: root, manifest: {}, methodDir });
  const r = results.find((x) => x.id === `application-design-aspect-realization/${id}`);
  assert.ok(r, `no check ${id}`);
  return r;
}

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

test("former Aspect and Design Term names resolve to one Feature id; the design vocabulary is not a Feature", () => {
  assert.equal(canonicalId("versioning", fc), "optimistic-concurrency");
  assert.equal(canonicalId("concurrency.version", fc), "optimistic-concurrency");
  assert.equal(canonicalId("softDelete", fc), "soft-delete");
  assert.equal(canonicalId("display.label", fc), "label");
  assert.ok(fc.vocabulary.has("sets"));
  assert.ok(!fc.features.has("sets"));
  assert.ok(!fc.vocabulary.has("guard"), "guard is retired: a business rule is the requirements'");
  const n = normalizeCatalog({ type: "design-catalog", terms: { "concurrency.version": { appliesTo: "entity", means: "m", realization: "r", implementedBy: "x.ts" }, "dispatch.window": { appliesTo: "operation", means: "m", realization: "r" } }, defaults: { app: ["errors.standard"] } }, fc);
  assert.equal(n.terms["optimistic-concurrency"].realization, "r", "the application's realization, under the Feature's id");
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

test("a Feature in the unified catalog form reads its meaning from the Method; the design checks it against its scope", async () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order"),
    "specs/design/catalog.json": { type: "design-catalog", features: { "optimistic-concurrency": { realization: "version-column", implementedBy: "app/backend/src/c.ts" }, "standard-errors": { realization: "an error mapper" } }, defaults: { application: ["standard-errors"] } },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {}, unique: { columns: [["id"]] } }, operations: { update: { sets: { fields: "x" } } } } } },
  });
  const design = async () => (await runFeatureChecks({ project: root, manifest: {}, methodDir })).results.find((r) => r.id === "design-in-catalog-terms/designs-use-catalog").failures;
  assert.deepEqual(await design(), []);
  fs.writeFileSync(path.join(root, "specs/design/capabilities/sales/design.json"), JSON.stringify({ type: "capability-design", capability: "sales", entities: { Order: { operations: { update: { "optimistic-concurrency": {} } } } } }));
  assert.match((await design()).join("\n"), /`optimistic-concurrency` applies to entity, not operation/);
});

test("Features check: each promise proven once, on any object that applies the Feature; a tag without a promise proves none", async () => {
  const feature = [
    "Feature: Orders", "",
    "  @feature:optimistic-concurrency/stale-rejected @feature:optimistic-concurrency/increments @order.update", "  Scenario: Order versions",
    '    When clerk "Cy" updates Order "A"', "",
    "  @feature:optimistic-concurrency @invoice.update", "  Scenario: Invoice is exercised, no promise named",
    '    When clerk "Cy" updates Invoice "B"', "",
  ].join("\n");
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Features\n\n- optimistic-concurrency"),
    "specs/requirements/capabilities/sales/order/invoice.md": entity("Invoice", "## Features\n\n- optimistic-concurrency"),
    "specs/design/catalog.json": { type: "design-catalog", features: { "optimistic-concurrency": { realization: "version-column", implementedBy: "app/backend/src/c.ts" } } },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {} } }, Invoice: { features: { "optimistic-concurrency": {} } } } },
    "app/backend/src/c.ts": "export {};\n",
    "app/tests/features/orders.feature": feature,
    "evidence/tests/raw/api.json": [{ uri: "tests/features/orders.feature", elements: [
      { type: "scenario", line: 4, steps: [{ line: 5, result: { status: "passed" } }] },
      { type: "scenario", line: 8, steps: [{ line: 9, result: { status: "passed" } }] },
    ] }],
  });
  for (const id of ["features-known", "features-allowed", "features-realized", "features-current-forms"]) assert.equal((await check(root, id)).status, "passed", id);
  const proven = await check(root, "features-proven");
  assert.equal(proven.status, "partial", "promises not proven yet are short, not failed");
  const text = proven.failures.join("\n");
  assert.match(text, /`optimistic-concurrency` \(on any of Invoice, Order\): `no-silent-overwrite` is proven by no scenario yet/, "a promise no scenario names is short");
  assert.doesNotMatch(text, /`(increments|stale-rejected)` is proven by no scenario/, "the Order's two tagged promises prove the Feature for the Invoice too: it is implemented once");
  assert.equal(proven.failures.length, 1, "one promise short, once for the Feature, not once per object");
});

test("Features check: the retired forms are reported, not read: ## Aspects, former names, @term and @check tags", async () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Aspects\n\n- versioning"),
    "specs/requirements/capabilities/sales/order/invoice.md": entity("Invoice", "## Features\n\n- softDelete"),
    "app/tests/features/orders.feature": "Feature: x\n\n  @term:versioning @check:end-to-end-tests.3\n  Scenario: y\n    Then z\n",
  });
  const forms = (await check(root, "features-current-forms")).failures.join("\n");
  assert.match(forms, /the retired `## Aspects` section is not read: write `## Features`; run `mde migrate-features`/);
  assert.match(forms, /1 scenario carries retired tags \(`@term:`, `@check:`\), which prove nothing/);
  assert.match((await check(root, "features-known")).failures.join("\n"), /`softDelete` is a former name of `soft-delete`/);
  const facts = await loadFacts({ project: root, manifest: {}, methodDir });
  assert.ok(!facts.features.uses.some((a) => a.object === "Order"), "an ## Aspects section applies nothing");
});

test("Features check: where a Feature may be applied, and that the design realizes what the requirements ask", async () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Features\n\n- storage-naming\n- soft-delete\n- no-such-feature"),
    "specs/design/catalog.json": { type: "design-catalog", features: {} },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { features: { bookmarks: {} } } } },
  });
  const problems = [...(await check(root, "features-known")).failures, ...(await check(root, "features-allowed")).failures, ...(await check(root, "features-realized")).failures];
  assert.ok(problems.some((p) => /`no-such-feature` is neither an optional Feature/.test(p)));
  assert.ok(problems.some((p) => /`storage-naming` is a design choice, not a business need/.test(p)));
  assert.ok(problems.some((p) => /`bookmarks` is a business need the requirements never asked for/.test(p)));
  assert.ok(problems.some((p) => /`soft-delete` is applied in the requirements but not realized/.test(p)));
});

test("migrate-features: names to ids, terms to features, tags to Feature tags; nothing is written without --write", () => {
  const root = project({
    "specs/requirements/capabilities/sales/order/order.md": entity("Order", "## Aspects\n\n- versioning\n- audit (updatedBy)"),
    "specs/design/catalog.json": { type: "design-catalog", terms: { "concurrency.version": { appliesTo: "entity", means: "m", realization: "version column", implementedBy: "x.ts", adds: ["version"] }, sets: { appliesTo: "operation", means: "m", realization: "r" }, "dispatch.window": { appliesTo: "operation", means: "m", realization: "r" } }, defaults: { app: ["errors.standard"] } },
    "specs/design/capabilities/sales/design.json": { type: "capability-design", capability: "sales", entities: { Order: { terms: { "concurrency.version": {} }, operations: { update: { sets: { fields: "x" }, "input.default": { field: "d" } } } } } },
    "app/tests/features/orders.feature": "Feature: x\n\n  @term:concurrency.version @term:sets\n  Scenario: y\n    Then z\n",
  });
  const dry = migrateFeatures({ project: root });
  assert.ok(dry.changes.length >= 4);
  assert.match(fs.readFileSync(path.join(root, "specs/design/catalog.json"), "utf8"), /"terms"/, "a dry run writes nothing");
  const r = migrateFeatures({ project: root, write: true });
  assert.deepEqual(r.unknown, ["dispatch.window"]);
  assert.match(fs.readFileSync(path.join(root, "specs/requirements/capabilities/sales/order/order.md"), "utf8"), /## Features\n\n- optimistic-concurrency\n- audit-trail \(updatedBy\)/);
  const catalog = JSON.parse(fs.readFileSync(path.join(root, "specs/design/catalog.json"), "utf8"));
  assert.deepEqual(catalog.features["optimistic-concurrency"], { realization: "version column", adds: ["version"] }, "a Method Feature keeps only the application's realization; where it is implemented is not the design's");
  assert.ok(catalog.features["dispatch.window"].means, "the application's own term stays whole");
  assert.equal(catalog.features.sets, undefined, "the design vocabulary is the Method's");
  assert.deepEqual(catalog.defaults, { application: ["standard-errors"] });
  const design = JSON.parse(fs.readFileSync(path.join(root, "specs/design/capabilities/sales/design.json"), "utf8"));
  assert.deepEqual(Object.keys(design.entities.Order.features), ["optimistic-concurrency"]);
  assert.deepEqual(Object.keys(design.entities.Order.operations.update), ["sets", "default"]);
  assert.match(fs.readFileSync(path.join(root, "app/tests/features/orders.feature"), "utf8"), /@feature:optimistic-concurrency @term:sets/);
  assert.deepEqual(r.needsPromise.map((n) => n.feature), ["optimistic-concurrency"], "a person says which promise it proves");
  assert.equal(migrateFeatures({ project: root }).changes.length, 0, "migrated once");
});
