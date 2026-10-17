import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEntities } from "../src/meta/requirements/entity.ts";
import { JsonStore } from "../src/store/json-store.ts";
import { createEngine } from "../src/engine/engine.ts";
import { loadSeed } from "../src/engine/seed.js";

const entity = (title, rows, extra = "") => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n${rows}\n\n## Operations\n\n- **Create** — add.\n- **Read** — view.\n${extra}`;

test("a seed written for an application's own backend loads: notes, table-style keys, Id references, and state case", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seed-"));
  fs.writeFileSync(path.join(dir, "client.md"), entity("Client", "| id | UUID | Yes | Id |\n| name | string | Yes | Name |\n| status | enum | Yes | Active, Inactive |"));
  fs.writeFileSync(path.join(dir, "leave-request.md"), entity("LeaveRequest", "| id | UUID | Yes | Id |\n| client | Client ref | Yes | Who |"));
  const seedFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "seed-data-")), "seed.json");
  fs.writeFileSync(seedFile, JSON.stringify({
    _note: "Fictional data.",
    clients: [{ id: "c1", name: "Acme", status: "active", legacyColumn: "ignored" }],
    leave_requests: [{ id: "r1", clientId: "c1" }],
    user_accounts: [{ id: "u1" }],
    _scenarios: { any: "thing" },
  }));
  const entities = await loadEntities(dir);
  assert.deepEqual(entities.get("LeaveRequest").attributes.client.type, "reference", "\"Client ref\" is a reference to Client");
  const store = new JsonStore({ entities }), engine = createEngine({ entities, store });
  const warnings = [];
  const warn = console.warn; console.warn = (m) => warnings.push(m);
  try { await loadSeed(engine, seedFile); } finally { console.warn = warn; }
  assert.deepEqual(store.get("Client", "c1"), { id: "c1", name: "Acme", status: "Active" }, "state matched case-insensitively; an undeclared column is dropped");
  assert.equal(store.get("LeaveRequest", "r1").client, "c1", "clientId is the client reference");
  assert.match(warnings.join(), /skipped "user_accounts": no entity of that name/);
});

test("a seed record the model refuses is skipped with a warning; the rest still load", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seed-bad-"));
  fs.writeFileSync(path.join(dir, "client.md"), entity("Client", "| id | UUID | Yes | Id |\n| name | string | Yes | Name |"));
  const seedFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "seed-bad-data-")), "seed.json");
  fs.writeFileSync(seedFile, JSON.stringify({ Client: [{ id: "c1", name: "Acme" }, { id: "c2" }, { id: "c3", name: "Globex" }] }));
  const loaded = await loadEntities(dir), store = new JsonStore({ entities: loaded }), engine = createEngine({ entities: loaded, store });
  const warnings = [];
  const warn = console.warn; console.warn = (m) => warnings.push(m);
  try { await loadSeed(engine, seedFile); } finally { console.warn = warn; }
  assert.deepEqual(store.all("Client").map((c) => c.id).sort(), ["c1", "c3"]);
  assert.match(warnings.join(), /skipped 1 record the model refuses[\s\S]*Client c2: name is required/);
});
