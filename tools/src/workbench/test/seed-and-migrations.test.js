// Migrations and Seed data in the Evidence (method/features/persistence/runnable-migrate-seed.md):
// the last migration run, from its log, and what the last seed loaded, as the application reports
// it in evidence/built/seed.json, against the entities of the Specs in the Goal's scope.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { migrationRun, seedCoverage } from "../../cli/evidence-facts.mjs";

function project(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-seed-"));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}
const entities = new Map([["Customer", { capability: "customers" }], ["Order", { capability: "sales" }], ["Invoice", { capability: "sales" }]]);

test("migrations: the last run's exit, and whether the log holds that run only", () => {
  assert.equal(migrationRun(project({}), {}).exists, false);
  assert.deepEqual((({ exit, runs }) => ({ exit, runs }))(migrationRun(project({ "evidence/tests/logs/migrate.log": "applied 001\napplied 002\n# exit: 0\n" }), {})), { exit: 0, runs: 1 });
  const appended = migrationRun(project({ "evidence/tests/logs/migrate.log": "run 1\nexit 0\nrun 2\nexit 1\n" }), {});
  assert.deepEqual([appended.exit, appended.runs], [1, 2], "the last run failed, and the log kept an earlier one");
});

test("seed data: the entities the last seed loaded, against those of the Specs in the Goal's scope", () => {
  assert.equal(seedCoverage(project({}), {}, null, entities).reported, false, "not reported by the application");
  const root = project({ "evidence/built/seed.json": { producedAt: "2026-10-08T10:00:00Z", entities: { Customer: 3, Order: 5, Invoice: 0 } } });
  const whole = seedCoverage(root, {}, null, entities);
  assert.deepEqual([whole.want.length, whole.seeded, whole.empty], [3, ["Customer", "Order"], ["Invoice"]]);
  const slice = seedCoverage(root, {}, new Set(["customers"]), entities);
  assert.deepEqual([slice.want, slice.empty], [["Customer"], []], "outside the Goal's scope, an empty entity is not a gap");
});
