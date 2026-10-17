import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadUseCases } from "../src/meta/requirements/use-case.ts";

// In-repo copy of the Employee HR sample's specs (see fixtures/hr-sample/) so the suite runs on
// a fresh clone of this repository, with no sibling workspace folders.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "hr-sample");

test("use-case artifacts retain their source files for editor persistence", () => {
  const useCases = loadUseCases(path.join(root, "specs/use-cases"));
  assert.ok(useCases.sourceFiles.get("TransferEmployee")?.endsWith("transfer-employee.json"));
});
