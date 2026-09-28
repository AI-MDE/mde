import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { VcsService } from "../src/services/VcsService.ts";
import { makeTempGitRepo } from "./support/temp-git-repo.js";

function setup(nestedAppDir = null) {
  const repo = makeTempGitRepo({ prefix: "mdex-vcs", nestedAppDir });
  const service = new VcsService({ root: repo.root, appConfigDir: repo.appDir });
  return { repo, service };
}

test("status() reports available:false with a clear error outside a git repo", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-not-a-repo-"));
  const service = new VcsService({ root: dir, appConfigDir: dir });
  try {
    const result = service.status();
    assert.equal(result.available, false);
    assert.deepEqual(result.files, []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("status() lists uncommitted files scoped to appConfigDir, not the git repo root", () => {
  const { repo, service } = setup("nested-app");
  repo.writeFile("specs/requirements/a.md", "# A\n");
  repo.commitAll("seed");
  repo.writeFile("../outside-app.md", "# Not part of the app\n");
  repo.writeFile("specs/requirements/a.md", "# A changed\n");
  try {
    const result = service.status();
    assert.equal(result.available, true);
    const paths = result.files.map((f) => f.path);
    assert.ok(paths.includes("specs/requirements/a.md"));
    assert.ok(!paths.some((p) => p.includes("outside-app")), "a file outside appConfigDir must not appear");
  } finally { repo.cleanup(); }
});

test("status() reports branch and headHash", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n");
  const hash = repo.commitAll("seed");
  try {
    const result = service.status();
    assert.equal(result.available, true);
    assert.ok(hash.startsWith(result.headHash), "headHash is the short form of HEAD");
    assert.ok(result.branch);
  } finally { repo.cleanup(); }
});

test("commit() rejects a non-array paths value", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n"); repo.commitAll("seed");
  try {
    assert.throws(() => service.commit({ message: "m", paths: "not-an-array" }), (e) => e.status === 400);
  } finally { repo.cleanup(); }
});

test("commit() rejects a path that escapes appConfigDir", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n"); repo.commitAll("seed");
  try {
    assert.throws(() => service.commit({ message: "m", paths: ["../../etc/passwd"] }), (e) => e.status === 400 && /Invalid path/.test(e.message));
  } finally { repo.cleanup(); }
});

test("commit() requires a message when staging uncommitted files", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n"); repo.commitAll("seed");
  repo.writeFile("a.md", "# A changed\n");
  try {
    assert.throws(() => service.commit({ message: "", paths: ["a.md"] }), (e) => e.status === 400 && /commit message is required/.test(e.message));
  } finally { repo.cleanup(); }
});

test("commit() rejects a path that is neither uncommitted nor in the range since the last package", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n"); repo.commitAll("seed");
  repo.writeFile("b.md", "# B, never staged for packaging\n"); repo.commitAll("unrelated commit");
  try {
    // "b.md" is fully committed with no pending package marker referencing it as in-range —
    // selecting it should be rejected rather than silently advancing the marker over it.
    assert.throws(() => service.commit({ message: "m", paths: ["b.md"] }), (e) => e.status === 400 && /Not a pending or in-range change/.test(e.message));
  } finally { repo.cleanup(); }
});

test("commit() stages and commits an uncommitted file, then chains a second package from where the first left off", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n"); repo.commitAll("seed");
  repo.writeFile("a.md", "# A changed\n");
  try {
    const first = service.commit({ message: "Package 1", paths: ["a.md"] });
    assert.equal(first.committed, true);
    assert.ok(first.commitHash);
    assert.deepEqual(first.paths, ["a.md"]);

    // Nothing new yet — a second package with no changes at all should fail cleanly rather than
    // silently "succeed" with an empty package.
    assert.throws(() => service.commit({ message: "Package 2", paths: [] }), (e) => e.status === 400);

    repo.writeFile("c.md", "# C\n");
    const second = service.commit({ message: "Package 2", paths: ["c.md"] });
    assert.equal(second.committed, true);
    assert.equal(second.parentHash, first.commitHash, "second package's parent is exactly where the first one ended");
  } finally { repo.cleanup(); }
});

test("commit() marker file itself never appears in status()'s file list", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n"); repo.commitAll("seed");
  repo.writeFile("a.md", "# A changed\n");
  try {
    service.commit({ message: "Package 1", paths: ["a.md"] });
    const status = service.status();
    assert.ok(!status.files.some((f) => f.path.includes(".pr-package-state.json")));
  } finally { repo.cleanup(); }
});

test("commit() allows repackaging an already-committed-since-marker file with no new commit", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n"); repo.commitAll("seed");
  repo.writeFile("a.md", "# A changed\n");
  const first = service.commit({ message: "Package 1", paths: ["a.md"] });
  try {
    // Someone commits manually in between packages.
    repo.writeFile("manual.md", "# Manual commit, not via packaging\n");
    repo.commitAll("a manual commit");
    // Repackaging with that file selected (already committed, not currently uncommitted) should
    // succeed without staging/committing anything new.
    const second = service.commit({ message: "", paths: ["manual.md"] });
    assert.equal(second.committed, false);
    assert.ok(second.commitHash);
  } finally { repo.cleanup(); }
});
