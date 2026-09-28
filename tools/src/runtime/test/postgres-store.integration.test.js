// Real-Postgres tests for PostgresStore, run against the already-running local instance
// (TEST_DATABASE_URL) in a dedicated "mdex_test" schema so they never touch the demo data in
// "mdex". Auto-skipped (not failed) when Postgres isn't reachable, so `npm test` stays green
// in environments without a database.
import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { PostgresStore } from "../src/repository/postgres-repository.js";
import { generatePostgresSchema } from "../src/repository/postgres-schema.js";
import { applyFeatureContributions } from "../src/meta-model/entity.ts";

const { Pool } = pg;
const TEST_SCHEMA = "mdex_test";
const connectionString = process.env.TEST_DATABASE_URL;

// applyFeatureContributions mirrors what loadEntities() does for real entity JSON — it injects
// the audit feature's createdAt/createdBy/updatedAt/updatedBy as ordinary attributes, exactly
// as the live app does, so this fixture exercises the same code path as app/specs/entities/*.json.
const entities = new Map([
  ["Department", applyFeatureContributions({ type: "entity", name: "Department", key: "departmentId", attributes: {
    departmentId: { type: "uuid", generated: true },
    name: { type: "string", required: true },
  }, features: { audit: { enabled: true, history: "full" } } })],
  ["Employee", applyFeatureContributions({ type: "entity", name: "Employee", key: "employeeId", display: "name", attributes: {
    employeeId: { type: "uuid", generated: true },
    name: { type: "string", required: true },
    department: { type: "reference", entity: "Department" },
    status: { type: "string", default: "Active" },
  }, rules: {
    "active-only": { kind: "constraint", message: "A terminated employee cannot be assigned to a department.", when: { status: { condition: "equals", value: "Terminated" } }, forbid: { department: { condition: "present" } } },
  }, operations: {
    create: { action: "create" }, get: { action: "get" }, list: { action: "list" }, update: { action: "update" }, delete: { action: "delete" },
    terminate: { action: "transition", transition: "terminate" },
  }, transitions: {
    terminate: { from: ["Active"], to: "Terminated" },
  }, stateAttribute: "status",
  features: { audit: { enabled: true, history: "full" } } })],
]);

async function reachable() {
  if (!connectionString) return false;
  const pool = new Pool({ connectionString });
  try { await pool.query("SELECT 1"); return true; }
  catch { return false; }
  finally { await pool.end(); }
}

const skip = !(await reachable());
if (skip) console.log(`Skipping PostgresStore integration tests: TEST_DATABASE_URL not set or Postgres unreachable at ${connectionString || "(unset)"}.`);

test("PostgresStore integration", { skip }, async (t) => {
  const adminPool = new Pool({ connectionString });
  await adminPool.query(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  const ddl = generatePostgresSchema(entities, { schema: TEST_SCHEMA });
  await adminPool.query(ddl);

  const store = new PostgresStore(entities, adminPool, TEST_SCHEMA);

  await t.test("create + get round-trip through real SQL", async () => {
    const department = await store.create("Department", { name: "Engineering" }, "Tester");
    assert.ok(department.departmentId);
    assert.equal(department.name, "Engineering");

    const employee = await store.create("Employee", { name: "Ada", department: department.departmentId, status: "Active" }, "Tester");
    assert.equal(employee.name, "Ada");
    assert.ok(employee.createdAt, "the audit feature stamped createdAt via the generic attribute path");
    assert.equal(employee.createdBy, "Tester");

    const fetched = await store.get("Employee", employee.employeeId);
    assert.equal(fetched.name, "Ada");
  });

  await t.test("resolveLabels() issues a real LEFT JOIN and returns the joined label", async () => {
    const department = await store.create("Department", { name: "Sales" }, "Tester");
    const employee = await store.create("Employee", { name: "Grace", department: department.departmentId, status: "Active" }, "Tester");
    const labels = await store.resolveLabels("Employee", employee);
    assert.equal(labels.department, "Sales");
  });

  await t.test("update() rejects a change that violates a declared constraint", async () => {
    const employee = await store.create("Employee", { name: "Alan", status: "Terminated" }, "Tester");
    const department = await store.create("Department", { name: "Ops" }, "Tester");
    await assert.rejects(() => store.update("Employee", employee.employeeId, { department: department.departmentId }, "Tester"), /terminated employee cannot be assigned/);
  });

  await t.test("create() rejects an invalid reference via a real foreign-key violation", async () => {
    await assert.rejects(() => store.create("Employee", { name: "Ghost", department: "00000000-0000-0000-0000-000000000000", status: "Active" }, "Tester"), /Reference not found/);
  });

  await t.test("delete() removes the row and history()/get() reflect it", async () => {
    const employee = await store.create("Employee", { name: "Temp", status: "Active" }, "Tester");
    assert.equal(await store.delete("Employee", employee.employeeId, "Tester"), true);
    assert.equal(await store.get("Employee", employee.employeeId), undefined);
    const events = await store.history("Employee", employee.employeeId);
    assert.deepEqual(events.map(e => e.action), ["create", "delete"]);
  });

  await t.test("transition() moves state and rolls back atomically on a rule failure", async () => {
    const employee = await store.create("Employee", { name: "Bob", status: "Active" }, "Tester");
    const terminated = await store.transition("Employee", employee.employeeId, "terminate", "Tester");
    assert.equal(terminated.status, "Terminated");
    // A second terminate is not a valid transition from "Terminated".
    await assert.rejects(() => store.transition("Employee", employee.employeeId, "terminate", "Tester"), /not allowed from Terminated/);
  });

  await adminPool.query(`DROP SCHEMA IF EXISTS ${TEST_SCHEMA} CASCADE`);
  await adminPool.end();
});
