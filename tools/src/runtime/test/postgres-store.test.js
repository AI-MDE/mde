import test from "node:test";
import assert from "node:assert/strict";
import { PostgresStore } from "../src/repository/postgres-repository.js";
import { createFakePool } from "./support/fake-pg.js";

const entities = new Map([
  ["Department", { type: "entity", name: "Department", key: "departmentId", attributes: {
    departmentId: { type: "uuid", generated: true },
    name: { type: "string", required: true },
  }, features: {} }],
  ["Employee", { type: "entity", name: "Employee", key: "employeeId", display: "name", attributes: {
    employeeId: { type: "uuid", generated: true },
    name: { type: "string", required: true },
    department: { type: "reference", entity: "Department" },
    status: { type: "string" },
  }, rules: { "active-only": { kind: "constraint", message: "must be active", when: { status: { condition: "equals", value: "Terminated" } }, forbid: { department: { condition: "present" } } } },
  features: { audit: { enabled: true, history: "full" } } }],
]);

function makeStore(script) {
  const { pool, client, log } = createFakePool(script);
  const store = new PostgresStore(entities, pool, "mdex");
  return { store, pool, client, log };
}

test("get() issues a plain SELECT by key column, no joins", async () => {
  const { store, log } = makeStore({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': (values) => {
      assert.deepEqual(values, ["e1"]);
      return { rows: [{ employee_id: "e1", name: "Ada", department: "d1", status: "Active" }] };
    },
  });
  const record = await store.get("Employee", "e1");
  assert.equal(record.name, "Ada");
  assert.equal(record.department, "d1");
  assert.equal(log.length, 1);
});

test("get() returns undefined without querying when id is null", async () => {
  const { store, log } = makeStore({});
  assert.equal(await store.get("Employee", null), undefined);
  assert.equal(log.length, 0);
});

test("list() builds a parameterized WHERE clause from the filter object, joining labels for every row in one query", async () => {
  const { store, log } = makeStore({
    'WHERE e."department" = $1': (values) => {
      assert.deepEqual(values, ["d1"]);
      return { rows: [
        { employee_id: "e1", name: "Ada", department: "d1", department__label: "Engineering" },
        { employee_id: "e2", name: "Grace", department: "d1", department__label: "Engineering" },
      ] };
    },
  });
  const rows = await store.list("Employee", { department: "d1" });
  assert.equal(rows.length, 2);
  assert.equal(log[0].text.includes("WHERE"), true);
  assert.equal(log.length, 1, "one query returns every row's data and labels together, no per-row follow-up");
  assert.deepEqual(rows[0]._labels, { department: "Engineering" });
  assert.deepEqual(rows[1]._labels, { department: "Engineering" });
});

test("list() with no filter omits the WHERE clause entirely", async () => {
  const { store, log } = makeStore({
    'FROM "mdex"."employee" e LEFT JOIN "mdex"."department"': () => ({ rows: [] }),
  });
  await store.list("Employee");
  assert.doesNotMatch(log[0].text, /WHERE/);
});

test("resolveLabels() issues a single query with a LEFT JOIN per reference attribute", async () => {
  const { store, log } = makeStore({
    'LEFT JOIN "mdex"."department"': (values) => {
      assert.deepEqual(values, ["e1"]);
      return { rows: [{ department__label: "Engineering" }] };
    },
  });
  const labels = await store.resolveLabels("Employee", { employeeId: "e1", department: "d1" });
  assert.deepEqual(labels, { department: "Engineering" });
  assert.equal(log.length, 1, "one query resolves every reference field on the record");
  assert.match(log[0].text, /LEFT JOIN "mdex"."department"/);
});

test("resolveLabels() returns Unknown for a reference whose target row is missing", async () => {
  const { store } = makeStore({
    'LEFT JOIN "mdex"."department"': () => ({ rows: [{ department__label: null }] }),
  });
  const labels = await store.resolveLabels("Employee", { employeeId: "e1", department: "missing" });
  assert.deepEqual(labels, { department: "Unknown" });
});

test("resolveLabels() returns an empty object when the record has no set reference fields", async () => {
  const { store, log } = makeStore({});
  const labels = await store.resolveLabels("Employee", { employeeId: "e1", department: null });
  assert.deepEqual(labels, {});
  assert.equal(log.length, 0, "no query is issued when there's nothing to resolve");
});

test("businessLabel() recurses through a reference display field (e.g. EmployeeAssignment -> Employee -> name)", async () => {
  const assignmentEntities = new Map(entities);
  assignmentEntities.set("EmployeeAssignment", { type: "entity", name: "EmployeeAssignment", key: "assignmentId", display: "employee", attributes: {
    assignmentId: { type: "uuid", generated: true },
    employee: { type: "reference", entity: "Employee" },
  } });
  const { pool } = createFakePool({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada" }] }),
  });
  const store = new PostgresStore(assignmentEntities, pool, "mdex");
  const label = await store.businessLabel("EmployeeAssignment", { assignmentId: "a1", employee: "e1" });
  assert.equal(label, "Ada");
});

test("businessLabel() depth guard prevents infinite recursion on a display-field cycle", async () => {
  const cyclicEntities = new Map([
    ["A", { type: "entity", name: "A", key: "aId", display: "b", attributes: { aId: { type: "uuid" }, b: { type: "reference", entity: "B" } } }],
    ["B", { type: "entity", name: "B", key: "bId", display: "a", attributes: { bId: { type: "uuid" }, a: { type: "reference", entity: "A" } } }],
  ]);
  const { pool } = createFakePool({
    'SELECT * FROM "mdex"."a" WHERE "a_id" = $1': () => ({ rows: [{ a_id: "a1", b: "b1" }] }),
    'SELECT * FROM "mdex"."b" WHERE "b_id" = $1': () => ({ rows: [{ b_id: "b1", a: "a1" }] }),
  });
  const store = new PostgresStore(cyclicEntities, pool, "mdex");
  const label = await store.businessLabel("A", { aId: "a1", b: "b1" });
  assert.equal(label, "Unknown", "the depth cap stops the recursion instead of looping forever");
});

test("create() runs INSERT...RETURNING inside a transaction and records history when the audit feature's history option is set", async () => {
  const { store, log } = makeStore({
    'INSERT INTO "mdex"."employee"': (values) => ({ rows: [{ employee_id: values[0], name: values[1], status: "Active" }] }),
    'INSERT INTO "mdex"."entity_history"': () => ({ rows: [] }),
  });
  const saved = await store.create("Employee", { employeeId: "e1", name: "Ada", status: "Active" }, "Ada-Admin");
  assert.equal(saved.name, "Ada");
  assert.equal(log[0].text, "BEGIN");
  assert.match(log[1].text, /INSERT INTO "mdex"."employee"/);
  assert.match(log[2].text, /INSERT INTO "mdex"."entity_history"/);
  assert.equal(log[3].text, "COMMIT");
});

test("create() throws when a required attribute is missing, and rolls back without an INSERT", async () => {
  const { store, log } = makeStore({});
  await assert.rejects(() => store.create("Employee", {}, "System"), /name is required/);
  assert.deepEqual(log.map(entry => entry.text), ["BEGIN", "ROLLBACK"]);
});

test("create() rolls back the transaction and translates a foreign-key violation into a friendly error", async () => {
  const { store, log } = makeStore({
    'INSERT INTO "mdex"."employee"': () => { const error = new Error("insert or update on table violates foreign key constraint"); error.code = "23503"; error.constraint = "fk_employee_department"; return error; },
  });
  await assert.rejects(
    () => store.create("Employee", { employeeId: "e1", name: "Ada", department: "does-not-exist" }, "System"),
    /Reference not found.*fk_employee_department/
  );
  assert.equal(log.at(-1).text, "ROLLBACK");
});

test("update() fetches the current row, checks constraints against the merged record, then issues UPDATE...RETURNING", async () => {
  const { store, log } = makeStore({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada", status: "Active" }] }),
    'UPDATE "mdex"."employee"': (values) => ({ rows: [{ employee_id: "e1", name: values[0], status: "Active" }] }),
    'INSERT INTO "mdex"."entity_history"': () => ({ rows: [] }),
  });
  const saved = await store.update("Employee", "e1", { name: "Ada Lovelace" }, "System");
  assert.equal(saved.name, "Ada Lovelace");
});

test("update() enforces a constraint rule against the merged (current + patch) record", async () => {
  const { store } = makeStore({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada", status: "Terminated" }] }),
  });
  // department + status=Terminated violates the active-only constraint declared on Employee above.
  await assert.rejects(() => store.update("Employee", "e1", { department: "d1" }, "System"), /must be active/);
});

test("update() returns undefined without issuing an UPDATE when the record doesn't exist", async () => {
  const { store, log } = makeStore({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [] }),
  });
  const result = await store.update("Employee", "missing", { name: "X" }, "System");
  assert.equal(result, undefined);
  assert.equal(log.at(-1).text, "ROLLBACK");
});

test("delete() records history before deleting, then returns true only if a row was actually removed", async () => {
  const { store, log } = makeStore({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada" }] }),
    'DELETE FROM "mdex"."employee"': () => ({ rows: [], rowCount: 1 }),
    'INSERT INTO "mdex"."entity_history"': () => ({ rows: [] }),
  });
  const deleted = await store.delete("Employee", "e1", "System");
  assert.equal(deleted, true);
  assert.match(log.find(entry => entry.text.startsWith("INSERT INTO \"mdex\".\"entity_history\"")).text, /entity_history/);
});

test("delete() returns false when no row matched", async () => {
  const { store } = makeStore({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [] }),
    'DELETE FROM "mdex"."employee"': () => ({ rows: [], rowCount: 0 }),
  });
  const deleted = await store.delete("Employee", "missing", "System");
  assert.equal(deleted, false);
});

test("history() queries entity_history ordered by recorded_at", async () => {
  const { store, log } = makeStore({
    "entity_history": (values) => {
      assert.deepEqual(values, ["Employee", "e1"]);
      return { rows: [{ action: "create", recorded_at: new Date("2024-01-01T00:00:00Z"), actor: "System", record: { name: "Ada" } }] };
    },
  });
  const events = await store.history("Employee", "e1");
  assert.equal(events.length, 1);
  assert.equal(events[0].action, "create");
  assert.match(log[0].text, /ORDER BY recorded_at, history_id/);
});

test("#recordFromRow coerces number and datetime columns, and skips null values", async () => {
  const assignmentEntities = new Map([
    ["Thing", { type: "entity", name: "Thing", key: "thingId", attributes: {
      thingId: { type: "uuid" },
      hours: { type: "number" },
      startedAt: { type: "datetime" },
      note: { type: "string" },
    } }],
  ]);
  const { pool } = createFakePool({
    'SELECT * FROM "mdex"."thing" WHERE "thing_id" = $1': () => ({ rows: [{ thing_id: "t1", hours: "40", started_at: new Date("2024-06-01T12:00:00Z"), note: null }] }),
  });
  const store = new PostgresStore(assignmentEntities, pool, "mdex");
  const record = await store.get("Thing", "t1");
  assert.equal(record.hours, 40);
  assert.equal(typeof record.hours, "number");
  assert.equal(record.startedAt, "2024-06-01T12:00:00.000Z");
  assert.equal("note" in record, false, "a null column is omitted from the record entirely");
});

test("method() resolves needs via list() and invokes the App Class module found on entities.appClasses", async () => {
  const withAppClass = new Map(entities);
  withAppClass.set("Employee", { ...entities.get("Employee"),
    operations: { calculateBonus: { action: "method", method: "calculateBonus", needs: ["assignments"] } },
    relationships: { assignments: { entity: "EmployeeAssignment", foreignKey: "employee" } },
  });
  withAppClass.set("EmployeeAssignment", { type: "entity", name: "EmployeeAssignment", key: "assignmentId", attributes: {
    assignmentId: { type: "uuid", generated: true }, employee: { type: "reference", entity: "Employee" }, allocation: { type: "number" },
  } });
  withAppClass.appClasses = new Map([["Employee", {
    calculateBonus: (record, args) => ({ passed: true, total: args.assignments.reduce((sum, a) => sum + a.allocation, 0) }),
  }]]);
  const { pool, log } = createFakePool({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada" }] }),
    'FROM "mdex"."employee_assignment" e': () => ({ rows: [{ assignment_id: "a1", employee: "e1", allocation: "30" }] }),
  });
  const store = new PostgresStore(withAppClass, pool, "mdex");
  const result = await store.method("Employee", "calculateBonus", "e1", {}, "System");
  assert.deepEqual(result, { passed: true, total: 30 });
  assert.match(log[1].text, /WHERE e\."employee" = \$1/, "needs resolution lists the related entity filtered by its foreign key");
});

test("method() throws a configuration error when the named entity has no App Class module", async () => {
  const withoutModule = new Map(entities);
  withoutModule.set("Employee", { ...entities.get("Employee"), operations: { calculateBonus: { action: "method", method: "calculateBonus" } } });
  const { pool } = createFakePool({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada" }] }),
  });
  const store = new PostgresStore(withoutModule, pool, "mdex");
  await assert.rejects(() => store.method("Employee", "calculateBonus", "e1", {}, "System"), /Unknown App Class method/);
});

test("custom() runs a method-kind precondition rule inside the shared transaction and surfaces the method's own message", async () => {
  const withAppClass = new Map(entities);
  withAppClass.set("Employee", { ...entities.get("Employee"),
    operations: { assignToProject: { action: "custom", create: { entity: "EmployeeAssignment", data: { employee: "$self", allocation: "$allocation" } }, rules: ["weeklyHoursCap"] } },
    rules: { weeklyHoursCap: { kind: "method", method: "weeklyHoursCap", needs: ["assignments"], message: "Weekly allocation cannot exceed 40 hours." } },
    relationships: { assignments: { entity: "EmployeeAssignment", foreignKey: "employee" } },
  });
  withAppClass.set("EmployeeAssignment", { type: "entity", name: "EmployeeAssignment", key: "assignmentId", attributes: {
    assignmentId: { type: "uuid", generated: true }, employee: { type: "reference", entity: "Employee" }, allocation: { type: "number" },
  } });
  withAppClass.appClasses = new Map([["Employee", {
    weeklyHoursCap: (record, args) => {
      const total = args.assignments.reduce((sum, a) => sum + a.allocation, 0) + Number(args.allocation ?? 0);
      return total <= 40 ? { passed: true } : { passed: false, message: `Total would be ${total} hours.` };
    },
  }]]);
  const { pool, log } = createFakePool({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada" }] }),
    'FROM "mdex"."employee_assignment" e': () => ({ rows: [{ assignment_id: "a1", employee: "e1", allocation: "30" }] }),
  });
  const store = new PostgresStore(withAppClass, pool, "mdex");
  await assert.rejects(
    () => store.custom("Employee", "assignToProject", "e1", { allocation: 15 }, "System"),
    /Total would be 45 hours/
  );
  assert.equal(log.at(-1).text, "ROLLBACK", "the failed method-kind rule rolls back the transaction before any INSERT");
});

test("custom() composes get + update within one shared transaction", async () => {
  const assignmentEntities = new Map(entities);
  assignmentEntities.set("Employee", { ...entities.get("Employee"), operations: { assignSkill: { action: "custom", set: { status: "Active" } } } });
  const { pool, log } = createFakePool({
    'SELECT * FROM "mdex"."employee" WHERE "employee_id" = $1': () => ({ rows: [{ employee_id: "e1", name: "Ada", status: "Active" }] }),
    'UPDATE "mdex"."employee"': () => ({ rows: [{ employee_id: "e1", name: "Ada", status: "Active" }] }),
    'INSERT INTO "mdex"."entity_history"': () => ({ rows: [] }),
  });
  const store = new PostgresStore(assignmentEntities, pool, "mdex");
  await store.custom("Employee", "assignSkill", "e1", {}, "System");
  assert.equal(log[0].text, "BEGIN");
  assert.equal(log.at(-1).text, "COMMIT");
  assert.equal(log.filter(entry => entry.text === "BEGIN").length, 1, "only one transaction is opened, not one per nested update()");
});
