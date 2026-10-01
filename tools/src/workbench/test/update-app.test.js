// src/cli/update-app.mjs — `mde update-app`: bring an application up to the installed MDE without
// overwriting anything the application changed. Uses a small fake "installed MDE" (its own
// package.json version + method/) so each scenario controls exactly what upstream ships.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createApp } from "../../cli/app-scaffold.mjs";
import { updateApp, planMethodUpdate } from "../../cli/update-app.mjs";
import { readBaseline, hashFile } from "../../cli/method-baseline.mjs";

const scratch = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const exists = (...p) => fs.existsSync(path.join(...p));

const BASE_FILES = {
  "bootstrap.md": "# Bootstrap\nv1\n",
  "commands/go.md": "# Go\nv1\n",
  "metamodel/index.md": "# Index\nv1\n",
  "defaults/strategies/soft.md": "# Soft Strategy\n\n## Purpose\n\nLightweight.\n",
};

// An "installed MDE": package.json (version) + method/. Passing null for a file deletes it.
function writeInstall(dir, version, files) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "fake-mde", version }));
  for (const [rel, contents] of Object.entries(files)) {
    const file = path.join(dir, "method", ...rel.split("/"));
    if (contents === null) { fs.rmSync(file, { force: true }); continue; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, contents);
  }
}

function setup({ git = false } = {}) {
  const install = scratch("mde-install-");
  writeInstall(install, "1.0.0", BASE_FILES);
  const project = path.join(scratch("mde-app-"), "app");
  const result = createApp({
    project, frameworkDir: install, name: "Demo",
    gitOptions: git ? { mode: "init", branch: "main", commit: true } : { mode: "none" },
  });
  assert.equal(result.ok, true);
  return { install, project };
}

test("init records a Method baseline that matches the installed Method", () => {
  const { install, project } = setup();
  const baseline = readBaseline(path.join(project, "method"));
  assert.equal(baseline.version, "1.0.0");
  assert.deepEqual(Object.keys(baseline.files).sort(), Object.keys(BASE_FILES).sort());
  assert.equal(baseline.files["bootstrap.md"], hashFile(path.join(install, "method", "bootstrap.md")));
});

test("an app that is already current reports nothing to do and changes nothing", () => {
  const { install, project } = setup();
  const before = read(project, "mde.json");
  const result = updateApp({ project, frameworkDir: install });
  assert.equal(result.ok, true);
  assert.equal(result.changed, false);
  assert.deepEqual([result.plan.added, result.plan.updated, result.plan.conflicts, result.plan.localOnly], [[], [], [], []]);
  assert.equal(result.reportPath, null);
  assert.equal(read(project, "mde.json"), before);
});

test("upstream changes to files the app never touched are applied; new upstream files are added", () => {
  const { install, project } = setup();
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n", "commands/new.md": "# New\n" });
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.updated, ["bootstrap.md"]);
  assert.deepEqual(result.plan.added, ["commands/new.md"]);
  assert.equal(read(project, "method", "bootstrap.md"), "# Bootstrap\nv2\n");
  assert.equal(read(project, "method", "commands", "new.md"), "# New\n");
  assert.equal(JSON.parse(read(project, "mde.json")).mde.methodBasedOn, "1.1.0");
  assert.equal(readBaseline(path.join(project, "method")).version, "1.1.0");
  assert.equal(result.reportPath, null, "nothing needs review");

  // A second run is a no-op.
  const again = updateApp({ project, frameworkDir: install });
  assert.equal(again.changed, false);
});

test("a file the app changed is kept, upstream's version is saved for review, and the report says so", () => {
  const { install, project } = setup();
  fs.writeFileSync(path.join(project, "method", "commands", "go.md"), "# Go\nlocal edit\n");
  writeInstall(install, "1.1.0", { "commands/go.md": "# Go\nupstream edit\n" });
  const result = updateApp({ project, frameworkDir: install });

  assert.deepEqual(result.plan.conflicts, ["commands/go.md"]);
  assert.equal(read(project, "method", "commands", "go.md"), "# Go\nlocal edit\n", "the app's version is never overwritten");
  assert.ok(result.reportPath, "a report is written");
  const report = read(project, result.reportPath);
  assert.match(report, /Changed here and upstream/);
  assert.match(report, /method\/commands\/go\.md/);
  const upstreamCopy = path.join(project, path.dirname(result.reportPath), "1.0.0-to-1.1.0-" + new Date().toISOString().slice(0, 10) + "-upstream", "commands", "go.md");
  assert.equal(fs.readFileSync(upstreamCopy, "utf8"), "# Go\nupstream edit\n");

  // The conflict persists until the app resolves it, and resolving it makes it read as current.
  assert.deepEqual(updateApp({ project, frameworkDir: install }).plan.conflicts, ["commands/go.md"]);
  fs.writeFileSync(path.join(project, "method", "commands", "go.md"), "# Go\nupstream edit\n");
  const resolved = updateApp({ project, frameworkDir: install });
  assert.deepEqual(resolved.plan.conflicts, []);
  assert.deepEqual(resolved.plan.unchanged.includes("commands/go.md"), true);
});

test("a file only the app changed is kept and reported as a local change", () => {
  const { install, project } = setup();
  fs.writeFileSync(path.join(project, "method", "metamodel", "index.md"), "# Index\nmine\n");
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.localOnly, ["metamodel/index.md"]);
  assert.deepEqual(result.plan.updated, ["bootstrap.md"]);
  assert.equal(read(project, "method", "metamodel", "index.md"), "# Index\nmine\n");
  assert.match(read(project, result.reportPath), /Changed only in this application/);
});

test("an app without a baseline keeps every differing file and still adds missing ones", () => {
  const { install, project } = setup();
  fs.rmSync(path.join(project, "method", ".mde-method.json"));
  fs.rmSync(path.join(project, "method", "commands", "go.md"));
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });
  const result = updateApp({ project, frameworkDir: install });
  assert.equal(result.baselineKnown, false);
  assert.deepEqual(result.plan.unknownBaseline, ["bootstrap.md"]);
  assert.deepEqual(result.plan.added, ["commands/go.md"]);
  assert.equal(read(project, "method", "bootstrap.md"), "# Bootstrap\nv1\n", "no way to tell who changed it, so it is not overwritten");
  assert.ok(readBaseline(path.join(project, "method")), "a baseline is recorded for next time");
});

test("--dry-run reports the plan and writes nothing", () => {
  const { install, project } = setup();
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });
  const before = read(project, "mde.json");
  const result = updateApp({ project, frameworkDir: install, dryRun: true });
  assert.deepEqual(result.plan.updated, ["bootstrap.md"]);
  assert.equal(result.versionChanged, true);
  assert.equal(read(project, "method", "bootstrap.md"), "# Bootstrap\nv1\n");
  assert.equal(read(project, "mde.json"), before);
});

test("missing layout files are created, and the older work/current.md is migrated, never overwritten", () => {
  const { install, project } = setup();
  // An application from before the current layout.
  fs.rmSync(path.join(project, "work", "current", "README.md"));
  fs.rmSync(path.join(project, "work", "current", "questions.md"));
  fs.rmSync(path.join(project, "specs", "README.md"));
  fs.writeFileSync(path.join(project, "work", "current.md"), "# Current Work\n\n## Strategy\n\n[Soft Strategy](../method/defaults/strategies/soft.md)\n");

  const result = updateApp({ project, frameworkDir: install });
  const byPath = Object.fromEntries(result.layout.map((a) => [a.path, a]));
  assert.equal(byPath["work/current/README.md"].kind, "migrate");
  assert.equal(byPath["work/current/questions.md"].kind, "create");
  assert.equal(byPath["specs/README.md"].kind, "create");

  assert.equal(exists(project, "work", "current.md"), false, "the old file is moved, not duplicated");
  const readme = read(project, "work", "current", "README.md");
  assert.match(readme, /^---\ntype: current-work\n---/);
  assert.match(readme, /\]\(\.\.\/\.\.\/method\/defaults\/strategies\/soft\.md\)/, "the link is rewritten for its new depth");
  assert.ok(fs.existsSync(path.resolve(project, "work", "current", "../../method/defaults/strategies/soft.md")), "and it resolves");
  assert.match(read(project, "specs", "README.md"), /model: \.\.\/method\/metamodel/);

  // Existing files are never touched, and a second run changes nothing.
  fs.writeFileSync(path.join(project, "work", "current", "questions.md"), "my questions\n");
  const again = updateApp({ project, frameworkDir: install });
  assert.deepEqual(again.layout, []);
  assert.equal(read(project, "work", "current", "questions.md"), "my questions\n");
});

test("it refuses a folder that is not an MDE app, and a Method that is not a copy inside the app", () => {
  const install = scratch("mde-install-");
  writeInstall(install, "1.0.0", BASE_FILES);
  const empty = scratch("mde-empty-");
  const notApp = updateApp({ project: empty, frameworkDir: install });
  assert.equal(notApp.ok, false);
  assert.equal(notApp.code, 2);

  const outside = scratch("mde-shared-");
  fs.writeFileSync(path.join(outside, "mde.json"), JSON.stringify({ type: "mde", specs: "./specs", app: "./app", work: "./work", method: path.join(install, "method") }));
  const shared = updateApp({ project: outside, frameworkDir: install });
  assert.equal(shared.ok, false);
  assert.match(shared.error, /not a copy inside the application/);
});

test("the update commits only the files it touched", () => {
  const prev = { n: process.env.GIT_AUTHOR_NAME, e: process.env.GIT_AUTHOR_EMAIL, cn: process.env.GIT_COMMITTER_NAME, ce: process.env.GIT_COMMITTER_EMAIL };
  Object.assign(process.env, { GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "t@example.com" });
  try {
    const { install, project } = setup({ git: true });
    const g = (...args) => execFileSync("git", args, { cwd: project, encoding: "utf8" }).trim();
    // Unrelated work in progress that the update must leave alone.
    fs.writeFileSync(path.join(project, "work", "goal.md"), "# Goal\nchanged but not committed\n");
    writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });

    const result = updateApp({ project, frameworkDir: install });
    assert.equal(result.committed, true);
    assert.equal(g("log", "--format=%s", "-n", "1"), "MDE method update: 1.0.0 -> 1.1.0");
    const changedInCommit = g("show", "--name-only", "--format=", "HEAD").split("\n").sort();
    assert.deepEqual(changedInCommit, ["mde.json", "method/.mde-method.json", "method/bootstrap.md"]);
    assert.match(g("status", "--porcelain"), /work\/goal\.md/, "the unrelated change is still uncommitted");

    // --no-commit leaves the files in the working tree.
    writeInstall(install, "1.2.0", { "bootstrap.md": "# Bootstrap\nv3\n" });
    const skipped = updateApp({ project, frameworkDir: install, commit: false });
    assert.equal(skipped.committed, false);
    assert.match(g("status", "--porcelain"), /bootstrap\.md/);
  } finally {
    for (const [k, v] of [["GIT_AUTHOR_NAME", prev.n], ["GIT_AUTHOR_EMAIL", prev.e], ["GIT_COMMITTER_NAME", prev.cn], ["GIT_COMMITTER_EMAIL", prev.ce]]) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

test("planMethodUpdate ignores files the app authored itself, and line-ending differences", () => {
  const { install, project } = setup();
  fs.writeFileSync(path.join(project, "method", "my-own-notes.md"), "mine\n");
  fs.writeFileSync(path.join(project, "method", "bootstrap.md"), "# Bootstrap\r\nv1\r\n"); // same content, CRLF
  const plan = planMethodUpdate(path.join(project, "method"), path.join(install, "method"), readBaseline(path.join(project, "method")));
  assert.deepEqual([plan.added, plan.updated, plan.conflicts, plan.localOnly, plan.unknownBaseline, plan.removedUpstream], [[], [], [], [], [], []]);
});
