// The design's rules as the runtime evaluates them (precondition, constraint, unique, code with an
// Entity Class), their refusals, and the Features the runtime realizes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadApplication, ModelError } from "../meta.ts";
import { JsonStore } from "../src/store/json-store.ts";
import { createEngine } from "../src/engine/engine.ts";

const req = "specs/requirements/capabilities/staffing";
const id = { title: "Id", businessType: "uuid", column: "id", type: "uuid", nullable: false, key: "primary" };
const refusal = (status, code) => ({ status, code });
function design({ personFeatures = {}, assignmentRules = {} } = {}) {
  return {
    type: "capability-design", capability: "staffing", realizes: `${req}/overview.md`,
    entities: {
      Person: {
        realizes: `${req}/person/person.md`, title: "Person", description: "Someone who works here.",
        storage: { table: "people" },
        attributes: {
          id,
          code: { title: "Code", businessType: "string", column: "person_code", type: "text", nullable: false },
          name: { title: "Name", businessType: "string", column: "name", type: "text", nullable: false },
          startDate: { title: "Start date", businessType: "date", column: "start_date", type: "date", nullable: false },
          endDate: { title: "End date", businessType: "date", column: "end_date", type: "date", nullable: true },
        },
        relationships: {}, label: ["name"], states: null, features: personFeatures,
        operations: {
          create: { inputs: ["code", "name", "startDate", "endDate"], outputs: "record", enforces: [
            { rule: "code-unique", where: "database", refusal: refusal(409, "duplicate") },
            { rule: "employment-interval", where: "both", refusal: refusal(422, "business-rule") },
          ] },
          read: { inputs: [], outputs: "record" },
          update: { inputs: ["name", "endDate"], outputs: "record", enforces: [
            { rule: "employment-interval", where: "both", refusal: refusal(422, "business-rule") },
            { rule: "within-capacity", where: "service", refusal: refusal(422, "business-rule") },
          ] },
          delete: { inputs: [], outputs: "none" },
        },
      },
      Assignment: {
        realizes: `${req}/person/assignment.md`, title: "Assignment", description: "A share of someone's time.",
        storage: { table: "assignments" },
        attributes: { id, share: { title: "Share", businessType: "decimal", column: "share", type: "numeric(5,2)", nullable: false } },
        relationships: { assigns: { title: "Person", column: "person_id", references: "Person", nullable: false, onDelete: "restrict" } },
        label: ["share"], states: null,
        operations: { create: { inputs: ["assigns", "share"], outputs: "record", enforces: [{ rule: "within-capacity", where: "service", refusal: refusal(422, "business-rule") }] } },
      },
    },
    rules: {
      "code-unique": { realizes: `${req}/person/person.md`, title: "Code unique", text: "No two people share a code.", entity: "Person", kind: "unique", attributes: ["code"], message: "Another person has this code." },
      "employment-interval": { realizes: `${req}/person/person.md`, title: "Employment interval", text: "The end date, when given, is not before the start.", entity: "Person", kind: "constraint", forbid: { endDate: { condition: "less", field: "startDate" } }, message: "The end date must not precede the start date." },
      "within-capacity": { realizes: "specs/requirements/rules/capacity.md", title: "Within capacity", text: "No one is assigned over 100%.", entity: "Assignment", kind: "code", method: "withinCapacity", message: "Over capacity." },
      ...assignmentRules,
    },
    useCases: {}, pages: {},
  };
}
const APP_CLASS = `
export async function withinCapacity(record, input, context) {
  if (context.entity === "Person") return true;   // a person's update: nothing to total here
  const others = (await context.records("Assignment")).filter((a) => a.assigns === record.assigns && a.id !== record.id);
  const total = others.reduce((sum, a) => sum + Number(a.share), Number(record.share));
  return total <= 100 ? true : { passed: false, message: "This would commit the person to " + total + "%." };
}
`;
function app(json, { entityClass = APP_CLASS, catalog } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "rules-"));
  const dir = path.join(root, "specs", "design", "capabilities", "staffing");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "design.json"), JSON.stringify(json));
  if (catalog) fs.writeFileSync(path.join(root, "specs", "design", "catalog.json"), JSON.stringify(catalog));
  if (entityClass) { fs.mkdirSync(path.join(root, "app", "classes"), { recursive: true }); fs.writeFileSync(path.join(root, "app", "classes", "Assignment.mjs"), entityClass); }
  return path.join(root, "specs");
}
async function engineFor(specs) {
  const model = await loadApplication(specs);
  return { model, engine: createEngine({ entities: model.entities, store: new JsonStore({ entities: model.entities }) }) };
}
const refused = async (promise, status, code, rule, message) => {
  await assert.rejects(promise, (e) => {
    assert.equal(e.status, status); assert.equal(e.code, code); assert.equal(e.rule, rule);
    if (message) assert.match(e.message, message);
    return true;
  });
};
const ada = { code: "P1", name: "Ada", startDate: "2026-01-01" };

test("rules: a constraint comparing two attributes refuses with the operation's refusal, naming the rule", async () => {
  const { engine } = await engineFor(app(design()));
  await refused(engine.run("Person", "create", { data: { ...ada, endDate: "2025-12-31" } }), 422, "business-rule", "employment-interval", /must not precede/);
  const person = await engine.run("Person", "create", { data: ada });   // no end date: nothing to compare
  await refused(engine.run("Person", "update", { id: person.id, data: { endDate: "2025-01-01" } }), 422, "business-rule", "employment-interval");
  assert.equal((await engine.run("Person", "update", { id: person.id, data: { endDate: "2026-12-31" } })).endDate, "2026-12-31");
});

test("rules: a unique rule refuses a second record with the same values: 409 duplicate, naming the rule", async () => {
  const { engine } = await engineFor(app(design()));
  await engine.run("Person", "create", { data: ada });
  await refused(engine.run("Person", "create", { data: { ...ada, name: "Another" } }), 409, "duplicate", "code-unique", /Another person has this code/);
});

test("rules: a code rule is decided by its Entity Class function, with its own message; another entity's operation may enforce it", async () => {
  const { engine, model } = await engineFor(app(design()));
  assert.equal(typeof model.entities.entityClasses.get("Assignment").withinCapacity, "function");
  const person = await engine.run("Person", "create", { data: ada });
  await engine.run("Assignment", "create", { data: { assigns: person.id, share: 60 } });
  await refused(engine.run("Assignment", "create", { data: { assigns: person.id, share: 50 } }), 422, "business-rule", "within-capacity", /110%/);
  await engine.run("Assignment", "create", { data: { assigns: person.id, share: 40 } });
  // Person.update enforces it too: the function is told which entity's operation runs.
  assert.equal((await engine.run("Person", "update", { id: person.id, data: { name: "Ada L." } })).name, "Ada L.");
});

test("rules: a code rule naming a function its Entity Class does not have does not load", async () => {
  await assert.rejects(loadApplication(app(design(), { entityClass: "export const other = () => true;" })), (e) => e instanceof ModelError && /within-capacity names Assignment\.withinCapacity, which Assignment's Entity Class does not export/.test(e.message));
  await assert.rejects(loadApplication(app(design(), { entityClass: null })), /has no Entity Class/);
});

test("features: the catalog's entity defaults and the design's apply, by their canonical id; the model says which the runtime realizes", async () => {
  const catalog = { type: "design-catalog", features: { versioning: { realization: "version-column" }, comments: { realization: "thread" }, "storage-naming": { realization: "snake" } }, defaults: { entity: ["versioning"], application: ["storage-naming"] } };
  const { model } = await engineFor(app(design({ personFeatures: { comments: {}, unique: { columns: [["person_code"]] } } }), { catalog }));
  const person = model.entities.get("Person");
  assert.deepEqual(Object.keys(person.features).sort(), ["comments", "optimistic-concurrency", "unique"], "versioning is optimistic-concurrency");
  assert.deepEqual(person.realization, { realized: ["optimistic-concurrency", "unique"], notRealized: ["comments"] });
  assert.equal(person.attributes.version.type, "number", "optimistic concurrency adds its version");
  assert.deepEqual(model.realization, { realized: ["storage-naming"], notRealized: [] });
});

test("features: optimistic concurrency refuses a stale version and counts each write", async () => {
  const { engine } = await engineFor(app(design({ personFeatures: { "optimistic-concurrency": {} } })));
  const person = await engine.run("Person", "create", { data: ada });
  assert.equal(person.version, 1);
  const updated = await engine.run("Person", "update", { id: person.id, data: { name: "Ada L.", version: 1 } });
  assert.equal(updated.version, 2);
  await assert.rejects(engine.run("Person", "update", { id: person.id, data: { name: "Stale", version: 1 } }), (e) => e.status === 409 && /changed by someone else/.test(e.message));
});

test("features: soft delete keeps the record, deactivated, out of lists; immutable records are not changed", async () => {
  const soft = await engineFor(app(design({ personFeatures: { "soft-delete": {} } })));
  const person = await soft.engine.run("Person", "create", { data: ada });
  await soft.engine.run("Person", "delete", { id: person.id });
  assert.deepEqual(await soft.engine.run("Person", "list"), []);
  assert.ok((await soft.engine.run("Person", "get", { id: person.id })).deactivatedAt, "read by id, it is still there, deactivated");

  const fixed = await engineFor(app(design({ personFeatures: { "immutable-record": {} } })));
  const kept = await fixed.engine.run("Person", "create", { data: ada });
  await assert.rejects(fixed.engine.run("Person", "update", { id: kept.id, data: { name: "Changed" } }), (e) => e.status === 409 && e.code === "immutable");
  await assert.rejects(fixed.engine.run("Person", "delete", { id: kept.id }), (e) => e.code === "immutable");
});

test("features: the unique design word refuses a duplicate by the columns the design names", async () => {
  const rules = design({ personFeatures: { unique: { columns: [["name"]] } } });
  const { engine } = await engineFor(app(rules));
  await engine.run("Person", "create", { data: ada });
  await assert.rejects(engine.run("Person", "create", { data: { ...ada, code: "P2" } }), (e) => e.status === 409 && e.code === "duplicate" && /already has this Name/.test(e.message));
});

test("features: two writers at once never lose a write: on JSON they run one after the other, each on the other's result", async () => {
  const { engine } = await engineFor(app(design({ personFeatures: { "optimistic-concurrency": {} } })));
  const person = await engine.run("Person", "create", { data: ada });
  const outcomes = await Promise.allSettled([
    engine.run("Person", "update", { id: person.id, data: { name: "First" } }),
    engine.run("Person", "update", { id: person.id, data: { name: "Second" } }),
  ]);
  assert.deepEqual(outcomes.map((o) => o.status), ["fulfilled", "fulfilled"]);
  const stored = await engine.run("Person", "get", { id: person.id });
  assert.equal(stored.version, 3, "each write counted");
  assert.equal(stored.name, "Second");
  // A writer that read version 1 after both is refused.
  await assert.rejects(engine.run("Person", "update", { id: person.id, data: { name: "Stale", version: 1 } }), (e) => e.status === 409);
});

test("stores: a write that expects a version is refused when the stored one moved on (JSON store)", async () => {
  const { JsonStore } = await import("../src/store/json-store.ts");
  const store = new JsonStore({ entities: new Map([["Person", { key: "id" }]]) });
  store.put("Person", "p1", { id: "p1", version: 2 });
  assert.throws(() => store.put("Person", "p1", { id: "p1", version: 2 }, { expect: { attribute: "version", value: 1 } }), (e) => e.status === 409);
  store.put("Person", "p1", { id: "p1", version: 3 }, { expect: { attribute: "version", value: 2 } });
  assert.equal(store.get("Person", "p1").version, 3);
});

test("entity classes: the application's module, app/backend/app.mjs, gives them by entity in its entityClasses", async () => {
  const specs = app(design(), { appClass: null });
  const backend = path.join(path.dirname(specs), "app", "backend");
  fs.mkdirSync(backend, { recursive: true });
  fs.writeFileSync(path.join(backend, "capacity.mjs"), APP_CLASS);
  fs.writeFileSync(path.join(backend, "app.mjs"), 'import * as Assignment from "./capacity.mjs";\nexport const entityClasses = { Assignment };\n');
  const { engine, model } = await engineFor(specs);
  assert.ok(model.files.some((f) => f.endsWith("app.mjs")));
  const person = await engine.run("Person", "create", { data: ada });
  await engine.run("Assignment", "create", { data: { assigns: person.id, share: 80 } });
  await refused(engine.run("Assignment", "create", { data: { assigns: person.id, share: 30 } }), 422, "business-rule", "within-capacity", /110%/);
  // An entity it names that the design does not have is a problem in the model.
  fs.writeFileSync(path.join(backend, "app.mjs"), 'import * as Assignment from "./capacity.mjs";\nexport const entityClasses = { Assignment, Nobody: {} };\n');
  await assert.rejects(loadApplication(specs), /entityClasses names Nobody, which is not a designed entity/);
});
