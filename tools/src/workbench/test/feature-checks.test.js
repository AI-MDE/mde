// The Features' checks (feature-checks.mjs, method/verification/steps.mjs): a check is written as
// steps in its Feature; the engine matches each step to the Method's vocabulary and runs it over the facts.
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadSteps, matchStep, runCheck } from "../../cli/feature-checks.mjs";
import { validateJson } from "../../cli/check-facts.mjs";

const methodDir = fileURLToPath(new URL("../../../../method", import.meta.url));
const steps = await loadSteps(methodDir);

// Facts for one entity, designed as the database stores it, unless a test changes one.
function facts({ db } = {}) {
  const design = {
    capability: "sales", file: "specs/design/capabilities/sales/design.json",
    json: { entities: { Order: {
      storage: { table: "orders" },
      attributes: { id: { column: "id", type: "uuid", nullable: false, key: "primary" }, total: { column: "total", type: "numeric(10,2)", nullable: false } },
      relationships: { placedBy: { column: "customer_id", references: "Customer", nullable: false } },
    }, Customer: { storage: { table: "customers" }, attributes: {}, relationships: {} } } },
  };
  const table = (columns, keys = {}) => ({ columns: new Map(Object.entries(columns)), primaryKey: keys.primary || [], foreignKeys: keys.foreign || [] });
  return {
    design: { capabilities: [design] },
    db: db === undefined ? { tables: new Map([
      ["orders", table({ id: { type: "uuid", nullable: false }, total: { type: "numeric(10,2)", nullable: false }, customer_id: { type: "uuid", nullable: false } }, { primary: ["id"], foreign: [{ column: "customer_id", references: "customers" }] })],
      ["customers", table({})],
    ]) } : db,
  };
}
const storage = { steps: ["Given the application has a database", "Then every designed `entity` must agree with the database"] };

test("feature checks: a Given step is a condition, a Then step a claim; an unknown line is an error, never a pass", () => {
  assert.ok(matchStep("Given the application has a database", steps)?.step.given);
  assert.equal(matchStep("Then the application has a database", steps), null, "a condition is only a Given");
  const generic = matchStep("And every `attribute` of the requirements must be designed, and nothing else", steps);
  assert.deepEqual(generic.args, ["attribute"], "a placeholder takes what the line says");
  const r = runCheck({ steps: ["Then the moon must be made of cheese"] }, steps, facts());
  assert.equal(r.status, "error");
  assert.match(r.failures[0], /no step in the vocabulary means "Then the moon must be made of cheese"/);
});

test("feature checks: the design agrees with the database, or each difference is named", () => {
  assert.equal(runCheck(storage, steps, facts()).status, "passed");
  const f = facts();
  const orders = f.db.tables.get("orders");
  orders.columns.set("total", { type: "integer", nullable: true });
  orders.columns.set("legacy_code", { type: "text", nullable: true });
  orders.foreignKeys.length = 0;
  const r = runCheck(storage, steps, f);
  assert.equal(r.status, "failed");
  for (const expected of [
    /Order: orders\.total is integer, designed as numeric\(10,2\)/,
    /Order: orders\.total is nullable, designed not nullable/,
    /Order: orders\.customer_id has no foreign key to customers/,
    /Order: orders\.legacy_code is in the database, but not in the design/,
  ]) assert.ok(r.failures.some((x) => expected.test(x)), `expected ${expected}, got:\n${r.failures.join("\n")}`);
  f.db.tables.delete("orders");
  assert.match(runCheck(storage, steps, f).failures.join("\n"), /Order: the database has no table orders/);
});

test("feature checks: without a database the storage check is not applicable, not passed", () => {
  const r = runCheck(storage, steps, facts({ db: null }));
  assert.equal(r.status, "not-applicable");
});

test("feature checks: a check js block sees only the facts, in a sandbox, and fails on a false assert", () => {
  assert.equal(runCheck({ js: "assert(db.tables.has('orders'), 'no orders table');" }, steps, facts()).status, "passed");
  const missingTable = runCheck({ js: "assert(db.tables.has('invoices'), 'no invoices table');" }, steps, facts());
  assert.deepEqual([missingTable.status, missingTable.failures], ["failed", ["no invoices table"]]);
  const escape = runCheck({ js: "require('node:fs').writeFileSync('x', 'y');" }, steps, facts());
  assert.equal(escape.status, "error", "no require: a check reads the facts, nothing else");
  assert.equal(runCheck({ js: "while (true) {}" }, steps, facts()).status, "error", "a check that never ends is stopped");
});

test("feature checks: a failure a step marks short makes the check partial; any other makes it failed", () => {
  const vocabulary = [
    { pattern: "something not done yet", regex: /^something not done yet$/, run: () => [{ short: true, text: "not proven yet" }] },
    { pattern: "something wrong", regex: /^something wrong$/, run: () => ["wrong"] },
  ];
  const short = runCheck({ steps: ["Then something not done yet"] }, vocabulary, {});
  assert.deepEqual([short.status, short.failures], ["partial", ["not proven yet"]]);
  assert.equal(runCheck({ steps: ["Then something not done yet", "And something wrong"] }, vocabulary, {}).status, "failed");
});

test("feature checks: the JSON Schema validator reads the Method's schemas", () => {
  const schema = { type: "object", required: ["type"], additionalProperties: false, properties: { type: { const: "x" }, n: { type: "integer", minimum: 1 }, k: { enum: ["a", "b"] } } };
  assert.deepEqual(validateJson({ type: "x", n: 2, k: "a" }, schema), []);
  assert.deepEqual(validateJson({ n: 0, k: "c", extra: true }, schema).sort(), [": has an unexpected extra", ": has no type", ".k: must be one of a, b", ".n: 0 is out of range"].sort());
});
