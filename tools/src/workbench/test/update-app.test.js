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
  "strategy/guided.md": "---\ntitle: Guided\n---\n\n# Guided Strategy\n",
};

// An "installed MDE": package.json (version) + method/. Passing null for a file deletes it.
function writeInstall(dir, version, files) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "fake-mde", version }));
  // The Method's own version (method/VERSION.md); here it moves in step with the fake install.
  fs.mkdirSync(path.join(dir, "method"), { recursive: true });
  fs.writeFileSync(path.join(dir, "method", "VERSION.md"), `# Method version\n\n${version}\n`);
  for (const [rel, contents] of Object.entries(files)) {
    const file = path.join(dir, "method", ...rel.split("/"));
    if (contents === null) { fs.rmSync(file, { force: true }); continue; }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, contents);
  }
}

function setup({ git = false, extra = {} } = {}) {
  const install = scratch("mde-install-");
  writeInstall(install, "1.0.0", { ...BASE_FILES, ...extra });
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
  assert.deepEqual(Object.keys(baseline.files).sort(), [...Object.keys(BASE_FILES), "VERSION.md"].sort());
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
  assert.deepEqual(result.plan.updated, ["VERSION.md", "bootstrap.md"]);
  assert.deepEqual(result.plan.added, ["commands/new.md"]);
  assert.equal(read(project, "method", "bootstrap.md"), "# Bootstrap\nv2\n");
  assert.equal(read(project, "method", "commands", "new.md"), "# New\n");
  assert.deepEqual([result.from, result.to], ["1.0.0", "1.1.0"], "versions come from the two Methods' VERSION.md");
  assert.match(read(project, "method", "VERSION.md"), /1\.1\.0/, "the app's Method now states the version it matches");
  assert.equal(JSON.parse(read(project, "mde.json")).mde.methodBasedOn, undefined, "no duplicate version in mde.json");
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
  assert.deepEqual(result.plan.updated, ["VERSION.md", "bootstrap.md"]);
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
  assert.deepEqual(result.plan.unknownBaseline, ["VERSION.md", "bootstrap.md"]);
  assert.deepEqual(result.plan.added, ["commands/go.md"]);
  assert.equal(read(project, "method", "bootstrap.md"), "# Bootstrap\nv1\n", "no way to tell who changed it, so it is not overwritten");
  assert.ok(readBaseline(path.join(project, "method")), "a baseline is recorded for next time");
});

test("--dry-run reports the plan and writes nothing", () => {
  const { install, project } = setup();
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });
  const before = read(project, "mde.json");
  const result = updateApp({ project, frameworkDir: install, dryRun: true });
  assert.deepEqual(result.plan.updated, ["VERSION.md", "bootstrap.md"]);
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
  assert.match(readme, /\[Guided Strategy\]\(\.\.\/\.\.\/method\/strategy\/guided\.md\)/, "the link is rewritten for its new depth, soft becoming Guided");
  assert.ok(fs.existsSync(path.resolve(project, "work", "current", "../../method/strategy/guided.md")), "and it resolves");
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
    assert.deepEqual(changedInCommit, ["method/.mde-method.json", "method/VERSION.md", "method/bootstrap.md"]);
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

// The flat-to-hierarchy restructure: definitions move into area folders, often with their links edited.
const FLAT = {
  "metamodel/entity.md": "---\ntype: concept-type\n---\n# Entity\n[Role](role.md)\n",
  "metamodel/requirements.md": "---\ntype: concept-type\n---\n# Requirements\n",
};
const NESTED = {
  "metamodel/entity.md": null,
  "metamodel/requirements.md": null,
  "metamodel/requirements/model/entity.md": "---\ntype: concept-type\n---\n# Entity\n[Role](role.md)\n[Diagram](../diagram.md)\n",
  "metamodel/requirements/README.md": "---\ntype: concept-type\n---\n# Requirements\n",
};

test("files MDE moved into folders are moved in the app when it never changed them, with no duplicates left", () => {
  const { install, project } = setup({ extra: FLAT });
  writeInstall(install, "1.1.0", NESTED);
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.moved.map((m) => `${m.from} -> ${m.to}`).sort(), [
    "metamodel/entity.md -> metamodel/requirements/model/entity.md",
    "metamodel/requirements.md -> metamodel/requirements/README.md",
  ], "a folder README counts as the folder's type, so requirements.md -> requirements/README.md is a move");
  assert.deepEqual(result.plan.added, [], "moved files are not also reported as added");
  assert.deepEqual(result.plan.removedUpstream, [], "nor as removed");
  assert.equal(exists(project, "method", "metamodel", "entity.md"), false, "the old copy is gone");
  assert.equal(read(project, "method", "metamodel", "requirements", "entity.md"), NESTED["metamodel/requirements/model/entity.md"]);
  const baseline = readBaseline(path.join(project, "method"));
  assert.ok(baseline.files["metamodel/requirements/model/entity.md"] && !baseline.files["metamodel/entity.md"]);
  assert.equal(result.reportPath, null, "nothing needs review");
  assert.equal(updateApp({ project, frameworkDir: install }).changed, false, "a second run is a no-op");
});

test("whole folders MDE moved are matched by path, whatever the file type and however common the file name", () => {
  const before = { "defaults/stacks/web.yaml": "name: web\n", "defaults/architecture/api.md": "# API guidance\n" };
  const { install, project } = setup({ extra: before });
  writeInstall(install, "1.1.0", {
    "defaults/stacks/web.yaml": null, "stacks/web.yaml": "name: web\ntargets:\n  - api\n",
    "defaults/architecture/api.md": null, "architecture/api.md": "# API guidance\n",
    "commands/api.md": "# API command\n", // another api.md arriving at the same time
  });
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.moved.map((m) => `${m.from} -> ${m.to}`).sort(), [
    "defaults/architecture/api.md -> architecture/api.md",
    "defaults/stacks/web.yaml -> stacks/web.yaml",
  ]);
  assert.deepEqual(result.plan.added, ["commands/api.md"], "the other api.md is a new file, not a move");
  assert.deepEqual(result.plan.removedUpstream, []);
  assert.equal(read(project, "method", "stacks", "web.yaml"), "name: web\ntargets:\n  - api\n", "an unchanged file takes upstream's new content");
  assert.ok(!exists(project, "method", "defaults", "stacks", "web.yaml") && !exists(project, "method", "defaults", "architecture", "api.md"));
});

test("a moved file the app changed is left at its old path, the new one is added, and it stays reported until merged", () => {
  const { install, project } = setup({ extra: FLAT });
  fs.writeFileSync(path.join(project, "method", "metamodel", "entity.md"), "---\ntype: concept-type\n---\n# Entity\nmy own rule\n");
  writeInstall(install, "1.1.0", NESTED);
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.movedChanged, [{ from: "metamodel/entity.md", to: "metamodel/requirements/model/entity.md" }]);
  assert.match(read(project, "method", "metamodel", "entity.md"), /my own rule/, "the app's changes are not lost");
  assert.ok(exists(project, "method", "metamodel", "requirements", "entity.md"), "the upstream version is added at the new path");
  assert.match(read(project, result.reportPath), /Moved upstream, changed here[\s\S]*git diff --no-index method\/metamodel\/entity\.md method\/metamodel\/requirements\/entity\.md/);
  assert.deepEqual(updateApp({ project, frameworkDir: install }).plan.removedUpstream, ["metamodel/entity.md"], "still reported on the next run");
});

test("an app without a baseline moves files that already match upstream and keeps the others for review", () => {
  const { install, project } = setup({ extra: FLAT });
  fs.rmSync(path.join(project, "method", ".mde-method.json"));
  writeInstall(install, "1.1.0", NESTED);
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.moved.map((m) => m.from), ["metamodel/requirements.md"], "identical to the new upstream file: safe to move");
  assert.deepEqual(result.plan.movedChanged.map((m) => m.from), ["metamodel/entity.md"], "content differs and no baseline to tell why: kept");
});

test("when two old files share a moved file's id, the move is matched to the one in the closest folder", () => {
  const { install, project } = setup({ extra: { "architecture.md": "# Unrelated note\n", "metamodel/architecture.md": "---\ntype: concept-type\n---\n# Architecture\n" } });
  writeInstall(install, "1.1.0", { "architecture.md": null, "metamodel/architecture.md": null, "metamodel/architecture/README.md": "---\ntype: concept-type\n---\n# Architecture\n" });
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.moved, [{ from: "metamodel/architecture.md", to: "metamodel/architecture/README.md" }]);
  assert.deepEqual(result.plan.retired, ["architecture.md"], "the unrelated file is not treated as the move: MDE no longer ships it and it is unchanged, so it is removed");
});

test("a file deleted here stays deleted while MDE ships the same content, and comes back when MDE changes it", () => {
  const { install, project } = setup({ extra: { "targets/app/kept-out.md": "# Kept out\n", "targets/app/rewritten.md": "# Old\n" } });
  fs.rmSync(path.join(project, "method", "targets", "app", "kept-out.md"));
  fs.rmSync(path.join(project, "method", "targets", "app", "rewritten.md"));
  writeInstall(install, "1.1.0", { "targets/app/rewritten.md": "# New shape\n" });
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.removedLocally, ["targets/app/kept-out.md"], "unchanged upstream: the deletion stands");
  assert.deepEqual(result.plan.restored, ["targets/app/rewritten.md"], "changed upstream: the new version is restored");
  assert.equal(exists(project, "method", "targets", "app", "kept-out.md"), false);
  assert.equal(read(project, "method", "targets", "app", "rewritten.md"), "# New shape\n");
  assert.match(fs.readFileSync(path.join(project, result.reportPath), "utf8"), /## Restored[\s\S]*targets\/app\/rewritten\.md/);
});

test("only the latest method-update report is kept", () => {
  const { install, project } = setup();
  fs.writeFileSync(path.join(project, "method", "bootstrap.md"), "# Bootstrap\nlocal edit\n");
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });
  const first = updateApp({ project, frameworkDir: install });
  writeInstall(install, "1.2.0", { "bootstrap.md": "# Bootstrap\nv3\n" });
  const second = updateApp({ project, frameworkDir: install });
  const dir = path.join(project, "work", "current", "method-update");
  assert.notEqual(first.reportPath, second.reportPath);
  assert.ok(!fs.existsSync(path.join(project, first.reportPath)), "the earlier report is gone");
  assert.deepEqual(fs.readdirSync(dir).sort(), [path.basename(second.reportPath), path.basename(second.reportPath, ".md") + "-upstream"].sort(), "one report and its upstream copies");
});

test("Targets are synced again: changed, added, and removed like any Method file", () => {
  const { install, project } = setup({ extra: { "targets/app/y.md": "# Y\nv1\n" } });
  writeInstall(install, "1.1.0", { "targets/app/y.md": "# Y\nv2\n", "targets/app/z.md": "# Z\n" });
  const result = updateApp({ project, frameworkDir: install });
  assert.ok(result.plan.updated.includes("targets/app/y.md") && result.plan.added.includes("targets/app/z.md"));
  assert.equal(read(project, "method", "targets", "app", "y.md"), "# Y\nv2\n");
});

test("a Method file MDE no longer ships is removed when unchanged, kept and reported when changed, and an application's own file is left alone", () => {
  const { install, project } = setup({ extra: { "features/architecture/x.md": "# X\n", "features/architecture/mine.md": "# Mine\n", "targets/verification/v.md": "# V\n" } });
  fs.writeFileSync(path.join(project, "method", "features", "architecture", "mine.md"), "# Mine, edited here\r\n");
  fs.writeFileSync(path.join(project, "method", "features", "architecture", "own.md"), "# The application's own\n");
  // Line endings alone are not a change.
  fs.writeFileSync(path.join(project, "method", "targets", "verification", "v.md"), "# V\r\n");
  writeInstall(install, "1.1.0", { "features/architecture/x.md": null, "features/architecture/mine.md": null, "targets/verification/v.md": null });
  const result = updateApp({ project, frameworkDir: install });
  assert.deepEqual(result.plan.retired.sort(), ["features/architecture/x.md", "targets/verification/v.md"]);
  assert.deepEqual(result.plan.removedUpstream, ["features/architecture/mine.md"], "a changed file is kept and reported");
  assert.ok(!exists(project, "method", "features", "architecture", "x.md") && !exists(project, "method", "targets", "verification"), "unchanged files are gone, with the folders they emptied");
  assert.equal(read(project, "method", "features", "architecture", "mine.md"), "# Mine, edited here\r\n");
  assert.equal(read(project, "method", "features", "architecture", "own.md"), "# The application's own\n", "a file MDE never shipped is the application's own");
});

test("Features sync like any other Method folder: they are the source the Targets are compiled from", () => {
  const { install, project } = setup();
  writeInstall(install, "1.1.0", { "features/api/x.md": "# X\n" });
  const result = updateApp({ project, frameworkDir: install });
  assert.ok(!result.plan.retired.length);
  assert.equal(read(project, "method", "features", "api", "x.md"), "# X\n", "a Feature MDE adds is added to the application");
});

test("an application without the Evidence area gets it: declared in mde.json, with its entry page", () => {
  const { install, project } = setup();
  const manifestPath = path.join(project, "mde.json");
  const manifest = JSON.parse(read(project, "mde.json"));
  delete manifest.evidence;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  fs.rmSync(path.join(project, "evidence"), { recursive: true, force: true });

  const result = updateApp({ project, frameworkDir: install });
  const byPath = Object.fromEntries(result.layout.map((a) => [a.path, a]));
  assert.equal(byPath["mde.json"].kind, "update");
  assert.equal(byPath["evidence/README.md"].kind, "create");
  assert.equal(JSON.parse(read(project, "mde.json")).evidence, "./evidence");
  assert.match(read(project, "evidence", "README.md"), /type: evidence-package/);
  assert.deepEqual(updateApp({ project, frameworkDir: install }).layout, [], "a second run adds nothing");
});

test("findings and guides kept in evidence/ by older applications move to Work and the App area's docs/, with their links rewritten", () => {
  const { install, project } = setup();
  fs.rmSync(path.join(project, "work", "current", "findings.md"), { force: true });
  fs.mkdirSync(path.join(project, "evidence", "docs"), { recursive: true });
  fs.writeFileSync(path.join(project, "evidence", "findings.md"), "# Findings\n\nSee [log](tests/logs/build.log), [spec](../specs/x.md#rule) and [web](https://example.com).\n");
  fs.writeFileSync(path.join(project, "evidence", "docs", "user-guide.md"), "# User guide\n\nSee [findings](../findings.md).\n");

  const result = updateApp({ project, frameworkDir: install });
  const moved = Object.fromEntries(result.layout.filter((a) => a.kind === "migrate").map((a) => [a.path, a.from]));
  assert.equal(moved["work/current/findings.md"], "evidence/findings.md");
  assert.equal(moved["app/docs/user-guide.md"], "evidence/docs/user-guide.md");
  assert.equal(read(project, "work", "current", "findings.md"), "# Findings\n\nSee [log](../../evidence/tests/logs/build.log), [spec](../../specs/x.md#rule) and [web](https://example.com).\n");
  assert.equal(read(project, "app", "docs", "user-guide.md"), "# User guide\n\nSee [findings](../../evidence/findings.md).\n", "links still point where they pointed");
  assert.ok(!exists(project, "evidence", "findings.md") && !exists(project, "evidence", "docs", "user-guide.md"));
});

test("a link to an old per-rigor Strategy file becomes a link to that Strategy's own file", () => {
  const { install, project } = setup();
  const readme = path.join(project, "work", "current", "README.md");
  fs.writeFileSync(readme, "---\ntype: current-work\n---\n\n# Current Work\n\n## Strategy\n\n[Strong Strategy](../../method/defaults/strategies/strong.md)\n\nMore notes.\n");
  const result = updateApp({ project, frameworkDir: install });
  assert.equal(result.layout.find((a) => a.path === "work/current/README.md")?.kind, "update");
  assert.equal(read(project, "work", "current", "README.md"), "---\ntype: current-work\n---\n\n# Current Work\n\n## Strategy\n\n[Guided Strategy](../../method/strategy/guided.md)\n\nMore notes.\n", "only the link changes; strong became Controlled, now Guided");
  assert.ok(!updateApp({ project, frameworkDir: install }).layout.some((a) => a.path === "work/current/README.md"), "a second run changes nothing");
});

test("a link to the one Guided Strategy with a rigor becomes a link to that Strategy's own file", () => {
  const { install, project } = setup();
  const readme = path.join(project, "work", "current", "README.md");
  const before = (link) => `---\ntype: current-work\n---\n\n# Current Work\n\n## Strategy\n\n${link}\n\nMore notes.\n`;
  for (const [link, expected] of [
    ["[Guided Strategy](../../method/strategy/README.md), rigor: **soft**.", "[Guided Strategy](../../method/strategy/guided.md)."],
    ["[Guided Strategy](../../method/strategy/README.md), rigor: **strong**.", "[Guided Strategy](../../method/strategy/guided.md)."],
    ["[Strategy](../../method/strategy/README.md), rigor: **strong**, selected by the user.", "[Guided Strategy](../../method/strategy/guided.md), selected by the user."],
    ["No Strategy selected yet; see the [Strategy catalog](../../method/strategy/README.md).", "No Strategy selected yet; choose [Prototype](../../method/strategy/prototype.md) or [Guided](../../method/strategy/guided.md)."],
  ]) {
    fs.writeFileSync(readme, before(link));
    updateApp({ project, frameworkDir: install });
    assert.equal(read(project, "work", "current", "README.md"), before(expected));
  }
});

test("a Goal and Current Work that name the retired Controlled Strategy name Guided", () => {
  const { install, project } = setup();
  const goal = path.join(project, "work", "goal.md");
  const readme = path.join(project, "work", "current", "README.md");
  fs.writeFileSync(goal, "---\ntype: goal\ntitle: Build it\nstrategy: controlled\n---\n\n# Goal\n\n## Strategy\n\n[Controlled](../method/strategy/controlled.md): verify each stage.\n");
  fs.writeFileSync(readme, "---\ntype: current-work\n---\n\n# Current Work\n\n## Strategy\n\n[Controlled Strategy](../../method/strategy/controlled.md).\n");
  updateApp({ project, frameworkDir: install });
  assert.equal(read(project, "work", "goal.md"), "---\ntype: goal\ntitle: Build it\nstrategy: guided\n---\n\n# Goal\n\n## Strategy\n\n[Guided](../method/strategy/guided.md): verify each stage.\n");
  assert.equal(read(project, "work", "current", "README.md"), "---\ntype: current-work\n---\n\n# Current Work\n\n## Strategy\n\n[Guided Strategy](../../method/strategy/guided.md).\n");
  assert.ok(!updateApp({ project, frameworkDir: install }).layout.some((a) => a.path === "work/goal.md"), "a second run changes nothing");
});

test("an application without findings gets work/current/findings.md", () => {
  const { install, project } = setup();
  fs.rmSync(path.join(project, "work", "current", "findings.md"), { force: true });
  const result = updateApp({ project, frameworkDir: install });
  assert.equal(result.layout.find((a) => a.path === "work/current/findings.md").kind, "create");
  assert.match(read(project, "work", "current", "findings.md"), /\| ID \| Topic \| Severity \| Disposition \|/);
});

test("workbench.json in the App area moves to the project root unchanged; one already at the root is left alone", () => {
  const { install, project } = setup();
  const settings = JSON.stringify({ navigation: { Specs: "specs/requirements" } }, null, 2);
  fs.writeFileSync(path.join(project, "app", "workbench.json"), settings);

  const result = updateApp({ project, frameworkDir: install });
  const move = result.layout.find((a) => a.path === "workbench.json");
  assert.deepEqual([move.kind, move.from], ["migrate", "app/workbench.json"]);
  assert.equal(read(project, "workbench.json"), settings, "its paths are already root-relative, so the content is unchanged");
  assert.ok(!exists(project, "app", "workbench.json"));

  fs.writeFileSync(path.join(project, "app", "workbench.json"), "{}");
  assert.ok(!updateApp({ project, frameworkDir: install }).layout.some((a) => a.path === "workbench.json"), "never overwrites the root file");
  assert.equal(read(project, "workbench.json"), settings);
});

test("update-app removes the slash-command files earlier versions wrote; a command file of the user's own stays", () => {
  const { install, project } = setup();
  const commands = path.join(project, ".claude", "commands");
  fs.mkdirSync(commands, { recursive: true });
  fs.writeFileSync(path.join(commands, "verify.md"), "---\ndescription: The MDE Method's /verify command (method/commands/verify.md).\n---\n\nRead `bootstrap.md`.\n\n$ARGUMENTS\n");
  fs.writeFileSync(path.join(commands, "mine.md"), "---\ndescription: My own command.\n---\n");
  const dry = updateApp({ project, frameworkDir: install, dryRun: true, commit: false });
  assert.deepEqual(dry.retiredCommands, [".claude/commands/verify.md"]);
  assert.ok(exists(commands, "verify.md"), "a dry run removes nothing");
  updateApp({ project, frameworkDir: install, commit: false });
  assert.ok(!exists(commands, "verify.md"), "commands are text now (`mde verify`)");
  assert.ok(exists(commands, "mine.md"), "the user's own command file is left alone");
});

test("update-app converts work/targets.json's first shape to a record per Target and scope; the Goal's scope goes back to goal.md", () => {
  const { install, project } = setup();
  fs.writeFileSync(path.join(project, "work", "targets.json"), JSON.stringify({
    targets: ["business-requirements", "api"], leftOut: { "web-ui": "no UI yet" }, scope: { capabilities: ["sales", "billing"] },
    slices: [{ id: "1", scope: null, stage: "backend", targets: { "business-requirements": { completedAt: "2026-10-08T00:00:00Z" } } }], waived: [],
  }));
  const result = updateApp({ project, frameworkDir: install, commit: false });
  assert.ok(result.layout.some((a) => a.path === "work/targets.json" && a.kind === "migrate"));
  const json = JSON.parse(read(project, "work", "targets.json"));
  assert.deepEqual(json["business-requirements"], { "*": { started: "2026-10-08T00:00:00Z", completed: "2026-10-08T00:00:00Z" } });
  assert.deepEqual(json["web-ui"], { "*": { leftOut: "no UI yet" } });
  assert.match(read(project, "work", "goal.md"), /\nscope:\n  capabilities: \[sales, billing\]\n/);
  assert.ok(!updateApp({ project, frameworkDir: install, commit: false }).layout.some((a) => a.path === "work/targets.json"), "converted once");
});

test("update-app never takes an application back to an older Method, unless asked to", () => {
  const { install, project } = setup();
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });
  assert.equal(updateApp({ project, frameworkDir: install, commit: false }).ok, true);
  writeInstall(install, "1.0.0", { "bootstrap.md": "# Bootstrap\nv1\n" });
  for (const dryRun of [true, false]) {
    const refused = updateApp({ project, frameworkDir: install, dryRun, commit: false });
    assert.equal(refused.ok, false);
    assert.match(refused.error, /Method 1\.0\.0, older than this application's 1\.1\.0/);
  }
  assert.equal(read(project, "method", "VERSION.md").includes("1.1.0"), true, "nothing was written");
  assert.equal(read(project, "method", "bootstrap.md"), "# Bootstrap\nv2\n");
  const back = updateApp({ project, frameworkDir: install, commit: false, allowDowngrade: true });
  assert.equal(back.ok, true);
  assert.equal(read(project, "method", "bootstrap.md"), "# Bootstrap\nv1\n");
});

test("update-app refuses an installed Method copy that is not its source's (a build behind its checkout)", () => {
  const { install, project } = setup();
  writeInstall(install, "1.1.0", { "bootstrap.md": "# Bootstrap\nv2\n" });
  const source = path.join(scratch("mde-source-"), "method");
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, "VERSION.md"), "# Method version\n\n1.2.0\n");
  const refused = updateApp({ project, frameworkDir: install, commit: false, sourceMethodDir: source });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /\(1\.1\.0, .*\) is not its source's \(1\.2\.0, .*npm run build/s);
  assert.equal(read(project, "method", "bootstrap.md"), BASE_FILES["bootstrap.md"], "nothing was written");
  fs.writeFileSync(path.join(source, "VERSION.md"), "# Method version\n\n1.1.0\n");
  assert.equal(updateApp({ project, frameworkDir: install, commit: false, sourceMethodDir: source }).ok, true, "a copy the same as its source updates");
});

test("Method versions compare by x.y.z, a local suffix aside", async () => {
  const { compareMethodVersions } = await import("../../cli/update-app.mjs");
  assert.ok(compareMethodVersions("0.3.135", "0.3.138") < 0);
  assert.ok(compareMethodVersions("0.3.141", "0.3.139") > 0);
  assert.ok(compareMethodVersions("0.3.10", "0.3.9") > 0, "numbers, not text");
  assert.equal(compareMethodVersions("0.3.120+design-json.4", "0.3.120"), 0);
  assert.equal(compareMethodVersions("unknown", "0.3.120"), 0, "no version: nothing refused");
});
