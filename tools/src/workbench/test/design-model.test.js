import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeDesign, checkDesign, storageFor, readCatalog, readDesigns, readEntities } from "../../cli/design-model.mjs";
import { checkSchema } from "../../cli/schema-check.mjs";
import { FileService } from "../src/services/FileService.ts";

const CATALOG = {
  type: "design-catalog",
  terms: {
    "naming.snake": { appliesTo: "app", means: "Snake-case names; a table is the entity plus s.", realization: "Naming strategy." },
    "concurrency.lastWrite": { appliesTo: "entity", means: "Row locks; last write wins.", realization: "FOR UPDATE." },
    "concurrency.version": { appliesTo: "entity", means: "A version token compared on write.", realization: "WHERE version = $2.", adds: ["version"] },
    "unique": { appliesTo: "entity", means: "Unique columns.", options: { columns: "column lists" }, realization: "UNIQUE INDEX." },
    "guard": { appliesTo: "operation", means: "A check that must hold.", options: { rule: "the check" }, realization: "Domain predicate." },
    "delegates": { appliesTo: "operation", means: "Runs another operation in the transaction.", options: { to: "Entity.op" }, realization: "Service call." },
    "transaction.aggregate": { appliesTo: "operation", means: "One locking transaction.", realization: "QueryRunner." },
  },
  defaults: { app: ["naming.snake"], entity: ["concurrency.lastWrite"], operation: ["transaction.aggregate"] },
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

test("design: a capability design that applies the catalog's terms to real entities and operations agrees", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: { terms: { "concurrency.version": {}, "unique": { columns: [["customer_name", "placed_at"]] } }, operations: { submit: { guard: { rule: "has a line" } }, create: { delegates: { to: "OrderLine.create" } } } },
    OrderLine: {},
  } });
  const r = analyzeDesign(path.join(root, "specs"));
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.warnings, [], "every term is applied or a default");
});

test("design: unknown terms, wrong targets, unknown options, operations, entities, and delegations are problems", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: {
      terms: { "audit.full": {}, "guard": { rule: "x" }, "unique": { colums: [["a"]] } },
      operations: { cancel: {}, submit: { "concurrency.version": {}, delegates: { to: "Invoice.create" } }, create: { delegates: { to: "OrderLine.approve" } } },
      storage: { columns: { total: "order_total" } },
    },
    Invoice: {},
  } });
  const problems = analyzeDesign(path.join(root, "specs")).problems.map((p) => `${p.where.replace(/^.*· /, "")}: ${p.problem}`);
  for (const expected of [
    /Order: `audit\.full` is not a term of the design catalog/,
    /Order: `guard` applies to operation, not entity/,
    /Order: `unique` has no option `colums`/,
    /Order\.cancel: `Order` has no operation `cancel`/,
    /Order\.submit: `concurrency\.version` applies to entity, not operation/,
    /Order\.submit: delegates to `Invoice\.create`, but `Invoice` is not an entity/,
    /Order\.create: delegates to `OrderLine\.approve`, but `OrderLine` has no operation `approve`/,
    /Order: storage names a column for `total`, which is not an attribute/,
    /Invoice: is not an entity of the requirements/,
  ]) assert.ok(problems.some((p) => expected.test(p)), `expected ${expected}, got:\n${problems.join("\n")}`);
});

test("design: a catalog term without its meaning or realization, a bad default, and designs without a catalog are problems; unused terms are warnings", () => {
  const catalog = { ...CATALOG, terms: { ...CATALOG.terms, "vague": { appliesTo: "entity" }, "unused.term": { appliesTo: "entity", means: "x", realization: "y" } }, defaults: { ...CATALOG.defaults, entity: ["concurrency.lastWrite", "guard"] } };
  const r = analyzeDesign(path.join(project({ type: "capability-design", capability: "sales", entities: {} }, catalog), "specs"));
  const text = r.problems.map((p) => p.problem).join("\n");
  assert.match(text, /`vague` does not say what it means/);
  assert.match(text, /`vague` does not say how the application realizes it/);
  assert.match(text, /the entity default `guard` applies to operation/);
  assert.ok(r.warnings.some((w) => w.includes("`unused.term`")));
  const orphan = analyzeDesign(path.join(project({ type: "capability-design", capability: "sales", entities: {} }, null), "specs"));
  assert.match(orphan.problems[0].problem, /no design catalog/);
});

test("design: an entity's storage is the naming convention, the columns its terms add, and the design's overrides", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: {
    Order: { terms: { "concurrency.version": {} }, storage: { table: "sales_orders", columns: { customerName: "customer" } } },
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
  const root = project({ type: "capability-design", capability: "sales", entities: { Order: { terms: { "concurrency.version": {} } }, OrderLine: {} } });
  const schema = await checkSchema({ project: root, manifest: {}, reportFile: path.join(root, "evidence", "schema", "report.md") });
  assert.equal(schema.status, "passed");
  assert.match(fs.readFileSync(path.join(root, "evidence", "schema", "report.md"), "utf8"), /`orders`/);
  const design = checkDesign({ project: root, manifest: {}, reportFile: path.join(root, "evidence", "design", "report.md") });
  assert.equal(design.status, "passed");
  assert.match(design.detail, /1 capability designs agree with 7 catalog terms/);
});

test("getFile: the catalog and a capability design render readably, each term with its meaning on hover", () => {
  const root = project({ type: "capability-design", capability: "sales", entities: { Order: { terms: { unique: { columns: [["customer_name"]] } }, operations: { submit: { guard: { rule: "has a line" } } } } } });
  const m = new Map(); m.sourceFiles = new Map();
  const service = new FileService({ root, appConfigDir: root, entities: m, useCases: m, rolesFile: path.join(root, "roles.json") });
  const design = service.getFile("specs/design/capabilities/sales/design.json").html;
  assert.match(design, /<h1>sales design<\/h1>/);
  assert.match(design, /title="unique: Unique columns\."><a href="\.\.\/\.\.\/catalog\.json#term-unique"><code>unique<\/code> <span class="design-term-options">columns: \(customer_name\)<\/span>/);
  assert.match(design, /<td><code>submit<\/code><\/td><td><span class="design-term" title="guard: A check that must hold\.">/);
  const catalog = service.getFile("specs/design/catalog.json").html;
  assert.match(catalog, /<dt id="term-guard"><code>guard<\/code><\/dt>/);
  assert.match(catalog, /<strong>Applied by:<\/strong> Order\.submit/);
  assert.match(catalog, /<dt id="term-naming-snake"><code>naming\.snake<\/code> <span class="design-badge">default<\/span>/);
});
