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
    assert.deepEqual([...types], [["custom", { title: "Custom", icon: "X", description: "Custom definition.", path: "custom.md" }]]);
    fs.writeFileSync(path.join(root, "custom.md"), "---\ntype: concept-type\ndescription: Updated.\n---\n");
    assert.equal(readTypeMetadata(root).get("custom").description, "Updated.");
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("type definitions are found in area folders; a folder README defines the folder's type", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-types-tree-"));
  try {
    fs.mkdirSync(path.join(root, "requirements"));
    fs.writeFileSync(path.join(root, "README.md"), "---\ntype: concept-type\ntitle: Model root\n---\n");
    fs.writeFileSync(path.join(root, "requirements", "README.md"), "---\ntype: concept-type\ntitle: Requirements\nicon: R\n---\n");
    fs.writeFileSync(path.join(root, "requirements", "entity.md"), "---\ntype: concept-type\ntitle: Entity\nicon: E\n---\n");
    fs.mkdirSync(path.join(root, "work"));
    fs.writeFileSync(path.join(root, "work", "README.md"), "# Work\n\nDescribes the folder only.\n");
    const types = readTypeMetadata(root);
    assert.deepEqual([...types.keys()].sort(), ["entity", "requirements"], "the model root README and a plain folder README define no type");
    assert.equal(types.get("entity").path, "requirements/entity.md");
    assert.equal(types.get("requirements").path, "requirements/README.md");
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("the real model resolves entity to its area folder", () => {
  assert.equal(readTypeMetadata().get("entity").path, "requirements/entity.md");
  assert.equal(readTypeMetadata().get("questions").path, "work/questions.md");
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
