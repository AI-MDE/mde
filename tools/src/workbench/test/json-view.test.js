import test from "node:test";
import assert from "node:assert/strict";
import { renderJsonView } from "../src/services/json-view.ts";

const view = (value) => renderJsonView(value, JSON.stringify(value));

test("json view: an array of records is a table, its columns the records' fields in first-seen order", () => {
  const html = view([{ id: "e1", name: "Ada", tags: ["a", "b"] }, { id: "e2", name: "Bo", manager: "e1" }]);
  assert.match(html, /<table class="json-table"><thead><tr><th>id<\/th><th>name<\/th><th>tags<\/th><th>manager<\/th><\/tr><\/thead>/);
  assert.match(html, /<td><span class="json-chips"><span class="json-chip"><span class="json-string">a<\/span><\/span>/, "a list of plain values is chips");
  assert.match(html, /<td><\/td><td><span class="json-string">e1<\/span><\/td><\/tr>/, "a missing field is an empty cell");
});

test("json view: a map of alike records is a table keyed by the map's keys; a sparse map of plain maps is a grouped table", () => {
  const terms = view({ unique: { appliesTo: "entity", means: "Unique." }, guard: { appliesTo: "operation", means: "A check." } });
  assert.match(terms, /<thead><tr><th><\/th><th>appliesTo<\/th><th>means<\/th><\/tr><\/thead><tbody><tr><th scope="row">unique<\/th>/);
  const grants = view({ $comment: "Generated.", Order: { create: ["clerk"], read: ["clerk", "auditor"] }, Invoice: { approve: ["manager"], pay: ["clerk"] }, Shipment: { track: ["clerk"] } });
  assert.match(grants, /<div class="json-meta"><p><span class="json-key">comment<\/span> <span class="json-string">Generated\.<\/span>/, "$ fields are a note");
  assert.match(grants, /<th scope="rowgroup" rowspan="2">Order<\/th><th scope="row">create<\/th>/);
  assert.match(grants, /<th scope="rowgroup" rowspan="2">Invoice<\/th><th scope="row">approve<\/th>/);
});

test("json view: anything else is a labeled structure; nested parts are blocks, deep ones folded; values are escaped", () => {
  const html = view({ name: "app", private: true, port: 3091, url: "https://example.com", scripts: { start: "node x" }, deep: { a: { b: { c: { d: 1 } } } }, note: "<b>x</b>" });
  assert.match(html, /<dl class="json-object"><dt class="json-key">name<\/dt><dd class=""><span class="json-string">app<\/span><\/dd>/);
  assert.match(html, /<span class="json-bool">yes<\/span>/);
  assert.match(html, /<a href="https:\/\/example\.com" target="_blank" rel="noopener">/);
  assert.match(html, /<dt class="json-key json-key-block">scripts<\/dt><dd class="json-block">/);
  assert.match(html, /<details class="json-fold"><summary>1 fields<\/summary>/, "depth folds");
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>x<\/b>/);
  assert.match(html, /<details class="json-source"><summary>JSON source<\/summary>/);
});

test("json view: records too unlike, or too wide, stay a structure", () => {
  const unlike = view([{ a: 1 }, { b: 2 }, { c: 3 }]);
  assert.doesNotMatch(unlike, /json-table/);
  const wide = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`f${i}`, i]));
  assert.doesNotMatch(view([wide, wide]), /json-table/);
});
