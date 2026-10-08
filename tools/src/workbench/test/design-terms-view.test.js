import test from "node:test";
import assert from "node:assert/strict";
import { renderCatalog, renderCapabilityDesign } from "../src/services/design-document.ts";

const catalog = { type: "design-catalog", terms: {
  "concurrency.version": { appliesTo: "entity", description: "Two people cannot overwrite each other.", means: "A version token.", realization: "r", implementedBy: "app/backend/src/engine/terms/concurrency.ts" },
  guard: { appliesTo: "operation", means: "A business check.", realization: "r" },
}, defaults: {} };
const states = new Map([
  ["concurrency.version", { implemented: true, verified: "passed", problems: [], appliedBy: ["Order"], scenarios: [{ file: "app/tests/features/orders.feature", line: 12, name: "A stale version is refused", status: "passed" }] }],
  ["guard", { implemented: false, verified: "none", problems: ["no description", "no implementedBy", "no scenario tagged @term:guard"], appliedBy: ["Order.submit"], scenarios: [] }],
]);

test("catalog view: each term shows what it gives, its problems, and the scenarios that verify it", () => {
  const html = renderCatalog(catalog, "{}", new Map([["concurrency.version", ["Order"]]]), states, (p) => `../../${p}`);
  assert.match(html, /<p class="design-term-summary design-term-summary-open">2 Features applied: 1 described, implemented and verified; <strong>1 not yet<\/strong>: <a href="#term-guard"><code>guard<\/code><\/a>\.<\/p>/);
  assert.match(html, /<p class="design-term-description">Two people cannot overwrite each other\.<\/p>/);
  assert.match(html, /<span class="design-badge design-verified-passed">verified<\/span>/);
  assert.match(html, /<li>✅ <a href="\.\.\/\.\.\/app\/tests\/features\/orders\.feature#scenario-12">A stale version is refused<\/a>/);
  assert.match(html, /<dt id="term-guard" class="design-term-has-problems">/);
  assert.match(html, /<ul class="design-problems"><li>no description<\/li><li>no implementedBy<\/li>/);
  assert.match(html, /<em>no scenario tagged <code>@feature:guard\/&lt;promise&gt;<\/code><\/em>/);
});

test("capability design view: a term chip shows what it gives and its state, and links to the catalog", () => {
  const design = { type: "capability-design", capability: "sales", entities: { Order: { terms: { "concurrency.version": {} }, operations: { submit: { guard: { rule: "has a line" } } } } } };
  const html = renderCapabilityDesign(design, "{}", catalog, "../catalog.json", states);
  assert.match(html, /<span class="design-term design-term-ok" title="concurrency\.version: Two people cannot overwrite each other\.\nverified"><a href="\.\.\/catalog\.json#term-concurrency-version">/);
  assert.match(html, /<span class="design-term design-term-open" title="guard: A business check\.\nnot verified · no description; no implementedBy; no scenario tagged @term:guard">/);
});
