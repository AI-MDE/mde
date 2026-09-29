// paths.mjs (tools/src/paths.mjs) had NO test coverage at all before this file — every e2e test
// (test/support/test-server.js) computes its own independent REPO_ROOT by hardcoded relative
// traversal and passes it straight into buildContext(), bypassing this module's own
// repositoryRoot entirely. That's why a real, reachable bug here (repositoryRoot silently stuck
// at the narrow packageRoot for every project, because it gated on a CONCEPTS.md sentinel file
// that never existed in this repo's tracked history — see this session's own fix) was invisible
// to the whole suite: no test ever called the actual function that was broken. These tests
// exercise paths.mjs directly, against its own real, on-disk computed values, specifically so
// this class of gap can't recur silently.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { codeRoot, packageRoot, workbenchRoot, knowledgeRoot, repositoryRoot } from "../../paths.mjs";

test("codeRoot/packageRoot/workbenchRoot are real, existing directories", () => {
  for (const dir of [codeRoot, packageRoot, workbenchRoot]) {
    assert.ok(fs.existsSync(dir) && fs.statSync(dir).isDirectory(), `${dir} must exist and be a directory`);
  }
});

test("repositoryRoot is the real checkout root two levels above packageRoot, not narrowed to packageRoot itself", () => {
  // Regression test for the CONCEPTS.md sentinel bug: repositoryRoot must be genuinely WIDER than
  // packageRoot (mde/tools) — it has to contain sibling projects like samples/ that live outside
  // this package's own folder but still need to be reachable via a cross-project mde.json
  // reference (see safe-path.ts's resolveWithin, which takes repositoryRoot as an allowed root).
  assert.notEqual(path.resolve(repositoryRoot), path.resolve(packageRoot), "repositoryRoot must not collapse to packageRoot — that was the actual bug (a permanently-false sentinel check silently narrowed it)");
  assert.equal(path.resolve(repositoryRoot), path.resolve(packageRoot, "..", ".."));
});

test("repositoryRoot actually contains packageRoot and knowledgeRoot as real subdirectories", () => {
  // The whole POINT of repositoryRoot: safe-path.ts's isWithin(repositoryRoot, resolved) must
  // accept a path reached by walking OUT of appConfigDir and back into any sibling of this
  // package's own folder — proven here by checking real containment, not just string shape.
  const rel = path.relative(repositoryRoot, packageRoot);
  assert.ok(rel && !rel.startsWith("..") && !path.isAbsolute(rel), `packageRoot (${packageRoot}) must be inside repositoryRoot (${repositoryRoot})`);
});

test("knowledgeRoot's method/ folder is real and reachable — the actual cross-project reference this bug broke", () => {
  // This is the concrete, real-world case that surfaced the bug: a project's mde.json pointing
  // "method" at knowledgeRoot/method from OUTSIDE its own appConfigDir, which only resolves
  // correctly when repositoryRoot is wide enough to contain it.
  const methodDir = path.join(knowledgeRoot, "method");
  assert.ok(fs.existsSync(methodDir) && fs.statSync(methodDir).isDirectory(), `${methodDir} must exist`);
  const rel = path.relative(repositoryRoot, methodDir);
  assert.ok(rel && !rel.startsWith(".."), `knowledgeRoot/method (${methodDir}) must be inside repositoryRoot (${repositoryRoot}), the exact containment check safe-path.ts performs`);
});
