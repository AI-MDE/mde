import test from "node:test";
import assert from "node:assert/strict";
import { renderEvidenceDashboard, renderEvidenceBar, evidenceReports, isEvidencePackage, ruleHtml } from "../src/services/evidence-view.ts";
import os from "node:os";
import { evidenceBoard, evidenceRows } from "../../cli/evidence-outline.mjs";

const pkg = {
  type: "evidence-package", producedAt: "2026-10-07T01:00:00.000Z", commit: "3282f83", dirty: false, verdict: "Partial",
  summary: "All checks pass; 1 blocking finding is open.",
  groups: [
    { name: "Build and tests", items: [
      { id: "build", title: "Build", proves: "The application builds from its sources.", status: "passed", detail: "exit 0, 3.0s", report: null, log: "evidence/tests/logs/build.log" },
      { id: "tests", title: "Tests", proves: "The tests pass.", status: "passed", detail: "exit 0, 9.0s", report: "evidence/tests/mde-test.md", log: null },
    ] },
    { name: "Conformance", items: [
      { id: "design", title: "Design", proves: "The designs use known Features.", status: "failed", detail: "1 problem", report: "evidence/checks/design.md", log: null },
      { id: "architecture", title: "Architecture audit", proves: "A second agent judged the architecture.", status: "missing", detail: "Not audited", report: null, log: null },
    ] },
  ],
  findings: { file: "work/current/findings.md", exists: true, open: [{ id: "F-002", topic: "Minor", disposition: "Open", blocking: false }, { id: "F-001", topic: "Broken save", disposition: "Open", blocking: true }], closed: 2 },
};
const link = (p) => `../${p}`;

// The outline of a Guided Goal over the whole application, at no recorded stage, with no user
// interface: what must be proven, by Target, before any run (evidence-outline.mjs).
const outline = {
  goal: { title: "x", strategy: "guided", scope: "whole" },
  strategy: { id: "guided", title: "Guided", targets: "architecture", verification: "delayed" },
  stage: null, fallback: false,
  // The Evidence rows each Target owns, from the Method (its `## Evidence` tables, compiled into the catalogue).
  rows: evidenceRows(os.tmpdir()),
  facts: { ui: false, database: true, backend: true, integration: false, deployment: false },
  targets: [
    { id: "run-app", title: "Run the application", stage: "skeleton", state: "due", why: null },
    { id: "application-design", title: "Application design", stage: "design", state: "due", why: null },
    { id: "architecture", title: "Architecture", stage: "architecture", state: "due", why: null },
    { id: "testing", title: "Testing", stage: "testing", state: "due", why: null },
    { id: "persistence", title: "Persistence", stage: "backend", state: "later", why: "its stage (backend) is not reached" },
    { id: "deployment", title: "Deployment", stage: "release", state: "not-kept", why: "needs deployment" },
  ],
};
const scope = { scope: "whole", strategy: "Guided", stage: null, fallback: false };

test("evidence dashboard: the outline by Target, each box filled from the latest result, pending, or later; the open findings", () => {
  const board = evidenceBoard(outline, pkg);
  const html = renderEvidenceDashboard(board, scope, pkg, null, link, "<h1>Evidence</h1>");
  assert.match(html, /<header class="evidence-verdict evidence-verdict-failed">\s*<h1>Evidence: Failed<\/h1>/, "the verdict covers the boxes that are due");
  assert.match(html, /The whole application, under the Guided Strategy/);
  assert.match(html, /<h2>Run the application<\/h2><div class="evidence-cards"><div class="evidence-card evidence-passed[^"]*" data-evidence-item="build">/, "a box per measured item, under its Target");
  assert.match(html, /<div class="evidence-card evidence-failed" data-evidence-item="design">/, "a card is plain text: selectable");
  assert.match(html, /<a class="evidence-card-title" href="\.\.\/evidence\/checks\/design\.md">Design<\/a>/, "its title opens the report");
  assert.match(html, /<div class="evidence-card evidence-pending evidence-card-noreport" data-evidence-item="api-tested">[\s\S]*?Pending verification/, "a box no run has measured is pending");
  assert.match(html, /<h2>Persistence <span class="evidence-muted">later: the backend stage<\/span><\/h2>[\s\S]*?evidence-later evidence-card-noreport" data-evidence-item="schema"/, "a Target whose stage is not reached is later");
  assert.match(html, /Not kept for this Goal: Deployment \(needs deployment\)/);
  assert.doesNotMatch(html, /data-evidence-item="pages-built"/, "boxes that need a user interface are not shown without one");
  assert.match(html, /<li><strong class="evidence-blocking">Blocking<\/strong> <a href="\.\.\/work\/current\/findings\.md#f-001">F-001<\/a> Broken save/, "blocking first");
  assert.match(html, /2 more resolved or accepted\./);
  assert.match(html, /<input type="checkbox" data-evidence-raw-toggle>/);
  assert.match(html, /<summary>The package as Markdown \(README\.md\)<\/summary><div class="evidence-readme"><h1>Evidence<\/h1><\/div>/);
  assert.doesNotMatch(html, /evidence-stale/);
  assert.match(renderEvidenceDashboard(board, scope, pkg, { reason: "It was produced for commit 3282f83; the project is now at 9f0e1d2." }, link, ""), /<p class="evidence-stale" role="status">⚠️ <strong>This evidence may be out of date\.<\/strong> It was produced for commit 3282f83; the project is now at 9f0e1d2\./);
});

test("evidence dashboard before any run: the outline is there, every box pending", () => {
  const board = evidenceBoard(outline, null);
  const html = renderEvidenceDashboard(board, scope, null, null, link, "");
  assert.match(html, /<header class="evidence-verdict evidence-verdict-pending">\s*<h1>Evidence: Pending<\/h1>/);
  assert.match(html, /Not measured yet: run <code>mde verify<\/code>/);
  assert.match(html, /data-evidence-item="build">[\s\S]*?Pending verification/);
  assert.match(html, /Shown once <code>mde verify<\/code> has run\./);
});

test("evidence board: each Check a claim (measured by its row, proven by @check scenarios, not applicable, waived, not run); waived boxes", () => {
  const checks = [
    { id: "readable-test-data.1", feature: "readable-test-data", text: "Is every step a phrase (`mde verify`, Tests row)?", needs: [], measures: ["Tests"] },
    { id: "readable-test-data.4", feature: "readable-test-data", text: "With a database: is storage checked (`mde verify`, Schema row)?", needs: ["database"], measures: ["Schema"] },
    { id: "test-scenarios.1", feature: "test-scenarios", text: "Are scenarios derived from the requirements?", needs: [], measures: [] },
    { id: "test-scenarios.2", feature: "test-scenarios", text: "Does each rule have both cases?", needs: [], measures: [] },
    { id: "gherkin-traceability.1", feature: "gherkin-traceability", text: "Are scenarios traced?", needs: [], measures: [] },
    { id: "end-to-end-tests.1", feature: "end-to-end-tests", text: "Is every page operation performed (`mde verify`, Operations tested through pages: every operation)?", needs: [], measures: ["Operations tested through pages"] },
  ];
  const withChecks = {
    ...outline,
    facts: { ...outline.facts, database: false }, // no database: a Check that needs one is not applicable
    targets: outline.targets.map((t) => (t.id === "testing" ? { ...t, checks } : t.id === "run-app" ? { ...t, checks: [checks[2]] } : t)),
    waived: { items: new Map([["api-tested", { reason: "the API comes next slice" }]]), checks: new Map([["gherkin-traceability.1", { reason: "tags added later" }]]) },
    checkScenarios: new Map([["test-scenarios.2", [{ file: "app/tests/rules.feature", line: 4, name: "both cases", status: "failed" }]]]),
  };
  const passing = { ...pkg, groups: [{ name: "Build and tests", items: [pkg.groups[0].items[0], { ...pkg.groups[0].items[1], status: "passed" }] }] };
  const board = evidenceBoard(withChecks, passing);
  const testing = board.targets.find((t) => t.id === "testing");
  const state = Object.fromEntries(board.targets.flatMap((t) => t.claims).map((c) => [c.id, c.state]));
  assert.deepEqual(state, {
    "test-scenarios.1": "not-run", // under run-app, the first kept Target listing it; once
    "readable-test-data.1": "passed", // measured by the Tests row
    "readable-test-data.4": "not-applicable", // the application has no database (facts)
    "test-scenarios.2": "failed", // its @check scenario failed
    "gherkin-traceability.1": "waived",
    "end-to-end-tests.1": "not-run", // the row it names is not on this board (no user interface): nothing proves it
  });
  assert.equal(testing.claims.find((c) => c.id === "readable-test-data.4").why, "needs database");
  assert.equal(testing.boxes.find((b) => b.id === "api-tested").state, "waived", "a box the user waived, not passed");
  assert.equal(board.verdict, "Failed", "a failed Check fails the Evidence");
  assert.deepEqual(board.claimsFailed.map((c) => c.id), ["test-scenarios.2"]);
  assert.deepEqual(board.counts.checks, { due: 6, passed: 1, failed: 1, notRun: 2, waived: 1, notApplicable: 1 });
  const html = renderEvidenceDashboard(board, scope, passing, null, link, "");
  assert.match(html, /<details class="evidence-claims" open><summary>Checks: ✅ 1 passed · ❌ 1 failed · ⏳ 1 not run · 🤝 1 waived · ◻️ 1 not applicable<\/summary>/, "a Target's Checks, tallied; open when one failed");
  assert.match(html, /data-evidence-check="test-scenarios\.2"><td title="Failed">❌<\/td>[\s\S]*?<a href="\.\.\/app\/tests\/rules\.feature" title="both cases">rules\.feature:4<\/a>/, "the witness of a scenario-proven Check");
  assert.match(html, /data-evidence-check="readable-test-data\.1">[\s\S]*?<td class="evidence-claim-witness"><a href="\.\.\/evidence\/tests\/mde-test\.md">Tests<\/a><\/td>/, "the witness of a measured Check is its row");
  assert.match(html, /data-evidence-check="readable-test-data\.4"><td title="Not applicable">◻️<\/td>[\s\S]*?needs database/);
  assert.match(html, /data-evidence-item="api-tested">[\s\S]*?Waived: the API comes next slice/);
  assert.match(html, /<strong>Checks failed:<\/strong> test-scenarios\.2<\/p><p class="evidence-summary-line"><strong>Checks not run:<\/strong> 2<\/p>/, "one labeled line each");
});

test("evidence bar: on a report the package links, which one it is, previous, next, and back", () => {
  assert.deepEqual(evidenceReports(pkg).map((i) => i.id), ["tests", "design"]);
  const bar = renderEvidenceBar(pkg, "evidence/checks/design.md", link, "../evidence/README.md");
  assert.match(bar, /<nav class="evidence-bar" aria-label="Evidence" data-annotations-ui>/);
  assert.match(bar, /<a class="evidence-bar-home" href="\.\.\/evidence\/README\.md"/);
  assert.match(bar, /<span title="Failed">❌<\/span> Design/);
  assert.match(bar, /<a class="evidence-bar-step" href="\.\.\/evidence\/tests\/mde-test\.md" title="Previous: Tests" aria-label="Previous">‹<\/a><span class="evidence-bar-count">2 of 2<\/span><span class="evidence-bar-step is-disabled" aria-hidden="true">›<\/span>/);
  assert.equal(renderEvidenceBar(pkg, "specs/requirements/domain.md", link, ""), null, "any other page has no bar");
});

test("evidence board: a Check is proven by its promise id; the retired positional @check alias proves nothing", () => {
  const checks = [{ id: "end-to-end-tests/use-cases-walked", alias: "end-to-end-tests.3", feature: "end-to-end-tests", text: "Is every use case walked?", needs: [], measures: [] }];
  const withAlias = { ...outline, targets: outline.targets.map((t) => (t.id === "testing" ? { ...t, checks } : t)), waived: { items: new Map(), checks: new Map() },
    checkScenarios: new Map([["end-to-end-tests.3", [{ file: "app/tests/e2e.feature", line: 3, name: "walked", status: "passed" }]]]) };
  const claim = evidenceBoard(withAlias, pkg).targets.find((t) => t.id === "testing").claims[0];
  assert.deepEqual([claim.id, claim.state], ["end-to-end-tests/use-cases-walked", "not-run"]);
  withAlias.checkScenarios = new Map([["end-to-end-tests/use-cases-walked", [{ file: "app/tests/e2e.feature", line: 3, name: "walked", status: "passed" }]]]);
  assert.equal(evidenceBoard(withAlias, pkg).targets.find((t) => t.id === "testing").claims[0].state, "passed");
});

test("evidence outline: a Target the architecture chooses declares its needs, before any code exists", async () => {
  const { evidenceOutline } = await import("../../cli/evidence-outline.mjs");
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-declared-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  // No app/ yet: no migrations folder. The architecture still chooses a database.
  w("specs/architecture/overview.md", "---\ntype: architecture\nstack: nest-carbon\ntargets: [persistence-design, persistence]\n---\n");
  w("work/goal.md", "---\ntype: goal\ntitle: G\nstrategy: guided\nscope: whole\ntargets: [persistence-design, persistence]\n---\n");
  const o = evidenceOutline(root, {});
  assert.equal(o.facts.database, true);
  assert.deepEqual(o.targets.map((t) => [t.id, t.state]), [["persistence-design", "due"], ["persistence", "due"]]);
  assert.ok(evidenceBoard(o, null).targets.find((t) => t.id === "persistence").boxes.some((b) => b.id === "migrations"), "its database boxes are on the page");
});

test("evidence outline: the Goal's recorded Targets are the outline; a Goal left behind by its architecture is out of step", async () => {
  const { evidenceOutline } = await import("../../cli/evidence-outline.mjs");
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-goal-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
  w("specs/architecture/overview.md", "---\ntype: architecture\nstack: nest-carbon\ntargets: [architecture, api, testing, deployment]\n---\n");
  w("work/goal.md", "---\ntype: goal\ntitle: G\nstrategy: guided\nscope: whole\ntargets: [architecture, api, testing]\nleftOut: [deployment]\n---\n");
  let o = evidenceOutline(root, {});
  assert.deepEqual(o.targets.filter((t) => t.state !== "not-kept").map((t) => t.id), ["architecture", "api", "testing"], "the Goal's record, not the derivation");
  // Every architectural Target is on the page: the one the Goal leaves out is named, not part of this strategy.
  assert.deepEqual(o.targets.filter((t) => t.state === "not-kept").map((t) => [t.id, t.why]), [["deployment", "left out by the Goal, not part of this strategy"]]);
  assert.match(renderEvidenceDashboard(evidenceBoard(o, null), { scope: "whole", strategy: "Guided", stage: null, fallback: false, goal: { ...o.goalTargets, file: "work/goal.md" } }, null, null, link, ""), /Not kept for this Goal: [^<]*Deployment \(left out by the Goal, not part of this strategy\)/);
  assert.deepEqual([o.goalTargets.recorded, o.goalTargets.outOfStep], [true, false], "deployment is left out on purpose");
  // The architecture changes: api is dropped, web-ui added. The Goal is reviewed, not silently followed.
  w("specs/architecture/overview.md", "---\ntype: architecture\nstack: nest-carbon\ntargets: [architecture, web-ui, testing, deployment]\n---\n");
  o = evidenceOutline(root, {});
  assert.deepEqual([o.goalTargets.outOfStep, o.goalTargets.extra, o.goalTargets.missing], [true, ["api"], ["web-ui"]]);
  const html = renderEvidenceDashboard(evidenceBoard(o, null), { scope: "whole", strategy: "Guided", stage: null, fallback: false, goal: { ...o.goalTargets, file: "work/goal.md" } }, null, null, link, "");
  assert.match(html, /The Goal is out of step with its Strategy and architecture\.<\/strong> It holds api, which they no longer give\. They give web-ui, which it neither keeps nor leaves out\. Review <a href="\.\.\/work\/goal\.md">the Goal<\/a>/);
  // A Goal written before the architecture: pending, and the Targets come from the Strategy and the architecture.
  w("work/goal.md", "---\ntype: goal\ntitle: G\nstrategy: guided\nscope: whole\ntargets: pending\n---\n");
  o = evidenceOutline(root, {});
  assert.deepEqual([o.goalTargets.pending, o.goalTargets.outOfStep, o.targets.map((t) => t.id)], [true, false, ["architecture", "web-ui", "testing", "deployment"]]);
});

test("evidence board: every Target is audited, not only the architecture; its Audit report pending until written", () => {
  const board = evidenceBoard(outline, pkg);
  const box = (target, id) => board.targets.find((t) => t.id === target).boxes.find((b) => b.id === id);
  assert.equal(box("application-design", "audit-application-design")?.state, "pending");
  assert.match(box("run-app", "audit-run-app").title, /: Run the application$/);
  assert.equal(box("architecture", "audit-architecture"), undefined, "the architecture's audit is the Architecture Audit, its own row");
  const audited = { ...pkg, groups: [...pkg.groups, { name: "Audit", items: [{ id: "audit-run-app", title: "Audit report: run-app", proves: "", status: "passed", detail: "4 genuine · 0 fake · 0 not exercised", report: "evidence/audit/run-app.md", log: null }] }] };
  assert.equal(evidenceBoard(outline, audited).targets.find((t) => t.id === "run-app").boxes.filter((b) => b.id === "audit-run-app").map((b) => b.state).join(), "passed", "once written, the report fills it, once");
});

test("evidence dashboard: the audit, summed, under the verdict; not audited yet says how", async () => {
  const fs = await import("node:fs"), path = await import("node:path");
  const { auditSummary } = await import("../../cli/evidence-facts.mjs");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-audit-sum-"));
  fs.mkdirSync(path.join(root, "evidence", "audit"), { recursive: true });
  fs.writeFileSync(path.join(root, "evidence", "audit", "api.md"), "# Audit — api\n\n| concern | verdict | witness | severity | fix |\n|---|---|---|---|---|\n| Endpoint contracts | fake | 404 on /contacts | high | Route every operation |\n| Errors | genuine | 409 seen | low | — |\n\n1 genuine · 1 fake · 0 not-exercised\n");
  fs.writeFileSync(path.join(root, "evidence", "audit", "architecture.md"), "# Architecture audit\n\n| concern | verdict | witness | severity | fix |\n|---|---|---|---|---|\n| Layering | fake | one route file | medium | Split by capability |\n\n0 genuine · 1 fake · 0 not-exercised\n");
  const audit = auditSummary(root, {});
  assert.deepEqual([audit.genuine, audit.fake, audit.notExercised, audit.reports.length], [1, 2, 0, 2], "the Architecture Audit is summed with the others");
  assert.deepEqual(audit.fakes.map((f) => `${f.severity} ${f.target} ${f.concern}`), ["high api Endpoint contracts", "medium architecture Layering"], "most severe first");
  const withAudit = { ...pkg, audit: { ...audit, reports: audit.reports.map((r) => ({ ...r, file: `evidence/audit/${r.target}.md` })), fakes: audit.fakes.map((f) => ({ ...f, file: `evidence/audit/${f.target}.md` })) } };
  const html = renderEvidenceDashboard(evidenceBoard(outline, withAudit), scope, withAudit, null, link, "");
  assert.match(html, /<h2>Audit<\/h2>\s*<p><strong>1 genuine · 2 fake · 0 not exercised<\/strong>/);
  assert.match(html, /<li><strong>high<\/strong> · <a href="\.\.\/evidence\/audit\/api\.md">api<\/a>: Endpoint contracts/);
  assert.match(renderEvidenceDashboard(evidenceBoard(outline, pkg), scope, pkg, null, link, ""), /Not audited yet: say <code>mde audit<\/code>/);
});

test("evidence not written by mde verify: a malformed package is not taken; a refused one shows none of its results", () => {
  assert.equal(isEvidencePackage({ type: "evidence-package", groups: [{ name: "x", items: [] }], findings: { exists: true } }), false, "findings without an open list");
  assert.equal(isEvidencePackage({ type: "evidence-package", groups: [{ name: "x" }] }), false, "a group without items");
  const board = evidenceBoard(outline, null);
  const html = renderEvidenceDashboard(board, scope, null, { reason: "It carries no fingerprint from mde verify.", rejected: true }, link, "");
  assert.match(html, /This evidence was not written by <code>mde verify<\/code>, so its results are not shown\./);
  assert.match(html, /<header class="evidence-verdict evidence-verdict-pending">/, "nothing measured, as far as the board knows");
});

test("a card's rule shows the Method's inline Markdown as text: a link's words, code as code", () => {
  assert.equal(ruleHtml("Every Spec is as the [OKF profile](../../metamodel/okf.md) requires, in `specs/` <b>"),
    "Every Spec is as the OKF profile requires, in <code>specs/</code> &lt;b&gt;");
});

test("evidence board: a Check whose rows are not on the board (a later Target's, or none) is shown by its own result", () => {
  const outline = {
    targets: [{ id: "business-requirements", state: "due", checks: [
      { id: "f/measures-a-later-row", feature: "f", text: "A", needs: [], measures: ["Use cases"] },
      { id: "f/not-met", feature: "f", text: "B", needs: [], measures: [] },
      { id: "f/no-result", feature: "f", text: "C", needs: [], measures: [] },
    ] }],
    rows: new Map(), facts: {}, strategy: {},
    checkResults: new Map([["f/measures-a-later-row", { status: "passed", detail: "2 use cases" }], ["f/not-met", { status: "not-applicable", failures: ["not applicable: the application has executable workflows"] }]]),
  };
  const board = evidenceBoard(outline, { groups: [] });
  const state = Object.fromEntries(board.targets[0].claims.map((c) => [c.id, c.state]));
  assert.deepEqual(state, { "f/measures-a-later-row": "passed", "f/not-met": "not-applicable", "f/no-result": "not-run" });
  assert.deepEqual(board.claimsNotRun.map((c) => c.id), ["f/no-result"]);
});

test("evidence board: a Check reads the row of its own Target when several Targets have a row of that title (OKF compliance)", () => {
  const rows = new Map([
    ["okf-requirements", { id: "okf-requirements", title: "OKF compliance", target: "business-requirements" }],
    ["okf-architecture", { id: "okf-architecture", title: "OKF compliance", target: "architecture" }],
  ]);
  const outline = { targets: [
    { id: "architecture", state: "due", checks: [{ id: "okf-compliance/okf-architecture", feature: "okf-compliance", text: "A", needs: [], measures: ["OKF compliance"] }] },
    { id: "business-requirements", state: "due", checks: [] },
  ], rows, facts: {}, strategy: {} };
  const board = evidenceBoard(outline, { groups: [{ items: [{ id: "okf-architecture", status: "passed" }] }] });
  assert.equal(board.targets[0].claims[0].state, "passed");
});

test("evidence board: a Check takes its own result over another Target's row of the title it names (use-cases-real and the design's Use cases)", () => {
  const rows = new Map([["use-cases", { id: "use-cases", title: "Use cases", target: "application-design" }]]);
  const outline = { targets: [
    { id: "business-requirements", state: "due", checks: [
      { id: "business-requirements-use-case/use-cases-real", feature: "business-requirements-use-case", text: "A", needs: [], measures: ["Use cases"] },
      { id: "f/no-result", feature: "f", text: "B", needs: [], measures: ["Use cases"] },
    ] },
    { id: "application-design", state: "due", checks: [] },
  ], rows, facts: {}, strategy: {},
  checkResults: new Map([["business-requirements-use-case/use-cases-real", { status: "passed", detail: "6 use cases" }]]) };
  const board = evidenceBoard(outline, { groups: [{ items: [{ id: "use-cases", status: "failed", detail: "there is no specs/design/authorization.json" }] }] });
  const state = Object.fromEntries(board.targets[0].claims.map((c) => [c.id, c.state]));
  assert.deepEqual(state, { "business-requirements-use-case/use-cases-real": "passed", "f/no-result": "failed" });
});
