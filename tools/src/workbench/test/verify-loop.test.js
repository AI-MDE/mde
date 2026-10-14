import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verify, loopSuites } from "../../cli/verify.mjs";
import { changesSince, changelogEntries, reconciledVersion } from "../../cli/changelog.mjs";

// An application whose scripts count their runs in runs.txt (outside the App area, so not a source).
function project(scripts) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-verify-loop-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  const count = (name) => `node -e "require('fs').appendFileSync('runs.txt','${name}\\n')"`;
  w("mde.json", JSON.stringify({ type: "mde", specs: "./specs", app: "./app", work: "./work", method: "./method" }));
  w("package.json", JSON.stringify({ name: "x", scripts: Object.fromEntries(scripts.map((s) => [s, count(s)])) }));
  w("app/src/index.js", "export const x = 1;\n");
  w("specs/architecture/overview.md", "---\ntype: architecture\nstack: node-react-postgres\ntargets: [api]\n---\n\n# Architecture\n");
  w("work/goal.md", "---\ntype: goal\ntitle: T\nstrategy: guided\n---\n\n# Goal\n");
  w("work/targets.json", JSON.stringify({ api: { "*": { started: "2026-10-14T00:00:00Z" } } }));
  return { dir, runs: () => (fs.existsSync(path.join(dir, "runs.txt")) ? fs.readFileSync(path.join(dir, "runs.txt"), "utf8").trim().split(/\r?\n/) : []), w };
}

test("loop suites: each Target's own, or null (the full suite) when one has none", () => {
  assert.deepEqual(loopSuites(["api", "persistence"], { "mde:test:api": "x" }), { suites: ["api"], missing: [] });
  assert.deepEqual(loopSuites(["server"], { "mde:test:api": "x" }), { suites: ["unit", "api"], missing: ["unit"] });
  assert.equal(loopSuites(["api", "testing"], {}), null);
});

test("verify --current: unchanged sources are not rebuilt, only the Target's suite runs, and a failure seen again is marked", async () => {
  const p = project(["mde:build", "mde:test", "mde:test:api"]);
  const first = await verify({ project: p.dir, current: true });
  assert.deepEqual(p.runs(), ["mde:build", "mde:test:api"], "the API's suite, not the full one");
  assert.match(first.checks.find((c) => c.check === "mde:test").detail, /^only api/);
  const second = await verify({ project: p.dir, current: true });
  assert.deepEqual(p.runs(), ["mde:build", "mde:test:api", "mde:test:api"], "not rebuilt");
  assert.match(second.checks.find((c) => c.check === "mde:build").detail, /not rebuilt/);
  const failing = first.targets[0].boxes.filter((b) => b.state === "failed").map((b) => b.id);
  assert.deepEqual(first.targets[0].repeated, [], "nothing to repeat on the first run");
  assert.deepEqual(second.targets[0].repeated, failing, "the same failures, marked");
  p.w("app/src/index.js", "export const x = 2;\n");
  await verify({ project: p.dir, current: true });
  assert.equal(p.runs().filter((r) => r === "mde:build").length, 2, "a changed source is built again");
});

test("verify --current without the Target's suite script runs the full suite and says which script to declare", async () => {
  const p = project(["mde:build", "mde:test"]);
  const r = await verify({ project: p.dir, current: true });
  assert.deepEqual(p.runs(), ["mde:build", "mde:test"]);
  assert.match(r.hint, /"mde:test:api"/);
});

test("a full verify always builds and runs the full suite", async () => {
  const p = project(["mde:build", "mde:test", "mde:test:api"]);
  await verify({ project: p.dir });
  await verify({ project: p.dir });
  assert.deepEqual(p.runs(), ["mde:build", "mde:test", "mde:build", "mde:test"]);
});

test("changelog: the entries after a version, newest first; the reconciled version from Status", () => {
  const text = "# Changelog\n\nIntro.\n\n2026-10-14 — 0.3.113 — C.\n\n- c\n\n2026-10-13 — 0.3.112 — B.\n\n- b\n\n2026-10-12 — 0.3.111 — A.\n\n- a\n";
  assert.deepEqual(changelogEntries(text).map((e) => e.version), ["0.3.113", "0.3.112", "0.3.111"]);
  assert.deepEqual(changesSince(text, "0.3.111").map((e) => e.version), ["0.3.113", "0.3.112"]);
  assert.deepEqual(changesSince(text, "0.3.111", "0.3.112").map((e) => e.version), ["0.3.112"]);
  assert.match(changesSince(text, "0.3.112")[0].text, /^2026-10-14 — 0\.3\.113 — C\.\n\n- c$/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-changes-"));
  fs.mkdirSync(path.join(dir, "work", "current"), { recursive: true });
  fs.writeFileSync(path.join(dir, "work", "current", "status.md"), "Method reconciled to 0.3.104.\n\nLater: Method reconciled to 0.3.110.\n");
  assert.equal(reconciledVersion(dir), "0.3.110");
});
