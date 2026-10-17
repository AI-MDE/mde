import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEntities } from "../src/meta/requirements/entity.ts";
import { JsonStore } from "../src/store/json-store.ts";
import { createEngine } from "../src/engine/engine.ts";
import { authorizationDecision } from "../src/engine/authorization.ts";

const engineFor = (entities) => createEngine({ entities, store: new JsonStore({ entities }) });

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
  const engine = engineFor(entities);
  const created = await engine.run("Employee", "create", { data: { fullName: "Ada Lovelace", employmentType: "Full-time", status: "Active" } });
  const after = await engine.run("Employee", "deactivate", { id: created.id });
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

test("a record's label is the spec's Display label when it declares one, over any guess", async () => {
  const entity = (title, rows, label) => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n${rows}\n\n${label}\n\n## Operations\n\n- **Create** — add.\n`;
  const entities = await loadEntities(specs({
    "client.md": entity("Client", "| id | UUID | Yes | Id |\n| clientCode | string | Yes | Code |\n| name | string | Yes | Name |\n| legalName | string | No | Registered name |", "**Display label:** legalName — as the contract names it"),
    "member.md": entity("Member", "| id | UUID | Yes | Id |\n| givenName | string | Yes | Given |\n| familyName | string | Yes | Family |", "**Display label:** `givenName` + `familyName`"),
    "thing.md": entity("Thing", "| id | UUID | Yes | Id |\n| name | string | Yes | Name |", "**Display label:** nickname"),
  }));
  assert.equal(entities.get("Client").display, "legalName", "declared, not the guessed name or code; the note after the dash is not read");
  assert.deepEqual(entities.get("Member").display, ["givenName", "familyName"]);
  assert.equal(entities.get("Thing").display, "name", "naming no attribute it has: the guess");
});

test("a record's label is its naming attribute, or first and last name together", async () => {
  const entity = (title, rows) => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n${rows}\n\n## Operations\n\n- **Create** — add.\n- **Read** — view.\n`;
  const entities = await loadEntities(specs({
    "person.md": entity("Person", "| id | UUID | Yes | Id |\n| firstName | string | Yes | First |\n| lastName | string | Yes | Last |"),
    "team.md": entity("Team", "| id | UUID | Yes | Id |\n| title | string | Yes | Title |\n| lead | Person | No | Lead |"),
  }));
  assert.deepEqual(entities.get("Person").display, ["firstName", "lastName"]);
  assert.equal(entities.get("Team").display, "title");
  const engine = engineFor(entities);
  const ada = await engine.create("Person", { firstName: "Ada", lastName: "Lovelace" });
  const team = await engine.create("Team", { title: "Engines", lead: ada.id });
  assert.deepEqual(await engine.labels("Team", team), { lead: "Ada Lovelace" });
});

test("a relationship's cardinality is read from the whole line, before the link too, notes aside", async () => {
  const entity = (title, rows, rel) => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n${rows}\n\n## Relationships\n\n${rel}\n\n## Operations\n\n- **Create** — add.\n- **Read** — view.\n`;
  const entities = await loadEntities(specs({
    "customer.md": entity("Customer", "| id | UUID | Yes | Id |\n| name | string | Yes | Name |", "- Has one or more [Contact](contact.md) records (one must be primary)"),
    "contact.md": entity("Contact", "| id | UUID | Yes | Id |\n| name | string | Yes | Name |", "- Belongs to one [Customer](customer.md)"),
  }));
  assert.equal(entities.get("Customer").attributes.contact, undefined, "one or more contacts is the many side, not a required reference");
  assert.deepEqual(entities.get("Contact").attributes.customer, { type: "reference", entity: "Customer", required: true });
});

test("a record with no naming attribute is labelled by its first two plain values", async () => {
  const entity = (title, rows) => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n${rows}\n\n## Operations\n\n- **Create** — add.\n- **Read** — view.\n`;
  const entities = await loadEntities(specs({
    "deal.md": entity("Deal", "| id | UUID | Yes | Id |\n| kind | enum | No | Sale, Lease |\n| date | date | No | When |\n| amount | number | No | How much |"),
    "note.md": entity("Note", "| id | UUID | Yes | Id |\n| title | string | Yes | Title |\n| deal | Deal | No | The deal |"),
  }));
  const engine = engineFor(entities);
  const deal = await engine.create("Deal", { kind: "Sale", date: "2026-01-15", amount: 900 });
  const note = await engine.create("Note", { title: "Follow up", deal: deal.id });
  assert.deepEqual(await engine.labels("Note", note), { deal: "Sale · 2026-01-15" });
});
