import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { changedSinceCommit } from "../src/services/FileService.ts";

const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).trim();

test("evidence staleness: committing the evidence itself, or work notes, leaves it current; any other file changed does not", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-stale-"));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  git(dir, "init", "-q");
  git(dir, "config", "user.email", "t@example.test");
  git(dir, "config", "user.name", "t");
  w("app/src/a.ts", "export const a = 1;\n");
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "code");
  const verified = git(dir, "rev-parse", "--short", "HEAD");

  w("evidence/README.md", "# Evidence\n"); w("work/current/status.md", "done\n");
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "evidence");
  assert.deepEqual(changedSinceCommit(dir, verified), [], "only the Evidence and Work areas changed");

  w("app/src/a.ts", "export const a = 2;\n");
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "change");
  assert.deepEqual(changedSinceCommit(dir, verified), ["app/src/a.ts"]);
  assert.equal(changedSinceCommit(dir, "0000000"), null, "a commit Git does not know");
});
