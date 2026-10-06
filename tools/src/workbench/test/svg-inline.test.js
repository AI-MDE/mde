import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sanitizeSvg, isLinkedSvg } from "../src/services/svg-inline.ts";
import { FileService } from "../src/services/FileService.ts";

const LINKED = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="200" height="100">
  <defs><marker id="arrow"><path d="M0,0 L10,5 z"/></marker><style>.t { fill: red; } #arrow { opacity: 1 } .f { marker-end: url(#arrow) }</style></defs>
  <a href="../roles/dispatcher.md"><title>Role: Dispatcher</title><rect class="t" x="0" y="0" width="50" height="20"/><text>Dispatcher</text></a>
  <a xlink:href="../domain.md#scope-boundaries"><text>Scope</text></a>
  <path class="f" d="M0 0 H10" marker-end="url(#arrow)"/>
</svg>`;

test("svg-inline: a linked SVG keeps its drawing and links, with ids prefixed and styles scoped to its root", () => {
  assert.equal(isLinkedSvg(LINKED), true);
  assert.equal(isLinkedSvg('<svg><rect/></svg>'), false, "an SVG without links stays an <img>");
  const out = sanitizeSvg(LINKED, "p1");
  assert.match(out, /^<svg id="p1" viewBox="0 0 200 100" role="img">/, "the page sizes it: width/height become a viewBox");
  assert.match(out, /<a href="\.\.\/roles\/dispatcher\.md"><title>Role: Dispatcher<\/title><rect class="t"/);
  assert.match(out, /<a href="\.\.\/domain\.md#scope-boundaries">/, "xlink:href becomes href");
  assert.match(out, /<marker id="p1-arrow">/);
  assert.match(out, /marker-end="url\(#p1-arrow\)"/);
  assert.match(out, /#p1 \.t \{ fill: red \}/, "rules are scoped under the SVG's root");
  assert.match(out, /#p1 #p1-arrow \{/);
  assert.match(out, /marker-end: url\(#p1-arrow\)/);
  assert.doesNotMatch(out, /<\?xml|xmlns/);
});

test("svg-inline: scripts, handlers, foreign content and external references never survive", () => {
  const out = sanitizeSvg(`<svg onload="x()"><script>bad()</script><foreignObject><div onclick="y()">hi</div></foreignObject>
    <a href="javascript:alert(1)"><rect/></a><a href="https://example.com"><rect/></a><a href="/etc/passwd"><rect/></a>
    <use href="other.svg#x"/><rect style="fill:url(http://e.com/x)" onmouseover="z()"/><image href="x.png"/>
    <style>@import url(http://e.com/x.css); .a { fill: red; background: url(http://e.com) } </style></svg>`, "p");
  for (const bad of [/script|bad\(\)/, /foreignObject|<div|hi/, /onload|onclick|onmouseover/, /javascript|example\.com|passwd|e\.com/, /other\.svg/, /<image/, /@import/]) assert.doesNotMatch(out, bad);
  assert.match(out, /#p \.a \{ fill: red \}/, "a rule keeps its safe declarations");
});

test("svg-inline: rewriteHref maps each relative link, leaving in-SVG anchors alone", () => {
  const out = sanitizeSvg('<svg><a href="a.md#x"><text>A</text></a><a href="#top"><text>T</text></a><g id="top"/></svg>', "q", (h) => `../w/${h}`);
  assert.match(out, /href="\.\.\/w\/a\.md#x"/);
  assert.match(out, /href="#q-top"/);
});

test("getFile: a Markdown spec embedding a linked SVG inlines it, links rewritten to the spec's folder", () => {
  const appConfigDir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-svg-inline-"));
  try {
    const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(appConfigDir, rel)), { recursive: true }); fs.writeFileSync(path.join(appConfigDir, rel), text); };
    write("specs/requirements/workflows/art/flow.svg", '<svg viewBox="0 0 10 10"><a href="../../roles/dispatcher.md"><rect width="5" height="5"/></a></svg>');
    write("specs/requirements/workflows/flow.md", "---\ntype: workflow\ntitle: Flow\n---\n\n# Flow\n\n![Flow](art/flow.svg)\n\n![Plain](art/plain.svg)\n");
    write("specs/requirements/workflows/art/plain.svg", '<svg viewBox="0 0 10 10"><rect width="5" height="5"/></svg>');
    const m = new Map(); m.sourceFiles = new Map();
    const service = new FileService({ root: appConfigDir, appConfigDir, entities: m, useCases: m, rolesFile: path.join(appConfigDir, "roles.json") });

    const page = service.getFile("specs/requirements/workflows/flow.md");
    assert.match(page.html, /<span class="doc-svg"><svg id="svg-[0-9a-f]{8}"/);
    assert.match(page.html, /<a href="\.\.\/roles\/dispatcher\.md">/, "resolved from the SVG's folder, then expressed from the spec's");
    assert.match(page.html, /<img src="\/api\/file-raw\?path=specs%2Frequirements%2Fworkflows%2Fart%2Fplain\.svg[^"]*" alt="Plain">/, "an SVG without links stays an <img>");
    assert.equal(service.getFile("specs/requirements/workflows/flow.md").html, page.html, "the same HTML every time, so a rebuild notice does not re-render it");

    const direct = service.getFile("specs/requirements/workflows/art/flow.svg");
    assert.match(direct.html, /<figure class="doc-image doc-svg"><svg [^>]*>.*<a href="\.\.\/\.\.\/roles\/dispatcher\.md">/s, "opened directly, its links stay relative to its own folder");
  } finally {
    fs.rmSync(appConfigDir, { recursive: true, force: true });
  }
});
