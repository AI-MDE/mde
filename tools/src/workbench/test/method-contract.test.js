// The checkable parts of "How MDE extends OKF" (method/metamodel/README.md): type definitions are
// well-formed and unique across the area folders, `extends` resolves, every type `mde init` writes
// is defined, the index lists every type, every area folder has a README, and the model's own
// links are not dangling.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { knowledgeRoot, packageRoot } from "../../paths.mjs";
import { createApp } from "../../cli/app-scaffold.mjs";

const MODEL = path.join(knowledgeRoot, "method", "metamodel");

function frontmatter(file) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(file, "utf8"));
  const out = {};
  if (match) for (const line of match[1].split(/\r?\n/)) { const m = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line); if (m) out[m[1]] = m[2].trim(); }
  return out;
}

// Every Markdown file under the model, as POSIX paths relative to the model root.
const modelFiles = [];
const subfolders = [];
(function walk(dir, rel) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relPath = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) { subfolders.push(relPath); walk(path.join(dir, entry.name), relPath); }
    else if (entry.name.endsWith(".md")) modelFiles.push(relPath);
  }
})(MODEL, "");

// Type id: the filename without .md; a folder README that declares concept-type defines the folder's type.
const idOf = (rel) => {
  const parts = rel.split("/");
  const name = parts.pop();
  return name === "README.md" ? (parts.length ? parts[parts.length - 1] : null) : name.slice(0, -3);
};
const typeDefs = {};
const duplicates = [];
for (const rel of modelFiles) {
  const fm = frontmatter(path.join(MODEL, rel));
  const id = idOf(rel);
  if (fm.type !== "concept-type" || !id) continue;
  if (typeDefs[id]) duplicates.push(`${id}: ${typeDefs[id].rel} and ${rel}`);
  else typeDefs[id] = { ...fm, rel };
}

test("type definitions live in area folders and their ids are unique across the model", () => {
  assert.ok(Object.keys(typeDefs).length > 20, "the model defines its concept types");
  assert.deepEqual(duplicates, [], "two definitions share a type id");
  for (const area of ["requirements", "architecture", "design", "work", "evidence"]) assert.ok(subfolders.includes(area), `area folder ${area}/ exists`);
  assert.equal(typeDefs.entity.rel, "requirements/model/entity.md", "an area's types sit in its groups by purpose");
  assert.equal(typeDefs.requirements.rel, "requirements/README.md", "a folder README defines the folder's type");
});

test("every type has its own icon", () => {
  const byIcon = {};
  for (const [id, fm] of Object.entries(typeDefs)) (byIcon[fm.icon] ||= []).push(id);
  const shared = Object.entries(byIcon).filter(([, ids]) => ids.length > 1).map(([icon, ids]) => `${icon}: ${ids.join(", ")}`);
  assert.deepEqual(shared, [], "two types share an icon");
});

test("the index and the groups' pages are as method/scripts/metamodel-index.mjs generates them", () => {
  const script = path.join(knowledgeRoot, "method", "scripts", "metamodel-index.mjs");
  const run = spawnSync(process.execPath, [script, "--check"], { encoding: "utf8" });
  assert.equal(run.status, 0, `${run.stderr}Run: node method/scripts/metamodel-index.mjs`);
});

test("every type definition has a title, a description, and an emoji icon, and is named in kebab-case", () => {
  for (const [id, fm] of Object.entries(typeDefs)) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${fm.rel} must be lowercase-kebab-case`);
    assert.ok(fm.title, `${id}: title`);
    assert.ok(fm.description, `${id}: description`);
    assert.ok(fm.icon && /\p{Extended_Pictographic}/u.test(fm.icon), `${id}: icon must be an emoji, found "${fm.icon}"`);
  }
});

// OKF contract rule 6 (metamodel/README.md, "Shape, not judgment"): a type definition holds a
// concept's definition, location, structure, and relationships; rules, guidance, maintenance, and
// checks belong to the Target that governs it.
test("type definitions are shape only: no Guidance, Rules, Checks, or Maintain sections", () => {
  const judgment = /^## (Guidance|Rules|Checks|Maintain|Maintenance|Audit|Use|Scope|Selection policy)\s*$/m;
  for (const [id, fm] of Object.entries(typeDefs)) {
    const heading = judgment.exec(fs.readFileSync(path.join(MODEL, fm.rel), "utf8"))?.[1];
    assert.ok(!heading, `${fm.rel} has a "## ${heading}" section: that is judgment, and belongs to the Target that governs ${id}`);
  }
});

test("every area folder has a README describing it", () => {
  for (const folder of subfolders) assert.ok(fs.existsSync(path.join(MODEL, folder, "README.md")), `${folder}/README.md`);
});

test("every `extends` names exactly one existing type definition, wherever it lives, and chains do not cycle", () => {
  for (const [id, fm] of Object.entries(typeDefs)) {
    if (fm.extends === undefined) continue;
    assert.match(fm.extends, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${id}: extends must be a single type id, found "${fm.extends}"`);
    assert.ok(typeDefs[fm.extends], `${id}: extends "${fm.extends}", which is not a type definition in this model`);
    const seen = new Set([id]);
    for (let next = fm.extends; next; next = typeDefs[next]?.extends) {
      assert.ok(!seen.has(next), `${id}: extends chain cycles through "${next}"`);
      seen.add(next);
    }
  }
});

test("index.md lists every type definition by its path", () => {
  const index = fs.readFileSync(path.join(MODEL, "index.md"), "utf8");
  for (const [id, fm] of Object.entries(typeDefs)) assert.ok(index.includes(`](${fm.rel})`), `index.md is missing a link to ${fm.rel} (${id})`);
});

test("every type that `mde init` writes has a definition in the model", () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "mde-contract-"));
  const target = path.join(project, "app");
  const result = createApp({ project: target, frameworkDir: packageRoot, name: "Contract", gitOptions: { mode: "none" }, architecture: { id: "mdex-application" }, stack: { id: "nest-carbon" } });
  assert.equal(result.ok, true);
  const used = new Set();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== "method" && entry.name !== ".git") walk(full); }
      else if (entry.name.endsWith(".md")) { const t = frontmatter(full).type; if (t) used.add(t); }
    }
  };
  walk(target);
  assert.ok(used.size >= 5, `init writes typed files (found ${[...used].join(", ")})`);
  for (const type of used) assert.ok(typeDefs[type], `init writes type "${type}", which the model does not define`);
});

test("markdown links inside the model resolve from each file's own folder", () => {
  for (const rel of modelFiles) {
    const file = path.join(MODEL, rel);
    const text = fs.readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");
    for (const m of text.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
      if (/^[a-z]+:/i.test(m[1])) continue;
      assert.ok(fs.existsSync(path.resolve(path.dirname(file), m[1])), `${rel}: link to ${m[1]} does not resolve`);
    }
  }
});

test("the Method states its own version in method/VERSION.md", () => {
  const text = fs.readFileSync(path.join(knowledgeRoot, "method", "VERSION.md"), "utf8");
  assert.match(text, /\b\d+\.\d+\.\d+\b/, "VERSION.md holds an x.y.z version");
});

test("each changelog has an entry for its current version", () => {
  // An entry line reads "YYYY-MM-DD — <version> — <headline>".
  const entryFor = (file, version) => fs.readFileSync(file, "utf8").split(/\r?\n/)
    .some((line) => /^\d{4}-\d{2}-\d{2} — /.test(line) && line.split(" — ")[1] === version);
  const methodVersion = /\b(\d+\.\d+\.\d+)\b/.exec(fs.readFileSync(path.join(knowledgeRoot, "method", "VERSION.md"), "utf8"))[1];
  assert.ok(entryFor(path.join(knowledgeRoot, "method", "CHANGELOG.md"), methodVersion), `method/CHANGELOG.md has an entry for ${methodVersion}`);
  const toolsVersion = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8")).version;
  assert.ok(entryFor(path.join(packageRoot, "CHANGELOG.md"), toolsVersion), `tools/CHANGELOG.md has an entry for ${toolsVersion}`);
});

// An application gets its own copy of method/ and nothing beside it, so every link in the Method
// stays inside method/ and leads to a file or folder that is there (code spans and fences aside).
test("every link in the Method stays inside method/ and resolves", () => {
  const methodRoot = path.join(knowledgeRoot, "method");
  const walk = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out); else if (entry.name.endsWith(".md")) out.push(full);
    }
    return out;
  };
  const problems = [];
  for (const file of walk(methodRoot)) {
    const text = fs.readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const href = match[1];
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("#") || href.startsWith("/")) continue;
      const rel = decodeURIComponent(href.split("#")[0]);
      if (!rel) continue;
      const target = path.resolve(path.dirname(file), rel);
      const from = path.relative(methodRoot, file).split(path.sep).join("/");
      if (path.relative(methodRoot, target).startsWith("..")) problems.push(`${from} -> ${href} (outside method/)`);
      else if (!fs.existsSync(target)) problems.push(`${from} -> ${href} (missing)`);
    }
  }
  assert.deepEqual(problems, []);
});
