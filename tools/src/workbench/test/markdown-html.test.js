// markdown.js: "> quote" blocks and inline HTML blocks (a README's centered logo, <details>),
// rendered through an allow-list so nothing executable survives.
import test from "node:test";
import assert from "node:assert/strict";
import { markdownToHtml, sanitizeHtml } from "../public/workbench/markdown.js";

test("> lines render as one blockquote whose content is Markdown", () => {
  const html = markdownToHtml("> **Bold** claim\n> - one\n> - two\n\nAfter");
  assert.match(html, /^<blockquote><p><strong>Bold<\/strong> claim<\/p>\n<ul><li>one<\/li><li>two<\/li><\/ul><\/blockquote>/);
  assert.match(html, /<p>After<\/p>$/);
});

test("an HTML block renders as HTML, up to the next blank line", () => {
  const html = markdownToHtml('<p align="center">\n  <img src="docs/logo.png" width="150"/>\n</p>\n\nText');
  assert.match(html, /<p align="center">\s*<img src="docs\/logo\.png" width="150">\s*<\/p>/);
  assert.match(html, /<p>Text<\/p>/);
  assert.match(markdownToHtml("<details>\n<summary>More</summary>\nHidden\n</details>"), /^<details>\n<summary>More<\/summary>\nHidden\n<\/details>$/);
});

test("HTML is sanitized: no handlers, styles, scripts, or javascript: URLs", () => {
  const html = sanitizeHtml('<p onclick="x()" style="color:red"><img src="javascript:alert(1)" onerror="y()"><a href="JaVaScRiPt:go()">x</a><script>bad()</script><iframe src="e"></iframe></p>');
  assert.doesNotMatch(html, /onclick|onerror|style=|<script|<iframe/i);
  assert.match(html, /<img src="#">/);
  assert.match(html, /<a href="#">x<\/a>/);
  assert.match(html, /&lt;script&gt;bad\(\)&lt;\/script&gt;/, "a tag outside the allow-list is shown as text");
  assert.match(sanitizeHtml('<a href="https://example.com">x</a>'), /<a href="https:\/\/example\.com" target="_blank" rel="noopener">/);
  assert.match(sanitizeHtml('<img src="data:image/png;base64,AAAA">'), /src="data:image\/png;base64,AAAA"/, "inline raster images are allowed");
  assert.match(sanitizeHtml('<img src="data:image/svg+xml;base64,PHN2Zz4=">'), /src="#"/, "SVG data URLs are not");
  assert.doesNotMatch(sanitizeHtml('<img src="data:image/svg+xml,<svg onload=x>">'), /<img|<svg/, "markup inside an attribute never becomes a tag");
});

test("a line starting with an unknown <tag> stays an ordinary, readable paragraph", () => {
  assert.equal(markdownToHtml("<entity-name> is the entity's name"), "<p>&lt;entity-name&gt; is the entity's name</p>");
});

test("badge images render as images", () => {
  assert.equal(markdownToHtml("![Status](https://img.shields.io/badge/status-active-2ea44f)"), '<p><img src="https://img.shields.io/badge/status-active-2ea44f" alt="Status"></p>');
});

test("frontmatter: everything but type, title and id is shown, nested and list values included", () => {
  const html = markdownToHtml("---\ntype: goal\ntitle: G\nid: g\nname: Goal one\nstrategy: guided\nscope:\n  capabilities: [sales]\ntargets:\n  - api\n  - web-ui\n---\n\n# Goal\n");
  assert.match(html, /<dl class="doc-frontmatter"><dt>name<\/dt><dd>Goal one<\/dd><dt>strategy<\/dt><dd>guided<\/dd><dt>scope<\/dt><dd>capabilities: \[sales\]<\/dd><dt>targets<\/dt><dd>api, web-ui<\/dd><\/dl>/);
  assert.doesNotMatch(html, /<dt>(type|title|id)<\/dt>/);
  assert.doesNotMatch(markdownToHtml("---\ntype: goal\ntitle: G\n---\n\n# Goal\n"), /doc-frontmatter/, "nothing beyond the header: no box");
});
