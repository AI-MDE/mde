import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeDesign, checkDesign, storageFor, readCatalog, readDesigns, readEntities } from "../../cli/design-model.mjs";
import { checkSchema } from "../../cli/schema-check.mjs";
import { FileService } from "../src/services/FileService.ts";

// The catalog in the unified form (method/metamodel/design/design-catalog.md): the Method's optional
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

test("design: a capability design that applies Features and the design vocabulary to real entities and operations agrees", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: { features: { "optimistic-concurrency": {}, "unique": { columns: [["customer_name", "placed_at"]] } }, operations: { submit: { sets: { fields: "submittedAt" } }, create: { delegates: { to: "OrderLine.create" }, "aggregate-transaction": {} } } },
    OrderLine: {},
  } });
  const r = analyzeDesign(path.join(root, "specs"));
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.warnings, [], "every Feature is applied or a default");
});

test("design: unknown Features, wrong targets, unknown options, operations, entities, and delegations are problems", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: {
      features: { "audit.full": {}, "sets": { fields: "x" }, "unique": { colums: [["a"]] } },
      operations: { cancel: {}, submit: { "optimistic-concurrency": {}, guard: { rule: "x" }, delegates: { to: "Invoice.create" } }, create: { delegates: { to: "OrderLine.approve" } } },
      storage: { columns: { total: "order_total" } },
    },
    Invoice: {},
  } });
  const problems = analyzeDesign(path.join(root, "specs")).problems.map((p) => `${p.where.replace(/^.*· /, "")}: ${p.problem}`);
  for (const expected of [
    /Order: `audit\.full` is neither a Feature of the design catalog nor a word of the design vocabulary/,
    /Order: `sets` applies to operation, not entity/,
    /Order\.submit: `guard` is retired: a business rule is stated in the requirements, with its entity/,
    /Order: `unique` has no option `colums`/,
    /Order\.cancel: `Order` has no operation `cancel`/,
    /Order\.submit: `optimistic-concurrency` applies to entity, not operation/,
    /Order\.submit: delegates to `Invoice\.create`, but `Invoice` is not an entity/,
    /Order\.create: delegates to `OrderLine\.approve`, but `OrderLine` has no operation `approve`/,
    /Order: storage names a column for `total`, which is not an attribute/,
    /Invoice: is not an entity of the requirements/,
  ]) assert.ok(problems.some((p) => expected.test(p)), `expected ${expected}, got:\n${problems.join("\n")}`);
});

test("design: the retired forms (a catalog's `terms`, an entity's `terms`, former names) are problems, with the way out", () => {
  const catalog = { type: "design-catalog", terms: { "concurrency.version": { appliesTo: "entity", means: "m", realization: "r" } } };
  const root = project({ type: "capability-design", capability: "sales", entities: { Order: { terms: { "concurrency.version": {} }, operations: { submit: { "input.default": { field: "x" } } } } } }, catalog);
  const text = analyzeDesign(path.join(root, "specs")).problems.map((p) => p.problem).join("\n");
  assert.match(text, /the catalog still uses the retired `terms` form: write `features`; run `mde migrate-features`/);
  assert.match(text, /`concurrency\.version` is a former name of `optimistic-concurrency`/);
  assert.match(text, /Order: the retired `terms`: write `features`/);
  assert.match(text, /Order\.submit: `input\.default` is a former name of `default`/);
});

test("design: an application Feature without its meaning or realization, a bad default, and designs without a catalog are problems; unused Features are warnings", () => {
  const catalog = { ...CATALOG, features: { ...CATALOG.features, "vague": { appliesTo: "entity" }, "unused-feature": { appliesTo: "entity", means: "x", realization: "y" } }, defaults: { ...CATALOG.defaults, entity: ["last-write-wins", "sets"], operation: ["aggregate-transaction"] } };
  const r = analyzeDesign(path.join(project({ type: "capability-design", capability: "sales", entities: {} }, catalog), "specs"));
  const text = r.problems.map((p) => p.problem).join("\n");
  assert.match(text, /`vague` does not say what it means/);
  assert.match(text, /`vague` does not say how the application realizes it/);
  assert.match(text, /the entity default `sets` applies to operation/);
  assert.match(text, /operation defaults \(`aggregate-transaction`\) are not kept: what every operation does the same way/, "an operation's own design is its Entity Design, not a default");
  assert.ok(r.warnings.some((w) => w.includes("`unused-feature`")));
  const orphan = analyzeDesign(path.join(project({ type: "capability-design", capability: "sales", entities: {} }, null), "specs"));
  assert.match(orphan.problems[0].problem, /no design catalog/);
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

test("schema check: storage comes from the capability design; checkDesign writes its report", async () => {
  const root = project({ type: "capability-design", capability: "sales", entities: { Order: { features: { "optimistic-concurrency": {} } }, OrderLine: {} } });
  const schema = await checkSchema({ project: root, manifest: {}, reportFile: path.join(root, "evidence", "schema", "report.md") });
  assert.equal(schema.status, "passed");
  assert.match(fs.readFileSync(path.join(root, "evidence", "schema", "report.md"), "utf8"), /`orders`/);
  const design = checkDesign({ project: root, manifest: {}, reportFile: path.join(root, "evidence", "design", "report.md") });
  assert.equal(design.status, "passed");
  assert.match(design.detail, /1 capability designs agree with 4 catalog Features/);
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

test("design: a Feature applied to every operation that changes something is a warning: that is the architecture's, stated once", () => {
  const blanket = { "aggregate-transaction": {} };
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: { operations: { create: blanket, submit: blanket, read: {} } },
    OrderLine: { operations: { create: blanket } },
  } });
  const warnings = analyzeDesign(path.join(root, "specs")).warnings;
  assert.ok(warnings.some((w) => /`aggregate-transaction` is applied to every operation that changes something \(3\)/.test(w)), warnings.join("\n"));
  const some = project({ type: "capability-design", capability: "sales", entities: {
    Order: { operations: { create: blanket, submit: {} } }, OrderLine: { operations: { create: {} } },
  } });
  assert.ok(!analyzeDesign(path.join(some, "specs")).warnings.some((w) => /every operation/.test(w)), "one operation's own choice is not a blanket");
});
