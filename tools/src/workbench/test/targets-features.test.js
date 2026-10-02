// Targets are compiled from Features (method/targets/README.md, "Where a Target comes from"): each
// Feature's `impacts` names the Targets it contributes to, with an "Impact on <target>" section for
// each, and each Target's "## Features" section lists exactly the Features that impact it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { knowledgeRoot } from "../../paths.mjs";

const METHOD = path.join(knowledgeRoot, "method");

function markdownFiles(dir) {
  const files = [];
  (function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.name.endsWith(".md") && !["README.md", "index.md"].includes(entry.name)) files.push(p);
    }
  })(dir);
  return files;
}

function frontmatterLines(text) {
  const lines = text.split(/\r?\n/);
  if (lines[0] !== "---") return [];
  const end = lines.indexOf("---", 1);
  return end > 0 ? lines.slice(1, end) : [];
}
const scalar = (lines, key) => lines.find((l) => l.startsWith(`${key}:`))?.slice(key.length + 1).trim();
function listField(lines, key) {
  const start = lines.findIndex((l) => l.trim() === `${key}:`);
  const out = [];
  if (start >= 0) for (const l of lines.slice(start + 1)) { const m = /^\s+-\s+(\S+)/.exec(l); if (!m) break; out.push(m[1]); }
  return out;
}
function section(text, heading) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join("\n");
}

const features = markdownFiles(path.join(METHOD, "features")).map((file) => {
  const text = fs.readFileSync(file, "utf8");
  const fm = frontmatterLines(text);
  return { file, text, id: scalar(fm, "id"), impacts: listField(fm, "impacts") };
});
const targets = markdownFiles(path.join(METHOD, "targets")).map((file) => {
  const text = fs.readFileSync(file, "utf8");
  return { file, text, id: scalar(frontmatterLines(text), "id") };
});
const rel = (file) => path.relative(METHOD, file).split(path.sep).join("/");

test("every Feature names the Targets it impacts, each an existing Target with an Impact on section", () => {
  const targetIds = new Set(targets.map((t) => t.id));
  assert.ok(features.length > 50, "the Feature catalog is present");
  for (const f of features) {
    assert.ok(f.impacts.length, `${rel(f.file)} names no Target in impacts`);
    for (const id of f.impacts) {
      assert.ok(targetIds.has(id), `${rel(f.file)} impacts "${id}", which is not a Target`);
      assert.ok(section(f.text, `Impact on ${id}`) !== null, `${rel(f.file)} impacts ${id} but has no "## Impact on ${id}" section`);
    }
  }
});

test("every Target lists exactly the Features that impact it, with links that resolve", () => {
  for (const t of targets) {
    const expected = features.filter((f) => f.impacts.includes(t.id)).map((f) => path.resolve(f.file)).sort();
    const listed = section(t.text, "Features");
    if (!expected.length) { assert.equal(listed, null, `${rel(t.file)} has a Features section but no Feature impacts it`); continue; }
    assert.ok(listed !== null, `${rel(t.file)} has no "## Features" section`);
    const linked = [...listed.matchAll(/^- \[[^\]]+\]\(([^)]+)\)/gm)].map((m) => path.resolve(path.dirname(t.file), m[1])).sort();
    for (const file of linked) assert.ok(fs.existsSync(file), `${rel(t.file)} links a missing Feature: ${file}`);
    assert.deepEqual(linked.map(rel), expected.map(rel), `${rel(t.file)}: its Features section must list exactly the Features whose impacts name "${t.id}"`);
  }
});
