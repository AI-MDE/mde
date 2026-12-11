import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { evidenceOutline, evidenceBoard } from "../../cli/evidence-outline.mjs";
import { readScope } from "../../cli/coverage-report.mjs";
import { stampTargets, readWorkTargets, migratedWorkTargets } from "../../cli/work-targets.mjs";
import { frontMatter } from "../../cli/evidence-outline.mjs";

function project(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-work-targets-"));
  for (const [rel, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); }
  return dir;
}
const overview = "---\ntype: architecture\nstack: node-react-postgres\ntargets: [business-requirements, architecture, api, web-ui]\n---\n\n# Architecture\n";

test("work/targets.json: completed Targets are graded, started ones in progress, unstarted ones later; dates and staleness carried", () => {
  const dir = project({
    "specs/architecture/overview.md": overview,
    "work/goal.md": "---\ntype: goal\ntitle: T\nstrategy: guided\n---\n\n# Goal\n",
    "work/targets.json": JSON.stringify({
      "business-requirements": { "*": { started: "2026-10-07T00:00:00Z", completed: "2026-10-08T00:00:00Z", verified: "2026-10-09T00:00:00Z", audited: "2026-10-07T00:00:00Z",
        waived: [{ check: "x/y", reason: "accepted", date: "2026-10-08" }] } },
      architecture: { "*": { started: "2026-10-09T00:00:00Z" } },
      api: { sales: { started: "2026-10-10T00:00:00Z", completed: "2026-10-11T00:00:00Z" }, "use-case:take-order": { started: "2026-10-10T00:00:00Z" }, billing: { delayed: "until the next Goal: billing waits for the bank" } },
      "web-ui": { "*": {} },
    }),
  });
  const outline = evidenceOutline(dir, {});
  const state = Object.fromEntries(outline.targets.map((t) => [t.id, t.state]));
  assert.equal(state["business-requirements"], "due");
  assert.equal(state.architecture, "in-progress");
  assert.equal(state.api, "in-progress", "one of its scopes is not completed");
  assert.equal(state["web-ui"], "later", "listed, not started");
  assert.equal(outline.stage, "backend", "the latest stage in progress");
  const br = outline.targets.find((t) => t.id === "business-requirements");
  assert.equal(br.dates.completed, "2026-10-08T00:00:00Z");
  assert.deepEqual(br.stale, { verify: false, audit: true }, "audited before it was completed");
  assert.ok(outline.dated);
  assert.equal(outline.waived.checks.get("x/y").reason, "accepted");
  const board = evidenceBoard(outline, null);
  assert.ok(board.counts.inProgress > 0, "in progress boxes are counted apart");
  assert.ok(board.targets.filter((t) => t.state === "in-progress").every((t) => t.boxes.every((b) => b.state !== "later")), "measured, not later");

  const scope = readScope(dir, {});
  assert.equal(scope.deferralOf("use-case:refund", "sales")?.until, "a later slice", "a use case outside the slice");
  assert.equal(scope.deferralOf("use-case:take-order", "sales"), null);
  assert.match(scope.deferralOf("rule:r", "billing")?.reason, /next Goal/, "a delayed capability");
  assert.equal(scope.deferralOf("rule:r", "shipping")?.until, "a later slice", "a capability outside the slice");

  assert.deepEqual(stampTargets(dir, {}, ["api", "architecture"], "verified", "2026-10-12T00:00:00Z"), ["api"], "only completed records are verified");
  const api = JSON.parse(fs.readFileSync(path.join(dir, "work", "targets.json"), "utf8")).api;
  assert.equal(api.sales.verified, "2026-10-12T00:00:00Z");
  assert.equal(api["use-case:take-order"].verified, undefined);
});

test("a Target left out by the Goal is not kept; an empty file means the Targets are not settled", () => {
  const dir = project({
    "specs/architecture/overview.md": overview,
    "work/goal.md": "---\ntype: goal\ntitle: T\nstrategy: guided\n---\n\n# Goal\n",
    "work/targets.json": JSON.stringify({ "business-requirements": { "*": { started: "2026-10-07T00:00:00Z" } }, architecture: { "*": {} }, api: { "*": {} }, "web-ui": { "*": { leftOut: "no UI in this Goal" } } }),
  });
  const t = evidenceOutline(dir, {}).targets.find((x) => x.id === "web-ui");
  assert.equal(t.state, "not-kept");
  assert.match(t.why, /no UI in this Goal/);
  fs.writeFileSync(path.join(dir, "work", "targets.json"), "{}\n");
  assert.equal(readWorkTargets(dir, {}, frontMatter).targets, "pending");
});

test("a Goal's result gives its Targets: a requirements Goal never takes a build Target; a design Goal takes the architecture's design Targets", () => {
  const goal = (result) => `---\ntype: goal\ntitle: T\nresult: ${result}\nstrategy: prototype\n---\n\n# Goal\n`;
  const stackOverview = "---\ntype: architecture\nstack: x\ntargets: [business-requirements, architecture, application-design, ui-design, api, web-ui]\n---\n\n# Architecture\n";
  const dir = project({ "specs/architecture/overview.md": stackOverview, "work/goal.md": goal("requirements"), "work/targets.json": "{}\n" });
  const kept = () => evidenceOutline(dir, {}).targets.filter((t) => t.state !== "not-kept").map((t) => t.id).sort();
  assert.deepEqual(kept(), ["business-requirements"], "not the Streamlined Strategy's ui-design and prototype");
  assert.match(evidenceOutline(dir, {}).targets.find((t) => t.id === "api").why, /not part of a requirements Goal/);
  fs.writeFileSync(path.join(dir, "work", "goal.md"), goal("design"));
  assert.deepEqual(kept(), ["application-design", "architecture", "business-requirements", "ui-design"]);
  fs.writeFileSync(path.join(dir, "work", "goal.md"), goal("build"));
  assert.deepEqual(kept(), ["api", "application-design", "architecture", "business-requirements", "ui-design", "web-ui"]);
});

test("the first shape of work/targets.json is read, and converted to records", () => {
  const dir = project({
    "specs/architecture/overview.md": overview,
    "work/goal.md": "---\ntype: goal\ntitle: T\nstrategy: guided\n---\n\n# Goal\n",
    "work/targets.json": JSON.stringify({
      targets: ["business-requirements", "architecture", "api"], leftOut: { "web-ui": "later Goal" }, scope: "whole",
      slices: [{ id: "1", scope: null, stage: "design", targets: { "business-requirements": { completedAt: "2026-10-08T00:00:00Z", verifiedAt: "2026-10-09T00:00:00Z" } } }],
    }),
  });
  const state = Object.fromEntries(evidenceOutline(dir, {}).targets.map((t) => [t.id, t.state]));
  assert.equal(state["business-requirements"], "due");
  assert.equal(state["web-ui"], "not-kept");
  const json = migratedWorkTargets(dir, {}, frontMatter);
  assert.deepEqual(json["business-requirements"], { "*": { started: "2026-10-08T00:00:00Z", completed: "2026-10-08T00:00:00Z", verified: "2026-10-09T00:00:00Z" } });
  assert.deepEqual(json["web-ui"], { "*": { leftOut: "later Goal" } });
});

test("without work/targets.json, the old places are read and every reached Target is due, as before; the migration starts the reached ones", () => {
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
  assert.equal(outline.stage, "backend");
  assert.equal(outline.waived.items.get("suite").reason, "r");
  assert.equal(readScope(dir, {}).deferralOf("page:x", null, true)?.until, "later");
  assert.deepEqual(stampTargets(dir, {}, ["api"], "verified", "2026-10-11T00:00:00Z"), [], "nothing written without the file");
  const stages = ["requirements", "architecture", "design", "skeleton", "backend", "frontend"];
  const stageOf = (id) => ({ "business-requirements": "requirements", architecture: "architecture", api: "backend", "web-ui": "frontend" })[id];
  const json = migratedWorkTargets(dir, {}, frontMatter, { stages, stageOf, now: "2026-10-13T00:00:00Z" });
  assert.deepEqual(json.api["*"], { started: "2026-10-13T00:00:00Z" });
  assert.deepEqual(json["web-ui"]["*"], { leftOut: "left out by the Goal" });
  assert.equal(json["web-ui"].pages, undefined, "nothing delayed on a Target left out");
});
