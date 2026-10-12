import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { analyzeOkf } from "../../cli/okf-check.mjs";

function project(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-okf-"));
  for (const [rel, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); }
  return dir;
}

test("OKF compliance, per output: types the Meta-model defines, reserved files, semantic ids, links", () => {
  const dir = project({
    "specs/requirements/roles/clerk.md": "---\ntype: role\ntitle: Clerk\n---\n\n# Clerk\n",
    "specs/requirements/roles/UC-001.md": "---\ntype: role\n---\n",
    "specs/requirements/notes.md": "# Notes, no front matter\n",
    "specs/requirements/index.md": "---\ntype: index\n---\n",
    "specs/architecture/overview.md": "---\ntype: architecture\n---\n\n[ok](overview.md) [gone](missing.md)\n",
    "specs/architecture/Weird.md": "---\ntype: Architecture\n---\n",
  });
  const byId = Object.fromEntries(analyzeOkf({ project: dir, manifest: {} }).map((r) => [r.id, r]));
  const problems = (id) => byId[id].problems.map((p) => `${p.where}: ${p.problem}`);
  assert.equal(byId["okf-requirements"].status, "failed");
  assert.ok(problems("okf-requirements").some((p) => p.includes("UC-001") && p.includes("sequential")));
  assert.ok(problems("okf-requirements").some((p) => p.includes("notes.md") && p.includes("no front matter")));
  assert.ok(problems("okf-requirements").some((p) => p.includes("index.md") && p.includes("populated front matter")));
  assert.ok(!problems("okf-requirements").some((p) => p.includes("clerk.md")), "a role is a concept type");
  assert.ok(problems("okf-architecture").some((p) => p.includes("missing.md") && p.includes("does not resolve")));
  assert.ok(problems("okf-architecture").some((p) => p.includes("Weird.md") && p.includes("lowercase-kebab-case")));
  assert.ok(!problems("okf-architecture").some((p) => p.includes("overview.md:") && p.includes("concept type")), "architecture is defined by metamodel/architecture/README.md");
  assert.equal(byId["okf-design"].status, "missing", "no design Specs yet");
});
