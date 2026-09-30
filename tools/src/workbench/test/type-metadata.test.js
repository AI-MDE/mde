import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readTypeMetadata } from "../src/services/TypeMetadata.ts";
import { ConceptService } from "../src/services/ConceptService.ts";

test("type metadata comes from definitions, without an index or JSON catalog", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-types-"));
  try {
    fs.writeFileSync(path.join(root, "custom.md"), "---\ntype: concept-type\ntitle: Custom\nicon: X\ndescription: Custom definition.\n---\n");
    fs.writeFileSync(path.join(root, "notes.md"), "# Not a type\n");
    const types = readTypeMetadata(root);
    assert.deepEqual([...types], [["custom", { title: "Custom", icon: "X", description: "Custom definition." }]]);
    fs.writeFileSync(path.join(root, "custom.md"), "---\ntype: concept-type\ndescription: Updated.\n---\n");
    assert.equal(readTypeMetadata(root).get("custom").description, "Updated.");
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("concept views use model metadata while retaining unknown types", () => {
  const item = { name: "Example", path: "example.md", tags: [], links: [] };
  const service = new ConceptService({ scan: () => new Map([["entity", [item]], ["custom", [item]]]) });
  const groups = service.types().groups;
  assert.equal(groups.find(group => group.type === "entity").icon, "📦");
  assert.equal(groups.find(group => group.type === "custom").icon, null);
  assert.equal(service.graph().nodes.length, 2);
  assert.equal(readTypeMetadata().get("entity").title, "Entity");
});
