// GFM pipe-table support in the custom markdown renderer (public/workbench/markdown.js). Added
// because requirements.md's own entity/rule authoring format mandates pipe tables (Attributes,
// Features, Source columns), and the renderer previously had no table support at all — every
// entity spec's tables rendered as unrendered "| a | b |" paragraph text.
import test from "node:test";
import assert from "node:assert/strict";
import { markdownToHtml } from "../public/workbench/markdown.js";

function tableCount(html) { return (html.match(/<table>/g) || []).length; }

test("a basic pipe table renders as a real <table>", () => {
  const html = markdownToHtml("| A | B |\n|---|---|\n| 1 | 2 |\n");
  assert.equal(tableCount(html), 1);
  assert.match(html, /<thead><tr><th>A<\/th><th>B<\/th><\/tr><\/thead>/);
  assert.match(html, /<tbody><tr><td>1<\/td><td>2<\/td><\/tr><\/tbody>/);
});

test("leading/trailing pipes are optional", () => {
  const html = markdownToHtml("A | B\n---|---\n1 | 2\n");
  assert.equal(tableCount(html), 1);
  assert.match(html, /<th>A<\/th><th>B<\/th>/);
});

test("column alignment from the delimiter row becomes inline text-align", () => {
  const html = markdownToHtml("| L | C | R |\n|:---|:---:|---:|\n| a | b | c |\n");
  assert.match(html, /<th style="text-align:left">L<\/th>/);
  assert.match(html, /<th style="text-align:center">C<\/th>/);
  assert.match(html, /<th style="text-align:right">R<\/th>/);
});

test("an escaped pipe inside a cell is a literal character, not a column break", () => {
  const html = markdownToHtml("| Desc |\n|---|\n| yes \\| no |\n");
  assert.match(html, /<td>yes \| no<\/td>/);
});

test("cell content still gets inline formatting (bold, code, links) and HTML-escaping", () => {
  const html = markdownToHtml("| Name | Note |\n|---|---|\n| **bold** | `code` and [link](http://x) & <danger> |\n");
  assert.match(html, /<td><strong>bold<\/strong><\/td>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<a href="http:\/\/x">link<\/a>/);
  assert.match(html, /&amp;/);
  assert.match(html, /&lt;danger&gt;/);
});

test("a ragged table (rows with fewer/more cells than the header) pads/truncates instead of throwing", () => {
  const html = markdownToHtml("| A | B | C |\n|---|---|---|\n| 1 | 2 |\n| 3 | 4 | 5 | 6 |\n");
  assert.match(html, /<tr><td>1<\/td><td>2<\/td><td><\/td><\/tr>/);
  assert.match(html, /<tr><td>3<\/td><td>4<\/td><td>5<\/td><\/tr>/);
});

test("CRLF line endings still parse as a table", () => {
  const html = markdownToHtml("| A | B |\r\n|---|---|\r\n| 1 | 2 |\r\n");
  assert.equal(tableCount(html), 1);
});

test("a line just mentioning '|' with no delimiter row after it is an ordinary paragraph", () => {
  const html = markdownToHtml("This uses a | character but is not a table.\n\nNext paragraph.\n");
  assert.equal(tableCount(html), 0);
  assert.match(html, /<p>This uses a \| character but is not a table\.<\/p>/);
});

test("a paragraph immediately after a table is not absorbed into it", () => {
  const html = markdownToHtml("| A |\n|---|\n| 1 |\nAfter the table.\n");
  assert.equal(tableCount(html), 1);
  assert.match(html, /<\/table>\n<p>After the table\.<\/p>/);
});

// The actual bug this fix addresses: a hand-authored spec left a blank line between two rows of
// the same table (see the real specs/requirements/entities/*.md files this renders in practice).
// GFM normally ends a table at a blank line — tolerate exactly this one common authoring slip
// instead of splitting the table and leaving a trailing row as broken "| a | b |" text.
test("a stray blank line between two rows of the same table does not split it", () => {
  const html = markdownToHtml("| A | B |\n|---|---|\n| 1 | 2 |\n\n| 3 | 4 |\n");
  assert.equal(tableCount(html), 1);
  assert.match(html, /<tr><td>1<\/td><td>2<\/td><\/tr><tr><td>3<\/td><td>4<\/td><\/tr>/);
});

test("a blank line followed by a real paragraph still correctly ends the table", () => {
  const html = markdownToHtml("| A | B |\n|---|---|\n| 1 | 2 |\n\nThis is a real paragraph, not a table row.\n");
  assert.equal(tableCount(html), 1);
  assert.match(html, /<p>This is a real paragraph, not a table row\.<\/p>/);
});

test("a blank line followed by a line with a different column count ends the table, not merges it", () => {
  const html = markdownToHtml("| A | B |\n|---|---|\n| 1 | 2 |\n\n| 3 |\n");
  assert.equal(tableCount(html), 1);
  assert.match(html, /<p>\| 3 \|<\/p>/);
});

test("a blank line followed by a genuinely separate table (different shape) stays a separate table", () => {
  const html = markdownToHtml("| A | B |\n|---|---|\n| 1 | 2 |\n\n| C | D | E |\n|---|---|---|\n| x | y | z |\n");
  assert.equal(tableCount(html), 2);
  assert.match(html, /<th>C<\/th><th>D<\/th><th>E<\/th>/);
});

test("a real entity spec with a mid-table blank line renders both its tables fully (regression case)", () => {
  const source = [
    "| Attribute | Type | Required | Description | Source |",
    "|---|---|---|---|---|",
    "| id | identifier | yes | Stable id. | inferred |",
    "| employee | reference | yes | Owning employee. | inferred |",
    "",
    "| proficiency | integer | yes | 1 to 5. | inferred |",
    "",
    "## Relationships",
    "",
    "| Relationship | Entity |",
    "|---|---|",
    "| employee | Employee |",
  ].join("\n");
  const html = markdownToHtml(source);
  assert.equal(tableCount(html), 2);
  assert.match(html, /<td>proficiency<\/td>/);
  assert.doesNotMatch(html, /<p>\|[^<]*proficiency/, "proficiency row must not leak out as raw pipe text");
  assert.match(html, /<h3 id="relationships">Relationships<\/h3>/);
});
