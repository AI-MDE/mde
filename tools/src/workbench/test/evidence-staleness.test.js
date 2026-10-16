import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { changedSinceCommit, evidenceInputs } from "../src/services/FileService.ts";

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
  w("walkthrough/requirements.html", "<!doctype html>\n"); w("notes.md", "a note\n");
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "evidence");
  assert.deepEqual(changedSinceCommit(dir, verified), [], "only the Evidence and Work areas, and files beside the areas it describes, changed");

  w("app/src/a.ts", "export const a = 2;\n");
  git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "change");
  assert.deepEqual(changedSinceCommit(dir, verified), ["app/src/a.ts"]);
  assert.equal(changedSinceCommit(dir, "0000000"), null, "a commit Git does not know");
});

test("evidence inputs: the Specs, App, and Method areas mde.json names, and its own mde.json and package.json", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-inputs-"));
  fs.writeFileSync(path.join(dir, "mde.json"), JSON.stringify({ specs: "./requirements", app: "./src/", method: "./method" }));
  const counts = evidenceInputs(dir);
  for (const p of ["requirements/a.md", "src/main.ts", "method/VERSION.md", "mde.json", "package.json"]) assert.equal(counts(p), true, p);
  for (const p of ["specs/a.md", "walkthrough/x.html", "notes.md", "evidence/README.md", "work/goal.md", "srcs/x.ts"]) assert.equal(counts(p), false, p);
  // An App at the project root: everything but the Evidence and Work areas counts.
  fs.writeFileSync(path.join(dir, "mde.json"), JSON.stringify({ app: "." }));
  const root = evidenceInputs(dir);
  assert.equal(root("walkthrough/x.html"), true);
  assert.equal(root("work/goal.md"), false);
});
