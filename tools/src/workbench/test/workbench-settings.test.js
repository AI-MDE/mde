// The Settings page's server side (src/server/workbench-settings.ts): reads and saves the
// Workbench's own configuration file, keeping every other key, refusing values startup refuses.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadWorkbenchConfig } from "../src/server/workbench-config.ts";
import { WorkbenchSettings } from "../src/server/workbench-settings.ts";

const scratch = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-settings-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const settingsFor = (dir) => new WorkbenchSettings(loadWorkbenchConfig({ project: dir }), { project: dir });

test("with no file: every plugin and family on, the file it would create named, nothing to restart for", (t) => {
  const dir = scratch(t);
  const described = settingsFor(dir).describe();
  assert.equal(described.file, path.join(dir, "workbench.config.json"));
  assert.equal(described.exists, false);
  assert.equal(described.canSave, true);
  assert.equal(described.restartNeeded, false);
  assert.equal(described.saved.plugins.edit, true);
  assert.ok(described.families.length > 0 && described.families.every((f) => f.class !== "core"), "plugin families only");
  assert.ok(Object.values(described.saved.families).every(Boolean));
  assert.deepEqual(described.plugins.map((p) => p.key), ["edit", "changedFiles", "aiAssist", "searchIndex", "logs"]);
});

test("saving writes plugins and families, keeps every other key, and says a restart is needed", (t) => {
  const dir = scratch(t);
  const file = path.join(dir, "workbench.config.json");
  fs.writeFileSync(file, JSON.stringify({ $comment: "mine", port: 4000, accessRoot: ".", plugins: { logs: false } }));
  const settings = settingsFor(dir);
  const described = settings.save({ plugins: { searchIndex: "disk", edit: false }, families: { review: false } });
  const written = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual({ $comment: written.$comment, port: written.port, accessRoot: written.accessRoot }, { $comment: "mine", port: 4000, accessRoot: "." });
  assert.deepEqual(written.plugins, { logs: false, searchIndex: "disk", edit: false });
  assert.deepEqual(written.families, { review: false });
  assert.equal(described.saved.plugins.searchIndex, "disk");
  assert.equal(described.saved.families.review, false);
  assert.equal(described.running.plugins.searchIndex, "memory", "this process still runs with what it started with");
  assert.equal(described.restartNeeded, true);
});

test("with an apply hook, saved plugins and families run at once: no restart, and only when they changed", (t) => {
  const dir = scratch(t);
  const config = loadWorkbenchConfig({ project: dir });
  let applied = 0;
  const settings = new WorkbenchSettings(config, { project: dir }, async () => { applied++; });
  const same = settings.save({ plugins: { edit: true }, views: { graph: false } });
  assert.equal(same.applied, false, "nothing running changed: nothing rebuilt");
  assert.equal(applied, 0);
  const described = settings.save({ plugins: { changedFiles: false }, families: { review: false } });
  assert.equal(described.applied, true);
  assert.equal(applied, 1, "the projects are rebuilt");
  assert.equal(config.plugins.changedFiles, false, "the running configuration is the saved one");
  assert.equal(described.running.families.review, false);
  assert.equal(described.restartNeeded, false);
});

test("the right panel's Changed files list is a control that may be hidden", (t) => {
  const settings = settingsFor(scratch(t));
  const control = settings.describe().navigation.find((c) => c.key === "changedFilesList");
  assert.equal(control?.place, "Right panel");
  assert.equal(settings.save({ navigation: { changedFilesList: false } }).display.navigation.changedFilesList, false);
});

test("a value startup would refuse is refused, and the file is left as it was", (t) => {
  const dir = scratch(t);
  const settings = settingsFor(dir);
  assert.throws(() => settings.save({ plugins: { searchIndex: "cloud" } }), (e) => e.status === 400);
  assert.throws(() => settings.save({ plugins: { colour: "red" } }), (e) => e.status === 400 && /Not a Workbench plugin/.test(e.message));
  assert.throws(() => settings.save({ families: { nonsense: false } }), (e) => e.status === 400);
  assert.throws(() => settings.save({ families: { shell: false } }), (e) => e.status === 400, "the core cannot be switched off");
  assert.equal(fs.existsSync(path.join(dir, "workbench.config.json")), false);
});

test("navigation controls and views: every one shown at first; the file keeps only what is hidden", (t) => {
  const dir = scratch(t);
  const file = path.join(dir, "workbench.config.json");
  const settings = settingsFor(dir);
  const first = settings.describe();
  assert.ok(first.navigation.length > 0 && first.views.length > 0);
  assert.ok(Object.values(first.display.navigation).every(Boolean) && Object.values(first.display.views).every(Boolean));
  assert.ok(first.navigation.every((c) => c.selector) && first.views.every((v) => v.links), "the client hides them by these");

  const saved = settings.save({ navigation: { theme: false, search: true }, views: { timeline: false } });
  assert.equal(saved.display.navigation.theme, false);
  assert.equal(saved.display.navigation.search, true);
  assert.equal(saved.display.views.timeline, false);
  assert.equal(saved.restartNeeded, false, "navigation and views need no restart");
  let written = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(written.navigation, { theme: false });
  assert.deepEqual(written.views, { timeline: false });

  settings.save({ navigation: { theme: true }, views: { timeline: true } });
  written = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal("navigation" in written, false, "nothing hidden, no key");
  assert.equal("views" in written, false);
});

test("a view's button is not also a navigation control; a key no longer offered is dropped on save", (t) => {
  const dir = scratch(t);
  const file = path.join(dir, "workbench.config.json");
  fs.writeFileSync(file, JSON.stringify({ navigation: { graph: false, theme: false } }));
  const settings = settingsFor(dir);
  const described = settings.describe();
  const controls = described.navigation.map((c) => c.key);
  for (const view of described.views) assert.ok(!controls.includes(view.key), `${view.key} is offered once, as a view`);
  assert.ok(described.navigation.every((c) => c.place), "each control says where it is");
  assert.equal(described.plugins.find((p) => p.key === "aiAssist").family, "ai-assist", "AI Assist is shown with its family, once");
  settings.save({ views: { graph: false } });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).navigation, { theme: false }, "the old Graph button key is gone");
});

test("an unknown navigation control or view, or a value not true or false, is refused", (t) => {
  const dir = scratch(t);
  const settings = settingsFor(dir);
  assert.throws(() => settings.save({ navigation: { sidebar: false } }), (e) => e.status === 400 && /navigation control/.test(e.message));
  assert.throws(() => settings.save({ views: { settings: false } }), (e) => e.status === 400, "Settings itself cannot be turned off");
  assert.throws(() => settings.save({ views: { graph: "no" } }), (e) => e.status === 400);
  assert.equal(fs.existsSync(path.join(dir, "workbench.config.json")), false);
});

test("a read-only site saves nothing", (t) => {
  const dir = scratch(t);
  const settings = new WorkbenchSettings(loadWorkbenchConfig({ project: dir, site: true }), { project: dir });
  assert.equal(settings.describe().canSave, false);
  assert.throws(() => settings.save({ plugins: { edit: true } }), (e) => e.status === 403);
});
