// Targets are compiled from Features (method/targets/README.md, "Where a Target comes from") by
// method/scripts/compile-targets.mjs. The compiled Targets are never edited by hand, so compiling a
// copy of the Method must reproduce every committed file under method/targets/ exactly.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { knowledgeRoot } from "../../paths.mjs";

const METHOD = path.join(knowledgeRoot, "method");

function files(dir) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else out.push(path.relative(dir, p));
    }
  })(dir);
  return out.sort();
}
const read = (file) => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

test("compiling the Features reproduces the committed Targets exactly", () => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "mde-compile-"));
  for (const part of ["features", "targets", "scripts"]) fs.cpSync(path.join(METHOD, part), path.join(copy, "method", part), { recursive: true });
  const result = spawnSync(process.execPath, [path.join(copy, "method", "scripts", "compile-targets.mjs")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const committed = path.join(METHOD, "targets"), compiled = path.join(copy, "method", "targets");
  assert.deepEqual(files(compiled), files(committed), "the compile produces exactly the committed files");
  const differ = files(committed).filter((f) => read(path.join(committed, f)) !== read(path.join(compiled, f)));
  assert.deepEqual(differ, [], "these Targets differ from a fresh compile; run node method/scripts/compile-targets.mjs");
  fs.rmSync(copy, { recursive: true, force: true });
});

test("every Feature names only existing Targets, and contributes an Impact on section, a Verify, or an Audit to each", () => {
  const catalogue = JSON.parse(read(path.join(METHOD, "targets", "catalogue.json")));
  const ids = new Set(catalogue.map((t) => t.id));
  assert.ok(ids.size > 10);
  for (const rel of files(path.join(METHOD, "features")).filter((f) => f.endsWith(".md") && !/(README|index)\.md$/.test(f))) {
    const text = read(path.join(METHOD, "features", rel));
    const impacts = [...(text.match(/^impacts:\n((?:\s+- .+\n?)+)/m)?.[1] || "").matchAll(/- (\S+)/g)].map((m) => m[1]);
    for (const id of impacts) {
      assert.ok(ids.has(id), `${rel} impacts "${id}", which is not a Target`);
      assert.match(text, new RegExp(`^## (Impact on ${id}|Verify|Audit)$`, "m"), `${rel} impacts ${id} but has neither "## Impact on ${id}" nor a Verify or an Audit`);
    }
  }
});

test("Features split their checks into Verify (by script) and Audit (by a second agent); none keeps a Checks section", () => {
  for (const rel of files(path.join(METHOD, "features")).filter((f) => f.endsWith(".md") && !/(README|index)\.md$/.test(f))) {
    const text = read(path.join(METHOD, "features", rel));
    assert.doesNotMatch(text, /^## Checks$/m, `${rel} still has "## Checks": split it into "## Verify" and "## Audit"`);
  }
});

// The unified Feature (method/metamodel/shared/feature.md): build Features compile into Targets; optional
// Features have their own catalog and never do.
test("every build Feature says it is one, and gives each Verify Check an id of its own", () => {
  for (const rel of files(path.join(METHOD, "features")).filter((f) => f.endsWith(".md") && !/(README|index)\.md$/.test(f))) {
    const text = read(path.join(METHOD, "features", rel));
    assert.match(text, /^kind: build$/m, `${rel} has no "kind: build"`);
    const verify = text.match(/^## Verify\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] || "";
    const bullets = verify.split("\n").filter((l) => /^- /.test(l));
    for (const b of bullets) assert.match(b, /^- `[a-z0-9][a-z0-9-]*` /, `${rel}: a Check without its id: ${b.slice(0, 60)}`);
    const ids = bullets.map((b) => b.match(/^- `([^`]+)`/)[1]);
    assert.equal(new Set(ids).size, ids.length, `${rel}: Check ids repeat`);
  }
  const catalogue = JSON.parse(read(path.join(METHOD, "targets", "catalogue.json")));
  for (const t of catalogue) for (const c of t.checks) assert.match(c.id, /^[a-z0-9-]+\/[a-z0-9-]+$/, `${t.id}: ${c.id} is not <feature>/<promise>`);
});

test("the optional Feature catalog compiles clean, is current, and nothing of it reaches a Target", () => {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "mde-optional-"));
  for (const part of ["features", "targets", "scripts", "optional-features"]) fs.cpSync(path.join(METHOD, part), path.join(copy, "method", part), { recursive: true });
  const result = spawnSync(process.execPath, [path.join(copy, "method", "scripts", "compile-optional-features.mjs")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  for (const f of ["catalog.json", "index.md"]) assert.equal(read(path.join(copy, "method", "optional-features", f)), read(path.join(METHOD, "optional-features", f)), `optional-features/${f} is not current; run node method/scripts/compile-optional-features.mjs`);
  const catalog = JSON.parse(read(path.join(METHOD, "optional-features", "catalog.json")));
  assert.equal(catalog.features.length, 40, "the 37 optional Features of the proposal (section 6), own-records-only (0.3.143), work-items (0.3.146) and online-help (0.3.151)");
  for (const f of catalog.features) assert.ok(f.promises.length, `${f.id} states no promise`);
  assert.equal(catalog.aliases.softDelete, "soft-delete");
  assert.equal(catalog.aliases["concurrency.version"], "optimistic-concurrency");
  // A Feature an application applies by choice is not written into the build.
  fs.writeFileSync(path.join(copy, "method", "features", "web-ui", "leaky.md"), "---\ntype: feature\nkind: optional\nid: leaky\n---\n");
  const leaked = spawnSync(process.execPath, [path.join(copy, "method", "scripts", "compile-optional-features.mjs")], { encoding: "utf8" });
  assert.notEqual(leaked.status, 0);
  assert.match(leaked.stderr, /a build Feature cannot be `kind: optional`/);
  fs.rmSync(copy, { recursive: true, force: true });
});
