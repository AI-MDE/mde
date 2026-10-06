// An application organized by ABE (Method 0.3.53): a capability folder with two ABEs, a
// Primary Entity per ABE, a supporting entity, a relationship that crosses between the ABEs, a
// legacy entity still in requirements/entities/, data model pages, and seed data. Shared by the
// Node tests (abe-runtime.test.js) and the browser tests (browser/entity-data.spec.js).
import fs from "node:fs";
import path from "node:path";

const attrs = (rows) => "\n## Attributes\n\n| Attribute | Type | Required | Description |\n|---|---|---|---|\n" + rows.join("\n") + "\n";
const rels = (rows) => "\n## Relationships\n\n| Related | Role | Cardinality | Kind | Cascade | Description |\n|---|---|---|---|---|---|\n" + rows.join("\n") + "\n";
const entity = (title, purpose, body) => `---\ntype: entity\ntitle: ${title}\n---\n\n# ${title}\n\n## Purpose\n\n${purpose}\n${body}`;

export const ABE_FILES = {
  "specs/requirements/capabilities/scheduling/overview.md": "---\ntype: capability\ntitle: Scheduling\n---\n\n# Scheduling\n\n## Purpose\n\nPut the right resource in the right place.\n",
  "specs/requirements/capabilities/scheduling/use-cases/book-resource.md": "---\ntype: use-case\ntitle: Book Resource\n---\n\n# Book Resource\n\n## Goal\n\nBook a resource.\n\n## Flow\n\n1. Someone books it.\n",
  "specs/requirements/capabilities/scheduling/resource/resource.md": entity("Resource", "A person or piece of equipment that can be scheduled.",
    attrs(["| id | uuid | Yes | |", "| name | string | Yes | |"]) +
    rels(["| [Availability](availability.md) | has availability | 0..* | composition | delete: cascade | When it can be booked. |",
      "| [Location](../location/location.md) | located at | 0..1 | reference | delete: restrict | Where it is based. |"])),
  "specs/requirements/capabilities/scheduling/resource/availability.md": entity("Availability", "A window when a resource can be booked.",
    attrs(["| id | uuid | Yes | |", "| day | string | Yes | |"]) +
    rels(["| [Resource](resource.md) | of | 1 | reference | | |"])),
  "specs/requirements/capabilities/scheduling/location/location.md": entity("Location", "A site where resources are based.",
    attrs(["| id | uuid | Yes | |", "| name | string | Yes | |"])),
  "specs/requirements/entities/legacy-thing.md": entity("LegacyThing", "An entity from before ABEs.", attrs(["| id | uuid | Yes | |", "| name | string | Yes | |"])),
  "specs/requirements/diagrams/erd.md": "---\ntype: conceptual-data-model-diagram\ntitle: Conceptual Data Model\n---\n\n# Conceptual Data Model\n\n```mermaid\nflowchart LR\n  Resource -->|located at| Location\n```\n",
  "specs/requirements/diagrams/erd-resource.md": "---\ntype: logical-data-model-diagram\ntitle: Resource\n---\n\n# Resource\n\n```mermaid\nerDiagram\n  Resource ||--o{ Availability : \"has availability\"\n```\n",
};

export const ABE_SEED = {
  Location: [{ id: "loc-1", name: "North Yard" }],
  Resource: [{ id: "res-1", name: "Crane 7", location: "loc-1" }],
  Availability: [{ id: "av-1", day: "Monday", resource: "res-1" }],
  LegacyThing: [{ id: "lt-1", name: "Old" }],
};

// Writes the ABE project into a test app made by makeTestApp: its files, its seed (the data file
// removed so the seed loads), and a workbench.json that leaves the entities folder unconfigured,
// so the runtime reads both the ABE folders and requirements/entities/.
export function writeAbeProject(appDir) {
  for (const [rel, text] of Object.entries(ABE_FILES)) {
    const file = path.join(appDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  fs.rmSync(path.join(appDir, "specs", "requirements", "entities", "widget.json"), { force: true });
  fs.writeFileSync(path.join(appDir, "seed.json"), JSON.stringify(ABE_SEED, null, 2));
  fs.rmSync(path.join(appDir, "data.json"), { force: true });
  fs.writeFileSync(path.join(appDir, "workbench.json"), JSON.stringify({
    type: "app-config",
    Application: { name: "ABE Test App", specs: { data: "data.json", seed: "seed.json", notes: "notes.jsonl" } },
    navigation: { Specs: "specs" },
  }, null, 2));
}
