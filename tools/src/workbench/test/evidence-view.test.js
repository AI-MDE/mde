import test from "node:test";
import assert from "node:assert/strict";
import { renderEvidenceDashboard, renderEvidenceBar, evidenceReports } from "../src/services/evidence-view.ts";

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

test("evidence dashboard: the verdict, a card per item by group with what it proves, and the open findings", () => {
  const html = renderEvidenceDashboard(pkg, null, link, "<h1>Evidence</h1>");
  assert.match(html, /<header class="evidence-verdict evidence-verdict-partial">\s*<h1>Evidence: Partial<\/h1>/);
  assert.match(html, /commit <code>3282f83<\/code> · ✅ 2 passed · ❌ 1 failed · ➖ 1 missing/);
  assert.match(html, /<h2>Build and tests<\/h2><div class="evidence-cards">/);
  assert.match(html, /<div class="evidence-card evidence-failed" data-evidence-item="terms">/, "a card is plain text: selectable");
  assert.match(html, /<a class="evidence-card-title" href="\.\.\/evidence\/checks\/terms\.md">Design terms<\/a>/, "its title opens the report");
  assert.match(html, /<a class="evidence-card-open" href="\.\.\/evidence\/checks\/terms\.md">Open report ›<\/a>/);
  assert.match(html, /<div class="evidence-card evidence-missing evidence-card-noreport" data-evidence-item="architecture">/);
  assert.match(html, /<span class="evidence-card-proves">Every term is verified\.<\/span>/);
  assert.match(html, /<li><strong class="evidence-blocking">Blocking<\/strong> <a href="\.\.\/work\/current\/findings\.md#f-001">F-001<\/a> Broken save/, "blocking first");
  assert.match(html, /2 more resolved or accepted\./);
  assert.match(html, /<input type="checkbox" data-evidence-raw-toggle>/);
  assert.match(html, /<summary>The package as Markdown \(README\.md\)<\/summary><div class="evidence-readme"><h1>Evidence<\/h1><\/div>/);
  assert.doesNotMatch(html, /evidence-stale/);
  assert.match(renderEvidenceDashboard(pkg, { reason: "It was produced for commit 3282f83; the project is now at 9f0e1d2." }, link, ""), /<p class="evidence-stale" role="status">⚠️ <strong>This evidence may be out of date\.<\/strong> It was produced for commit 3282f83; the project is now at 9f0e1d2\./);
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
