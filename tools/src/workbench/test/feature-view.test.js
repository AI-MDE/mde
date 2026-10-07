import test from "node:test";
import assert from "node:assert/strict";
import { parseFeature, renderFeature, resultsFromCucumber } from "../src/services/feature-view.ts";
import { vocabularyMatcher } from "../../cli/ui-check.mjs";

const FEATURE = `@sales
Feature: Selling equipment
  Sales are recorded and put into effect.

  Background:
    Given these Customer exist:
      | name | address |
      | Apex |         |

  @sell-or-lease-equipment
  Scenario: A sale is activated
    When salesAdmin "Sasha" activates EquipmentTransaction "Sale 1"
    Then it succeeds
    And EquipmentTransaction "Sale 1" is "Active"

  @sell-or-lease-equipment @rule:the-agreement-is-draft
  Scenario: Terms are frozen
    When the sales admin edits the terms
    Then it is rejected with "RULE_VIOLATION"
`;

const vocabulary = { steps: {
  "records.exist": { keyword: "Given", pattern: "these {Entity} exist:" },
  "operation.run": { keyword: "When", pattern: "{role} {who} {operation}s {Entity} {label}" },
  "outcome.succeeds": { keyword: "Then", pattern: "it succeeds" },
  "outcome.rejected": { keyword: "Then", pattern: "it is rejected with {code}" },
  "record.state": { keyword: "Then", pattern: "{Entity} {label} is {state}" },
} };

test("feature view: parses the feature, background, scenarios, tags, steps (And resolved) and tables", () => {
  const f = parseFeature(FEATURE);
  assert.equal(f.name, "Selling equipment");
  assert.deepEqual(f.tags, ["@sales"]);
  assert.deepEqual(f.description, ["Sales are recorded and put into effect."]);
  assert.deepEqual(f.background.steps[0].table, [["name", "address"], ["Apex", ""]]);
  assert.equal(f.scenarios.length, 2);
  assert.deepEqual(f.scenarios[1].tags, ["@sell-or-lease-equipment", "@rule:the-agreement-is-draft"]);
  const and = f.scenarios[0].steps[2];
  assert.equal(and.keyword, "And");
  assert.equal(and.resolved, "Then");
  assert.equal(f.scenarios[0].line, 11);
});

test("feature view: steps are checked against the vocabulary; tags link; quoted values are picked out", () => {
  const html = renderFeature(FEATURE, { phraseOf: vocabularyMatcher(vocabulary), tagLink: (t) => (t === "sell-or-lease-equipment" ? "../uc/sell.md" : null) });
  assert.match(html, /<li class="feature-step feature-unknown"[^>]*><span class="feature-keyword">When<\/span> the sales admin edits the terms <span class="feature-flag"/);
  assert.match(html, /title="Vocabulary phrase operation\.run"/);
  assert.match(html, /1 step is not a vocabulary phrase/);
  assert.match(html, /<a class="feature-tag-link" href="\.\.\/uc\/sell\.md"><span class="feature-tag"/);
  assert.match(html, /<span class="feature-tag feature-tag-rule" title="@rule:the-agreement-is-draft">rule: the agreement is draft<\/span>/);
  assert.match(html, /<span class="feature-value">Sasha<\/span>/);
  assert.match(html, /<table class="feature-table"><thead><tr><th>name<\/th><th>address<\/th>/);
  assert.match(html, /no results yet/);
  assert.match(html, /<details class="json-source"><summary>Feature source<\/summary>/);
});

test("feature view: the last Cucumber results mark each scenario and its failing step", () => {
  const report = [{ uri: "tests\\features\\sales.feature", elements: [
    { type: "background", line: 5, steps: [{ line: 6, result: { status: "passed" } }] },
    { type: "scenario", line: 11, steps: [{ hidden: true, result: { status: "passed" } }, { line: 12, result: { status: "passed" } }, { line: 13, result: { status: "passed" } }, { line: 14, result: { status: "passed" } }] },
    { type: "background", line: 5, steps: [{ line: 6, result: { status: "passed" } }] },
  ] }];
  const at = new Date("2026-10-06T12:00:00Z");
  const results = resultsFromCucumber(report, "C:\\app\\tests\\features\\sales.feature", at);
  assert.equal(results.scenarios.get(11).status, "passed");
  assert.equal(resultsFromCucumber(report, "/app/tests/features/other.feature", at), null, "another file's report is not this one's");

  report[0].elements.push({ type: "scenario", line: 17, steps: [{ line: 18, result: { status: "failed", error_message: "AssertionError: expected RULE_VIOLATION" } }, { line: 19, result: { status: "skipped" } }] });
  const html = renderFeature(FEATURE, { results: resultsFromCucumber(report, "/app/tests/features/sales.feature", at) });
  assert.match(html, /<article class="feature-scenario feature-passed" id="scenario-11">/);
  assert.match(html, /<article class="feature-scenario feature-failed" id="scenario-17">/);
  assert.match(html, /<li class="feature-step feature-failed" data-line="18">.*<pre class="feature-error">AssertionError: expected RULE_VIOLATION<\/pre>/s);
  assert.match(html, /<span class="feature-count feature-failed">1 failed<\/span> <span class="feature-count feature-passed">1 passed<\/span>/);
});

test("feature view: a scenario the report does not have is not run", () => {
  const html = renderFeature(FEATURE, { results: { at: null, scenarios: new Map([[11, { status: "passed", steps: new Map() }]]) } });
  assert.match(html, /<article class="feature-scenario feature-not-run" id="scenario-17">/);
});
