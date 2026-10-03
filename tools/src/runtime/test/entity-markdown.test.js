import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEntities } from "../src/meta-model/entity.ts";
import { MemoryStore } from "../src/repository/memory-repository.js";
import { authorizationDecision } from "../src/app/authorization.js";

function specs(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "entities-md-"));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text.replace(/\n/g, "\r\n")); // as Windows writes them
  return dir;
}
const employee = `---
type: entity
title: Employee
---

# Employee

## Attributes

| Attribute | Type | Required | Description |
|---|---|---|---|
| id | UUID | Yes | Identifier |
| fullName | string | Yes | Full name |
| employmentType | enum | Yes | Full-time, Part-time, Contractor |
| status | enum | Yes | Active, Inactive |

## Operations

- **Create** — register.
- **Read** — view.
- **Deactivate** — end employment.
- **Delete** — not permitted; employees are deactivated.

## States

- **Active** — employed.
- **Inactive** — no longer employed.

## Transitions

- Active → Inactive: Deactivate operation (HR Manager).

## Authorization

| Operation | HR Manager | Employee |
|---|---|---|
| Create | Yes | No |
| Read | Yes | Yes |
| Deactivate | Yes | No |
`;
const assignment = `---
type: entity
title: Assignment
---

# Assignment

## Attributes

| Attribute | Type | Required | Description |
|---|---|---|---|
| id | UUID | Yes | Identifier |
| role | string | No | Role on the project |

## Relationships

- [Employee](employee.md) — the one employee assigned

## Operations

- **Create** — assign.
- **Read** — view.
`;

test("an entity written the Method's way loads as the runtime's definition", async () => {
  const entities = await loadEntities(specs({ "employee.md": employee, "assignment.md": assignment }));
  const e = entities.get("Employee");
  assert.equal(e.key, "id");
  assert.equal(e.attributes.id.generated, true);
  assert.deepEqual(e.attributes.employmentType, { type: "enum", values: ["Full-time", "Part-time", "Contractor"], required: true, description: "Full-time, Part-time, Contractor" });
  assert.deepEqual(Object.keys(e.operations).sort(), ["create", "deactivate", "get", "list"], "Read gives get and list; a prohibited Delete is absent");
  assert.deepEqual(e.transitions, { deactivate: { from: ["Active"], to: "Inactive" } });
  assert.equal(e.stateAttribute, "status");
  assert.deepEqual(e.states, { initial: "Active", values: ["Active", "Inactive"] });
  assert.equal(e.authorization.list["Employee"], "Yes");
  assert.equal(e.authorization.deactivate["Employee"], "No");

  const a = entities.get("Assignment");
  assert.deepEqual(a.attributes.employee, { type: "reference", entity: "Employee", required: true }, "a single-valued relationship becomes a reference");
  assert.deepEqual(e.relationships.assignments, { entity: "Assignment", foreignKey: "employee", cardinality: "0..*", label: "Assignments" }, "the parent's side is derived");
});

test("the runtime runs a Markdown entity: create, transition, and the role matrix", async () => {
  const entities = await loadEntities(specs({ "employee.md": employee }));
  const store = new MemoryStore(entities);
  const created = await store.execute("Employee", "create", { data: { fullName: "Ada Lovelace", employmentType: "Full-time", status: "Active" } });
  const after = await store.execute("Employee", "deactivate", { id: created.id });
  assert.equal(after.status, "Inactive");
  const entity = entities.get("Employee");
  assert.equal(authorizationDecision(entity, "deactivate", "HR Manager").allowed, true);
  assert.equal(authorizationDecision(entity, "deactivate", "Employee").allowed, false);
});

test("an entity defined both in Markdown and in JSON is refused", async () => {
  const dir = specs({ "employee.md": employee });
  fs.writeFileSync(path.join(dir, "employee.json"), JSON.stringify({ type: "entity", name: "Employee", attributes: { id: { type: "uuid" } } }));
  await assert.rejects(loadEntities(dir), /defined twice/);
});
