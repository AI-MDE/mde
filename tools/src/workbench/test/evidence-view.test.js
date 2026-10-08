import test from "node:test";
import assert from "node:assert/strict";
import { renderEvidenceDashboard, renderEvidenceBar, evidenceReports } from "../src/services/evidence-view.ts";
import { evidenceBoard } from "../../cli/evidence-outline.mjs";

const pkg = {
  type: "evidence-package", producedAt: "2026-10-07T01:00:00.000Z", commit: "3282f83", dirty: false, verdict: "Partial",
  summary: "All checks pass; 1 blocking finding is open.",
  groups: [
    { name: "Build and tests", items: [
      { id: "build", title: "Build", proves: "The application builds from its sources.", status: "passed", detail: "exit 0, 3.0s", report: null, log: "evidence/tests/logs/build.log" },
      { id: "tests", title: "Tests", proves: "The tests pass.", status: "passed", detail: "exit 0, 9.0s", report: "evidence/tests/mde-test.md", log: null },
    ] },
    { name: "Conformance", items: [
      { id: "terms", title: "Design terms", proves: "Every term is verified.", status: "failed", detail: "1 not verified", report: "evidence/checks/terms.md", log: null },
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
  assert.match(html, /<div class="evidence-card evidence-failed" data-evidence-item="terms">/, "a card is plain text: selectable");
  assert.match(html, /<a class="evidence-card-title" href="\.\.\/evidence\/checks\/terms\.md">Design terms<\/a>/, "its title opens the report");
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

test("evidence bar: on a report the package links, which one it is, previous, next, and back", () => {
  assert.deepEqual(evidenceReports(pkg).map((i) => i.id), ["tests", "terms"]);
  const bar = renderEvidenceBar(pkg, "evidence/checks/terms.md", link, "../evidence/README.md");
  assert.match(bar, /<nav class="evidence-bar" aria-label="Evidence" data-annotations-ui>/);
  assert.match(bar, /<a class="evidence-bar-home" href="\.\.\/evidence\/README\.md"/);
  assert.match(bar, /<span title="Failed">❌<\/span> Design terms/);
  assert.match(bar, /<a class="evidence-bar-step" href="\.\.\/evidence\/tests\/mde-test\.md" title="Previous: Tests" aria-label="Previous">‹<\/a><span class="evidence-bar-count">2 of 2<\/span><span class="evidence-bar-step is-disabled" aria-hidden="true">›<\/span>/);
  assert.equal(renderEvidenceBar(pkg, "specs/requirements/domain.md", link, ""), null, "any other page has no bar");
});
