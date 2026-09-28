// A new app may not have created its knowledge folders/files yet: loaders treat "missing" as
// "empty", never as an error.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEntities } from "../src/meta-model/entity.ts";
import { loadUseCases } from "../src/meta-model/use-case.ts";
import { loadNotes, saveNotes } from "../src/meta-model/notes.ts";

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "mdex-missing-"));

test("loadEntities: a missing folder is an empty model", async () => {
  const dir = scratch();
  const entities = await loadEntities(path.join(dir, "specs", "requirements", "entities"));
  assert.equal(entities.size, 0);
  assert.equal(entities.sourceFiles.size, 0);
  assert.equal(entities.appClasses.size, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("loadEntities: an invalid artifact in an existing folder still fails loudly", async () => {
  const dir = scratch();
  fs.writeFileSync(path.join(dir, "bad.json"), JSON.stringify({ type: "entity" }));
  await assert.rejects(loadEntities(dir), /Invalid entity artifact: bad\.json/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("loadUseCases: a missing folder is empty", () => {
  assert.equal(loadUseCases(path.join(scratch(), "nope")).size, 0);
});

test("loadNotes: a missing file is no notes; saveNotes creates its folder", () => {
  const dir = scratch();
  const file = path.join(dir, "work", "notes", "annotations.jsonl");
  assert.deepEqual(loadNotes(file), []);
  saveNotes(file, [{ id: "n1", text: "hello" }]);
  assert.deepEqual(loadNotes(file), [{ id: "n1", text: "hello" }]);
  fs.rmSync(dir, { recursive: true, force: true });
});
