import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { storageFor, readCatalog, readDesigns, readEntities } from "../../cli/design-model.mjs";
import { runFeatureChecks } from "../../cli/feature-checks.mjs";
import { FileService } from "../src/services/FileService.ts";

// The design's rules are the Features' checks (method/features/application-design/design-in-catalog-terms.md,
// complete-design-json.md), run from their steps; these run them on a fixture and read one check's failures.
const methodDir = fileURLToPath(new URL("../../../../method", import.meta.url));
async function failures(root, id) {
  const { results } = await runFeatureChecks({ project: root, manifest: {}, methodDir });
  const r = results.find((x) => x.id === id);
  assert.ok(r, `no check ${id}`);
  return r.failures;
}
const DESIGN = "design-in-catalog-terms/designs-use-catalog";
const COMPLETE = "complete-design-json/design-complete";

// The catalog in the unified form (method/metamodel/design/model/design-catalog.md): the Method's optional
// Features this application uses, with its realization of each; the design vocabulary (sets,
// delegates, unique…) is the Method's and needs no entry.
const CATALOG = {
  type: "design-catalog",
  features: {
    "storage-naming": { realization: "Naming strategy." },
    "last-write-wins": { realization: "FOR UPDATE." },
    "optimistic-concurrency": { realization: "WHERE version = $2.", adds: ["version"] },
    "aggregate-transaction": { realization: "QueryRunner." },
  },
  defaults: { application: ["storage-naming"], entity: ["last-write-wins"] },
};

function project(design, catalog = CATALOG) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-design-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text, null, 2)); };
  const entity = (rel, title, attrs, ops) => w(rel, ["---", "type: entity", `title: ${title}`, "---", "", "## Attributes", "", "| Attribute | Type | Required | Description |", "|---|---|---|---|", ...attrs.map((a) => `| ${a} | string | Yes | ${a} |`), "", "## Operations", "", ...ops.map((o) => `- **${o}** — x.`), ""].join("\n"));
  entity("specs/requirements/capabilities/sales/order/order.md", "Order", ["id", "customerName", "placedAt"], ["Create", "Read", "Submit"]);
  entity("specs/requirements/capabilities/sales/order/order-line.md", "OrderLine", ["id", "orderId", "sku"], ["Create", "Read"]);
  if (catalog) w("specs/design/catalog.json", catalog);
  if (design) w("specs/design/capabilities/sales/design.json", design);
  return root;
}

test("design: a capability design that applies Features and the design vocabulary to real entities and operations agrees", async () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: { features: { "optimistic-concurrency": {}, "unique": { columns: [["customer_name", "placed_at"]] } }, operations: { submit: { sets: { fields: "submittedAt" } }, create: { delegates: { to: "OrderLine.create" }, "aggregate-transaction": {} } } },
    OrderLine: {},
  } });
  assert.deepEqual(await failures(root, DESIGN), []);
});

test("design: unknown Features, wrong targets, unknown options, operations, entities, and delegations are problems", async () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: {
      features: { "audit.full": {}, "sets": { fields: "x" }, "unique": { colums: [["a"]] } },
      operations: { cancel: {}, submit: { "optimistic-concurrency": {}, guard: { rule: "x" }, delegates: { to: "Invoice.create" } }, create: { delegates: { to: "OrderLine.approve" } } },
      storage: { columns: { total: "order_total" } },
    },
    Invoice: {},
  } });
  const problems = [...await failures(root, DESIGN), ...await failures(root, COMPLETE)].map((p) => p.replace(/^.*· /, ""));
  for (const expected of [
    /Order: `audit\.full` is neither a Feature of the design catalog nor a word of the design vocabulary/,
    /Order: `sets` applies to operation, not entity/,
    /Order\.submit: `guard` is retired: a business rule is stated in the requirements, with its entity/,
    /Order: `unique` has no option `colums`/,
    /Order\.cancel is designed, but Order declares no such operation/,
    /Order\.submit: `optimistic-concurrency` applies to entity, not operation/,
    /Order\.submit: delegates to `Invoice\.create`, but `Invoice` is not an entity/,
    /Order\.create: delegates to `OrderLine\.approve`, but `OrderLine` has no operation `approve`/,
    /Order: storage names a column for `total`, which is not an attribute/,
    /Invoice is designed in sales, but the requirements declare no such entity/,
  ]) assert.ok(problems.some((p) => expected.test(p)), `expected ${expected}, got:\n${problems.join("\n")}`);
});

test("design: the retired forms (a catalog's `terms`, an entity's `terms`, former names) are problems, with the way out", async () => {
  const catalog = { type: "design-catalog", terms: { "concurrency.version": { appliesTo: "entity", means: "m", realization: "r" } } };
  const root = project({ type: "capability-design", capability: "sales", entities: { Order: { terms: { "concurrency.version": {} }, operations: { submit: { "input.default": { field: "x" } } } } } }, catalog);
  const text = (await failures(root, DESIGN)).join("\n");
  assert.match(text, /the catalog still uses the retired `terms` form: write `features`; run `mde migrate-features`/);
  assert.match(text, /`concurrency\.version` is a former name of `optimistic-concurrency`/);
  assert.match(text, /Order: the retired `terms`: write `features`/);
  assert.match(text, /Order\.submit: `input\.default` is a former name of `default`/);
});

test("design: an application Feature without its meaning or realization, a bad default, and designs without a catalog are problems", async () => {
  const catalog = { ...CATALOG, features: { ...CATALOG.features, "vague": { appliesTo: "entity" }, "unused-feature": { appliesTo: "entity", means: "x", realization: "y" } }, defaults: { ...CATALOG.defaults, entity: ["last-write-wins", "sets"], operation: ["aggregate-transaction"] } };
  const text = (await failures(project({ type: "capability-design", capability: "sales", entities: {} }, catalog), DESIGN)).join("\n");
  assert.match(text, /`vague` does not say what it means/);
  assert.match(text, /`vague` does not say how the application realizes it/);
  assert.match(text, /the entity default `sets` applies to operation/);
  assert.match(text, /operation defaults \(`aggregate-transaction`\) are not kept: what every operation does the same way/, "an operation's own design is its Capability Design, not a default");
  const orphan = await failures(project({ type: "capability-design", capability: "sales", entities: {} }, null), DESIGN);
  assert.match(orphan[0], /no design catalog/);
});

test("design: an entity's storage is the naming convention, the columns its Features add, and the design's overrides", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: { features: { "optimistic-concurrency": {} }, storage: { table: "sales_orders", columns: { customerName: "customer" } } },
    OrderLine: {},
  } });
  const specs = path.join(root, "specs");
  const ctx = { catalog: readCatalog(specs), designs: readDesigns(specs) };
  const entities = readEntities(specs);
  const order = storageFor("Order", entities.get("Order").attributes, ctx);
  assert.equal(order.table, "sales_orders");
  assert.deepEqual(order.columns.map((c) => c.column), ["id", "customer", "placed_at", "version"]);
  assert.equal(storageFor("OrderLine", entities.get("OrderLine").attributes, ctx).table, "order_lines");
});

test("design: the Design check passes on a design that applies only real Features; the database check is not applicable without a database", async () => {
  const root = project({ type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {} } }, OrderLine: {} } });
  const saved = { DATABASE_URL: process.env.DATABASE_URL, DB_HOST: process.env.DB_HOST };
  delete process.env.DATABASE_URL; delete process.env.DB_HOST;
  try {
    const { results } = await runFeatureChecks({ project: root, manifest: {}, methodDir });
    assert.equal(results.find((r) => r.id === DESIGN).status, "passed");
    assert.equal(results.find((r) => r.id === "complete-design-json/design-storage").status, "not-applicable");
  } finally { for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v; }
});

test("getFile: the catalog and a capability design render readably, each Feature and word with its meaning on hover", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {}, unique: { columns: [["customer_name"]] } }, operations: { submit: { sets: { fields: "submittedAt" } } } } } });
  const m = new Map(); m.sourceFiles = new Map();
  const service = new FileService({ root, appConfigDir: root, entities: m, useCases: m, rolesFile: path.join(root, "roles.json") });
  const design = service.getFile("specs/design/capabilities/sales/design.json").html;
  assert.match(design, /<h1>sales design<\/h1>/);
  assert.match(design, /title="unique: No two records may share these values\."><code>unique<\/code> <span class="design-term-options">columns: \(customer_name\)<\/span>/, "a design word is shown, not linked to the catalog");
  assert.match(design, /<td><code>submit<\/code><\/td><td><span class="design-term" title="sets: The operation fills these values itself/);
  const catalog = service.getFile("specs/design/catalog.json").html;
  assert.match(catalog, /<dt id="feature-optimistic-concurrency"><code>optimistic-concurrency<\/code>/);
  assert.match(catalog, /<strong>Applied by:<\/strong> Order/);
  assert.match(catalog, /<dt id="feature-storage-naming"><code>storage-naming<\/code> <span class="design-badge">default<\/span>/);
  assert.doesNotMatch(catalog, /id="feature-unique"/, "the design vocabulary is the Method's, not the catalog's");
});
