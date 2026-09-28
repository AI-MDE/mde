import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadUseCases } from "../src/meta-model/use-case.ts";

// This test file lives at mde/tools/src/runtime/test/ — 5 levels below the workspace root,
// where samples/app/specs/use-cases (the real use-case artifacts this test exercises) lives.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");

test("use-case artifacts retain their source files for editor persistence", () => {
  const useCases = loadUseCases(path.join(root, "samples/app/specs/use-cases"));
  assert.ok(useCases.sourceFiles.get("TransferEmployee")?.endsWith("transfer-employee.json"));
});
