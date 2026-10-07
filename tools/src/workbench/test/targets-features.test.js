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
