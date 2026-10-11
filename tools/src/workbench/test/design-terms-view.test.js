import test from "node:test";
import assert from "node:assert/strict";
import { renderCatalog, renderCapabilityDesign } from "../src/services/design-document.ts";

const catalog = { type: "design-catalog", terms: {
  "optimistic-concurrency": { appliesTo: "entity", description: "Two people cannot overwrite each other.", means: "A version token.", realization: "version-column", parameters: { versionField: "version" }, adds: ["version"], implementedBy: "app/backend/src/shared/concurrency.ts", source: "method" },
  sets: { appliesTo: "operation", description: "The operation fills these values itself.", means: "The operation fills these values itself.", realization: "the design vocabulary", source: "vocabulary" },
}, defaults: {} };

test("catalog view: only the optional Features selected, with what the application chose for each; no implementation or verification", () => {
  const html = renderCatalog(catalog, "{}", new Map([["optimistic-concurrency", ["Order"]]]));
  assert.match(html, /1 optional Features selected\./);
  assert.match(html, /<dt id="feature-optimistic-concurrency"><code>optimistic-concurrency<\/code> <span class="design-term-description">Two people cannot overwrite each other\.<\/span><\/dt>/);
  assert.match(html, /<strong>Realization:<\/strong> version-column/);
  assert.match(html, /<strong>Parameters:<\/strong> versionField: version/);
  assert.match(html, /<strong>Applied by:<\/strong> Order/);
  assert.doesNotMatch(html, /feature-sets/, "the design vocabulary is not an optional Feature");
  assert.doesNotMatch(html, /Implemented by|Verified by|Means:|not verified|does not exist/);
});

test("capability design view: a chip shows what it gives and links to the catalog", () => {
  const design = { type: "capability-design", capability: "sales", entities: { Order: { terms: { "optimistic-concurrency": {} }, operations: { submit: { sets: { fields: "submittedAt" } } } } } };
  const html = renderCapabilityDesign(design, "{}", catalog, "../catalog.json");
  assert.match(html, /<span class="design-term" title="optimistic-concurrency: Two people cannot overwrite each other\."><a href="\.\.\/catalog\.json#feature-optimistic-concurrency">/);
  assert.match(html, /<span class="design-term" title="sets: The operation fills these values itself\."><code>sets<\/code>/, "a design word is shown, not linked");
  assert.match(html, /<th>Features<\/th>/);
});
