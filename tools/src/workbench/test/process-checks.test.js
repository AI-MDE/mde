// The Executable workflow Feature's checks (method/features/business-requirements/executable-workflow.md,
// method/verification/process-steps.mjs) on a project whose process realizes its workflow, and on the same
// project broken one way at a time; and the process engine's grants (`mde authorization`).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runFeatureChecks } from "../../cli/feature-checks.mjs";
import { deriveAuthorization } from "../../cli/authorization.mjs";
import { processProject } from "./fixtures/process-project.mjs";

const methodDir = fileURLToPath(new URL("../../../../method", import.meta.url));
const project = () => processProject(fs.mkdtempSync(path.join(os.tmpdir(), "mde-process-")));
const checks = async (dir) => Object.fromEntries((await runFeatureChecks({ project: dir, manifest: { specs: "./specs", app: "./app" }, methodDir })).results
  .filter((r) => r.id.startsWith("executable-workflow/")).map((r) => [r.id.split("/")[1], r]));
const bpmn = (dir) => path.join(dir, "specs/design/capabilities/claims/processes/handle-claim.bpmn");
const design = (dir) => path.join(dir, "specs/design/capabilities/claims/design.json");
const edit = (file, a, b) => fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(a, b));
const editJson = (file, fn) => { const d = JSON.parse(fs.readFileSync(file, "utf8")); fn(d); fs.writeFileSync(file, JSON.stringify(d)); };

test("process checks: a process that realizes its executable workflow passes all six", async () => {
  const r = await checks(project());
  for (const id of ["processes-realize-workflows", "processes-deploy", "processes-match-workflows", "processes-reference-design", "processes-complete", "processes-wired"]) assert.equal(r[id]?.status, "passed", `${id}: ${r[id]?.failures}`);
});

test("process checks: each way of breaking it fails the check that says so", async () => {
  const cases = [
    [(d) => edit(bpmn(d), 'candidateGroups="assessor"', 'candidateGroups="manager"'), "processes-reference-design", /manager, which is no role/],
    [(d) => edit(bpmn(d), 'implementation="Claim.verifyCoverage"', 'implementation="Claim.approve"'), "processes-reference-design", /Claim.approve, which Claim's design does not declare/],
    [(d) => edit(bpmn(d), ' default="covered"', ""), "processes-complete", /no condition and no default/],
    [(d) => editJson(design(d), (x) => { delete x.subscriptions["claim-handling-starts"]; }), "processes-wired", /no subscription starts it/],
    [(d) => edit(bpmn(d), 'name="payment-confirmed"', 'name="paid"'), "processes-match-workflows", /its message is named "payment-confirmed"/],
    [(d) => editJson(design(d), (x) => { delete x.processes; }), "processes-realize-workflows", /no capability design's processes realizes it/],
    [(d) => edit(bpmn(d), "<bpmn:process ", "<bpmn:process-broken "), "processes-deploy", /parse|processes/],
  ];
  for (const [breakIt, id, message] of cases) {
    const dir = project();
    breakIt(dir);
    const r = (await checks(dir))[id];
    assert.equal(r.status, "failed", `${id} should fail`);
    assert.match(r.failures.join(" | "), message);
  }
});

test("process checks: mde authorization grants the process engine what its processes do", () => {
  const { file } = deriveAuthorization(path.join(project(), "specs"));
  assert.deepEqual(file.Claim.verifyCoverage, ["processEngine"]);
  assert.ok(file.Claim.read.includes("processEngine"));
  assert.ok(file.roles.processEngine);
});
