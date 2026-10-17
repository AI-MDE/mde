// A new app may not have created its knowledge folders/files yet: loaders treat "missing" as
// "empty", never as an error.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadEntities } from "../src/meta/requirements/entity.ts";
import { loadUseCases } from "../src/meta/requirements/use-case.ts";
import { specFolders, loadEntitiesFrom, loadUseCasesFrom } from "../src/meta/requirements/application.ts";

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "mdex-missing-"));

test("loadEntities: a missing folder is an empty model", async () => {
  const dir = scratch();
  const entities = await loadEntities(path.join(dir, "specs", "requirements", "entities"));
  assert.equal(entities.size, 0);
  assert.equal(entities.sourceFiles.size, 0);
  assert.equal(entities.entityClasses.size, 0);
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

test("specFolders: an application with no entities or use cases yet has no folders, and loads an empty model", async () => {
  const requirements = path.join(scratch(), "specs", "requirements");
  const folders = specFolders(requirements);
  assert.deepEqual(folders, { entities: [], useCases: [] });
  assert.equal((await loadEntitiesFrom(folders.entities)).size, 0);
  assert.equal(loadUseCasesFrom(folders.useCases).size, 0);
});

test("specFolders: the ABE folders and the legacy entities/, use-cases/ and each capability's use-cases/; reserved folders are not ABEs", () => {
  const requirements = path.join(scratch(), "specs", "requirements");
  for (const rel of ["entities", "use-cases", "capabilities/hr/employee", "capabilities/hr/use-cases", "capabilities/hr/workflows", "capabilities/crm/client"]) fs.mkdirSync(path.join(requirements, rel), { recursive: true });
  const folders = specFolders(requirements);
  assert.deepEqual(folders.entities, [path.join(requirements, "entities"), path.join(requirements, "capabilities/crm/client"), path.join(requirements, "capabilities/hr/employee")]);
  assert.deepEqual(folders.useCases, [path.join(requirements, "use-cases"), path.join(requirements, "capabilities/hr/use-cases")]);
});
