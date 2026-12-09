// The Settings page's server side (src/server/workbench-settings.ts): reads and saves the
// Workbench's own configuration file, keeping every other key, refusing values startup refuses.
// It is arranged by component, from what each family declares in families.json
// (specs/design/workbench/settings.md), and names none itself.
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
  assert.ok(Object.values(described.saved.families).every(Boolean));
  assert.equal(described.components[0].class, "core", "the core first");
  assert.deepEqual(described.components[0].settings.map((p) => p.key), ["edit", "changedFiles", "searchIndex", "logs", "diagramLayout"]);
  const ai = described.components.find((c) => c.id === "ai-assist");
  assert.equal(ai.switch, "aiAssist", "AI Assist's switch is its own setting");
  assert.deepEqual(ai.settings.map((p) => p.key), ["aiAssist"]);
  assert.ok(described.components.every((c) => typeof c.on === "boolean" && Array.isArray(c.settings) && Array.isArray(c.views)));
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

test("the older navigation key is read as hidden tools, and the next save writes it as tools and drops it", (t) => {
  const dir = scratch(t);
  const file = path.join(dir, "workbench.config.json");
  fs.writeFileSync(file, JSON.stringify({ navigation: { theme: false, changedFilesList: false, search: true, gone: false } }));
  const settings = settingsFor(dir);
  const hidden = { "footer-tools": { "core.theme": { hidden: true } }, "panel-sections": { "core.changed-files": { hidden: true } } };
  assert.deepEqual(settings.describe().display.tools, hidden);
  settings.save({ views: { graph: false } });
  const written = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal("navigation" in written, false);
  assert.deepEqual(written.tools, hidden);
  assert.throws(() => settings.save({ navigation: { theme: false } }), (e) => e.status === 400 && /tools now/.test(e.message));
});

test("a value startup would refuse is refused, and the file is left as it was", (t) => {
  const dir = scratch(t);
  const settings = settingsFor(dir);
  assert.throws(() => settings.save({ plugins: { searchIndex: "cloud" } }), (e) => e.status === 400);
  assert.throws(() => settings.save({ plugins: { colour: "red" } }), (e) => e.status === 400 && /Not a Workbench setting/.test(e.message));
  assert.throws(() => settings.save({ families: { nonsense: false } }), (e) => e.status === 400);
  assert.throws(() => settings.save({ families: { shell: false } }), (e) => e.status === 400, "the core cannot be switched off");
  assert.throws(() => settings.save({ plugins: { edit: "yes" } }), (e) => e.status === 400 && /true or false/.test(e.message));
  assert.throws(() => settings.save({ plugins: { aiAssist: "maybe" } }), (e) => e.status === 400 && /"live", "demo" or "off"/.test(e.message), "checked against its family's declaration");
  assert.equal(fs.existsSync(path.join(dir, "workbench.config.json")), false);
});

test("views: each declared by its family, every one on at first; the file keeps only what is off", (t) => {
  const dir = scratch(t);
  const file = path.join(dir, "workbench.config.json");
  const settings = settingsFor(dir);
  const first = settings.describe();
  assert.deepEqual(first.views.map((v) => `${v.family}:${v.key}`),
    ["shell:types", "shell:tags", "shell:graph", "annotations:annotations", "review:timeline", "review:releases", "engineering-views:roles", "engineering-views:notes"]);
  assert.ok(first.views.every((v) => v.links), "the client hides what opens each by these");
  assert.ok(Object.values(first.display.views).every(Boolean));
  assert.deepEqual(first.components.find((c) => c.id === "review").views.map((v) => v.key), ["timeline", "releases"], "shown with its component");

  const saved = settings.save({ views: { timeline: false, graph: true } });
  assert.equal(saved.display.views.timeline, false);
  assert.equal(saved.restartNeeded, false, "views need no restart");
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).views, { timeline: false });

  settings.save({ views: { timeline: true } });
  assert.equal("views" in JSON.parse(fs.readFileSync(file, "utf8")), false, "nothing off, no key");
});

test("a view no family declares any more is dropped on save; an unknown view, or a value not true or false, is refused", (t) => {
  const dir = scratch(t);
  const file = path.join(dir, "workbench.config.json");
  fs.writeFileSync(file, JSON.stringify({ views: { current: false, graph: false } }));
  const settings = settingsFor(dir);
  settings.save({ views: { tags: false } });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).views, { graph: false, tags: false });
  assert.throws(() => settings.save({ views: { settings: false } }), (e) => e.status === 400, "Settings itself cannot be turned off");
  assert.throws(() => settings.save({ views: { graph: "no" } }), (e) => e.status === 400);
});

test("a read-only site saves nothing", (t) => {
  const dir = scratch(t);
  const settings = new WorkbenchSettings(loadWorkbenchConfig({ project: dir, site: true }), { project: dir });
  assert.equal(settings.describe().canSave, false);
  assert.throws(() => settings.save({ plugins: { edit: true } }), (e) => e.status === 403);
});

test("the tools' arrangement (the customizer): kept as sent, only what differs; left alone by other saves; refused when malformed", (t) => {
  const dir = scratch(t);
  const file = path.join(dir, "workbench.config.json");
  const settings = settingsFor(dir);
  assert.deepEqual(settings.describe().display.tools, {}, "nothing arranged: every tool in its own place");
  assert.deepEqual(settings.describe().toolBlocks, ["document-tools", "tree-tools", "details-sections", "title-tools", "header-tools", "footer-tools", "panel-sections"]);

  const arranged = { "document-tools": { "core.contents": { order: 5 }, "entity-data-live": { hidden: true }, "core.edit": { hidden: false } } };
  const described = settings.save({ tools: arranged });
  const kept = { "document-tools": { "core.contents": { order: 5 }, "entity-data-live": { hidden: true } } };
  assert.deepEqual(described.display.tools, kept, "a tool shown in its own place is not kept");
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).tools, kept);

  settings.save({ views: { graph: false } });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).tools, kept, "a save without tools leaves them");

  settings.save({ tools: {} });
  assert.equal("tools" in JSON.parse(fs.readFileSync(file, "utf8")), false, "nothing arranged: no key");

  for (const bad of [[], { "side-panel": {} }, { "tree-tools": { "a b": {} } }, { "tree-tools": { a: { order: -1 } } }, { "tree-tools": { a: { colour: "red" } } }]) {
    assert.throws(() => settings.save({ tools: bad }), (error) => error.status === 400, JSON.stringify(bad));
  }
});
