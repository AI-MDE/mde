import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verify } from "../../cli/verify.mjs";

function project(targets) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-verify-current-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  w("mde.json", JSON.stringify({ type: "mde", specs: "./specs", app: "./app", work: "./work", method: "./method" }));
  w("specs/architecture/overview.md", "---\ntype: architecture\nstack: node-react-postgres\ntargets: [business-requirements, architecture, application-design, api]\n---\n\n# Architecture\n");
  w("work/goal.md", "---\ntype: goal\ntitle: T\nstrategy: guided\n---\n\n# Goal\n");
  w("work/targets.json", JSON.stringify(targets));
  return dir;
}

test("verify --current checks the Targets in progress (started, not completed), never the completed or later ones, and writes no Evidence", async () => {
  const dir = project({
    "business-requirements": { "*": { started: "2026-10-11T00:00:00Z", completed: "2026-10-12T00:00:00Z" } },
    architecture: { "*": { started: "2026-10-12T00:00:00Z" } },
    "application-design": { "*": { started: "2026-10-12T00:00:00Z" } },
    api: { "*": {} },
  });
  const r = await verify({ project: dir, current: true });
  assert.deepEqual(r.targets.map((t) => t.id).sort(), ["application-design", "architecture"], "in progress: started, not completed; the API is not started");
  assert.ok(r.checks.filter((c) => /^mde:/.test(c.check)).every((c) => c.status === "skipped"), "Specs Targets only: no build, no tests");
  assert.ok(!fs.existsSync(path.join(dir, "evidence", "package.json")), "the Evidence Package is a full run's");
});

test("verify --current with nothing in progress says so, and passes", async () => {
  const dir = project({ "business-requirements": { "*": { started: "2026-10-11T00:00:00Z", completed: "2026-10-12T00:00:00Z" } } });
  const r = await verify({ project: dir, current: true });
  assert.equal(r.code, 0);
  assert.deepEqual(r.targets, []);
  assert.match(r.nothing, /nothing is in progress/);
});
