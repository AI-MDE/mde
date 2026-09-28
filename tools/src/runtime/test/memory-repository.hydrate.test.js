import test from "node:test";
import assert from "node:assert/strict";
import { MemoryStore } from "../src/repository/memory-repository.js";

const entities = new Map([
  ["Employee", { type: "entity", name: "Employee", key: "id", attributes: { id: { type: "uuid" }, name: { type: "string" } }, features: {} }],
]);

test("hydrate() loads records for entities that exist in the current model", () => {
  const store = new MemoryStore(entities);
  store.hydrate({ records: { Employee: [{ id: "e1", name: "Ada" }] } });
  assert.deepEqual(store.get("Employee", "e1"), { id: "e1", name: "Ada" });
});

test("hydrate() skips (does not throw for) a snapshot entity no longer declared in the model", () => {
  // The real scenario this protects: a stored data.json snapshot outlives the model — an entity
  // renamed, removed, or (as with a migration to Markdown-authored entities that this runtime
  // doesn't yet load) simply no longer declared. Startup must not crash over stale data for an
  // entity that's just gone from the model.
  const store = new MemoryStore(entities);
  assert.doesNotThrow(() => store.hydrate({
    records: { Employee: [{ id: "e1", name: "Ada" }], Assignment: [{ id: "a1" }], Department: [{ id: "d1" }] },
  }));
  // The known entity still hydrates normally alongside the skipped ones.
  assert.deepEqual(store.get("Employee", "e1"), { id: "e1", name: "Ada" });
});

test("hydrate() skips history for an entity no longer declared in the model", () => {
  const store = new MemoryStore(entities);
  assert.doesNotThrow(() => store.hydrate({
    records: { Employee: [{ id: "e1", name: "Ada" }] },
    history: { Employee: { e1: [{ action: "create" }] }, Assignment: { a1: [{ action: "create" }] } },
  }));
  assert.deepEqual(store.history("Employee", "e1"), [{ action: "create" }]);
});

test("hydrate() still throws for a record missing its key field, on a KNOWN entity", () => {
  // Confirms the fix is scoped to unknown entities only — a genuinely malformed record for an
  // entity that DOES exist in the model is still a real error, not something to silently skip.
  const store = new MemoryStore(entities);
  assert.throws(() => store.hydrate({ records: { Employee: [{ name: "No id field" }] } }), /Missing key/);
});

test("hydrate() replaces prior in-memory state rather than merging with it", () => {
  const store = new MemoryStore(entities);
  store.hydrate({ records: { Employee: [{ id: "e1", name: "Ada" }, { id: "e2", name: "Bob" }] } });
  store.hydrate({ records: { Employee: [{ id: "e1", name: "Ada Updated" }] } });
  assert.deepEqual(store.get("Employee", "e1"), { id: "e1", name: "Ada Updated" });
  assert.equal(store.get("Employee", "e2"), undefined, "e2 must not survive a re-hydrate that omits it");
});
