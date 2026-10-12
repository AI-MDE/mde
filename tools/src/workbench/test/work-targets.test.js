import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { evidenceOutline, evidenceBoard } from "../../cli/evidence-outline.mjs";
import { readScope } from "../../cli/coverage-report.mjs";
import { stampTargets, readWorkTargets } from "../../cli/work-targets.mjs";
import { frontMatter } from "../../cli/evidence-outline.mjs";

function project(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-work-targets-"));
  for (const [rel, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); }
  return dir;
}
const overview = "---\ntype: architecture\nstack: node-react-postgres\ntargets: [business-requirements, architecture, api, web-ui]\n---\n\n# Architecture\n";

test("work/targets.json: completed Targets are graded, reached ones in progress, later ones later; dates and staleness carried", () => {
  const dir = project({
    "specs/architecture/overview.md": overview,
    "work/goal.md": "---\ntype: goal\ntitle: T\nstrategy: guided\n---\n\n# Goal\n",
    "work/targets.json": JSON.stringify({
      targets: ["business-requirements", "architecture", "api", "web-ui"], leftOut: {}, scope: "whole",
      slices: [{ id: "1", scope: { capabilities: ["sales"], useCases: ["take-order"] }, stage: "backend", targets: {
        "business-requirements": { completedAt: "2026-10-08T00:00:00Z", verifiedAt: "2026-10-09T00:00:00Z", auditedAt: "2026-10-07T00:00:00Z" },
      } }],
      waived: [{ check: "x/y", reason: "accepted", by: "user", date: "2026-10-08" }],
    }),
  });
  const outline = evidenceOutline(dir, {});
  const state = Object.fromEntries(outline.targets.map((t) => [t.id, t.state]));
  assert.equal(state["business-requirements"], "due");
  assert.equal(state.architecture, "in-progress");
  assert.equal(state.api, "in-progress");
  assert.equal(state["web-ui"], "later");
  const br = outline.targets.find((t) => t.id === "business-requirements");
  assert.deepEqual(br.stale, { verify: false, audit: true }, "audited before it was completed");
  assert.ok(outline.dated);
  assert.equal(outline.waived.checks.get("x/y").reason, "accepted");
  const board = evidenceBoard(outline, null);
  assert.ok(board.counts.inProgress > 0, "in progress boxes are counted apart");
  assert.ok(board.targets.filter((t) => t.state === "in-progress").every((t) => t.boxes.every((b) => b.state !== "later")), "measured, not later");

  const scope = readScope(dir, {});
  assert.equal(scope.deferralOf("use-case:refund", "sales")?.until, "a later slice", "a use case outside the slice");
  assert.equal(scope.deferralOf("use-case:take-order", "sales"), null);
  assert.equal(scope.deferralOf("rule:r", "billing")?.until, "a later slice", "a capability outside the slice");

  assert.deepEqual(stampTargets(dir, {}, ["api"], "verifiedAt", "2026-10-11T00:00:00Z"), ["api"]);
  assert.equal(readWorkTargets(dir, {}, frontMatter).current.targets.api.verifiedAt, "2026-10-11T00:00:00Z");
});

test("without work/targets.json, the old places are read and every reached Target is due, as before", () => {
  const dir = project({
    "specs/architecture/overview.md": overview,
    "work/goal.md": "---\ntype: goal\ntitle: T\nstrategy: guided\ntargets: [business-requirements, architecture, api]\nleftOut: [web-ui]\n---\n\n# Goal\n",
    "work/current/README.md": "---\ntype: current-work\nstage: backend\n---\n\n# Current Work\n",
    "work/current/scope.json": JSON.stringify({ deferred: [{ items: ["pages"], until: "later" }], waived: [{ item: "suite", reason: "r" }] }),
  });
  const outline = evidenceOutline(dir, {});
  const state = Object.fromEntries(outline.targets.map((t) => [t.id, t.state]));
  assert.deepEqual([state["business-requirements"], state.architecture, state.api, state["web-ui"]], ["due", "due", "due", "not-kept"]);
  assert.equal(outline.dated, false);
  assert.equal(outline.waived.items.get("suite").reason, "r");
  assert.equal(readScope(dir, {}).deferralOf("page:x", null, true)?.until, "later");
  assert.deepEqual(stampTargets(dir, {}, ["api"], "verifiedAt", "2026-10-11T00:00:00Z"), [], "nothing written without the file");
});
