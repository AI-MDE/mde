// The Workbench's design data (moved here from the runtime's model loader): notes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadNotes, saveNotes } from "../src/design-data/notes.ts";

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "mde-notes-"));

test("loadNotes: a missing file is no notes; saveNotes creates its folder", () => {
  const dir = scratch();
  const file = path.join(dir, "work", "notes", "annotations.jsonl");
  assert.deepEqual(loadNotes(file), []);
  saveNotes(file, [{ id: "n1", text: "hello" }]);
  assert.deepEqual(loadNotes(file), [{ id: "n1", text: "hello" }]);
  fs.rmSync(dir, { recursive: true, force: true });
});
