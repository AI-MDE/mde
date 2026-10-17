// The Relationships table (Related | Role | Cardinality | Kind | Cascade | Description), read
// exactly: a `1`/`0..1` row is a reference (required for `1`), every row keeps its role, kind, and
// cascade, and entities in different ABE folders resolve each other.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEntities, entityNamesIn } from "../src/meta/requirements/entity.ts";
import { deriveRelationships } from "../src/meta/requirements/entity-markdown.ts";

const attrs = "\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n| name | string | Yes | |\n";
const rels = (rows) => "\n## Relationships\n\n| Related | Role | Cardinality | Kind | Cascade | Description |\n|---|---|---|---|---|---|\n" + rows.join("\n") + "\n";
const spec = (title, rows = []) => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n${attrs}${rows.length ? rels(rows) : ""}`;

function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-rel-table-"));
  const write = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  write("resource/resource.md", spec("Resource", [
    "| [Availability](availability.md) | has availability | 0..* | composition | delete: cascade; update: none | When it can be booked. |",
    "| [Location](../location/location.md) | located at | 0..1 | reference | delete: restrict | |",
  ]));
  write("resource/availability.md", spec("Availability", ["| [Resource](resource.md) | of | 1 | reference | | |"]));
  write("location/location.md", spec("Location"));
  return [path.join(root, "resource"), path.join(root, "location")];
}

async function load(dirs) {
  const names = entityNamesIn(dirs), all = new Map();
  for (const d of dirs) for (const [n, e] of await loadEntities(d, names)) all.set(n, e);
  deriveRelationships(all);
  return all;
}

test("a 1 row is a required reference, a 0..1 row an optional one, across ABE folders", async () => {
  const all = await load(project());
  assert.deepEqual(all.get("Availability").attributes.resource, { type: "reference", entity: "Resource", required: true });
  assert.deepEqual(all.get("Resource").attributes.location, { type: "reference", entity: "Location" }, "Location is in another ABE folder");
});

test("each row keeps its role, kind, and cascade, and the parent's relationship carries them", async () => {
  const all = await load(project());
  const specs = all.get("Resource").relationshipSpecs;
  assert.deepEqual(specs.map((r) => [r.entity, r.role, r.cardinality, r.kind, r.cascade]), [
    ["Availability", "has availability", "0..*", "composition", { delete: "cascade", update: "none" }],
    ["Location", "located at", "0..1", "reference", { delete: "restrict" }],
  ]);
  const toAvailability = Object.values(all.get("Resource").relationships).find((r) => r.entity === "Availability");
  assert.equal(toAvailability.role, "has availability");
  assert.equal(toAvailability.kind, "composition");
  assert.deepEqual(toAvailability.cascade, { delete: "cascade", update: "none" });
});
