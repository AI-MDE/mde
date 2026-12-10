import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadWorkbenchConfig } from "../src/server/workbench-config.ts";

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "mde-wbconfig-"));
const writeConfig = (dir, config) => { fs.writeFileSync(path.join(dir, "workbench.config.json"), JSON.stringify(config)); return dir; };

test("no configuration file: every plugin on but Changed files, every project allowed", () => {
  const dir = scratch();
  const config = loadWorkbenchConfig({ project: dir });
  assert.equal(config.file, null);
  assert.deepEqual(config.plugins, { changedFiles: false, edit: true, aiAssist: "live", logs: true, searchIndex: "memory", diagramLayout: "elk" });
  assert.equal(config.site, false);
  assert.ok(config.allows(path.join(os.tmpdir(), "anything")));
});

test("workbench.config.json in the project folder switches plugins one by one", () => {
  const dir = writeConfig(scratch(), { plugins: { changedFiles: false, aiAssist: "demo", logs: false } });
  const config = loadWorkbenchConfig({ project: dir });
  assert.equal(config.file, path.join(dir, "workbench.config.json"));
  assert.deepEqual(config.plugins, { changedFiles: false, edit: true, aiAssist: "demo", logs: false, searchIndex: "memory", diagramLayout: "elk" });
});

test("plugins.searchIndex chooses content search: memory (the default), disk or off; anything else is an error", () => {
  for (const mode of ["memory", "disk", "off"]) {
    assert.equal(loadWorkbenchConfig({ project: writeConfig(scratch(), { plugins: { searchIndex: mode } }) }).plugins.searchIndex, mode);
  }
  assert.throws(() => loadWorkbenchConfig({ project: writeConfig(scratch(), { plugins: { searchIndex: true } }) }), /plugins\.searchIndex must be "memory", "disk" or "off"/);
});

test("the site preset, from the file or --site, switches every plugin off and AI Assist to demo", () => {
  const off = { changedFiles: false, edit: false, aiAssist: "demo", logs: false, searchIndex: "memory", diagramLayout: "elk" };
  const fromFile = writeConfig(scratch(), { site: true, plugins: { edit: true } });
  assert.deepEqual(loadWorkbenchConfig({ project: fromFile }).plugins, off, "the preset wins over the plugins");
  assert.deepEqual(loadWorkbenchConfig({ project: scratch(), site: true }).plugins, off);
});

test("--config names the file; a named file that cannot be read is an error, not 'all on'", () => {
  const dir = writeConfig(scratch(), { plugins: { aiAssist: "off" } });
  assert.equal(loadWorkbenchConfig({ config: path.join(dir, "workbench.config.json") }).plugins.aiAssist, "off");
  assert.throws(() => loadWorkbenchConfig({ config: path.join(dir, "missing.json") }), /could not be read/);
});

test("access: folders allow only those projects; accessRoot allows any project inside it", () => {
  const root = scratch();
  const listed = loadWorkbenchConfig({ project: writeConfig(scratch(), { accessRoot: root, folders: ["hr", "crm"] }) });
  assert.ok(listed.allows(path.join(root, "hr")));
  assert.ok(listed.allows(path.join(root, "crm", "mde.json")), "a project's mde.json counts as its folder");
  assert.ok(!listed.allows(path.join(root, "finance")), "inside the root, but not listed");
  const rooted = loadWorkbenchConfig({ project: writeConfig(scratch(), { accessRoot: root }) });
  assert.ok(rooted.allows(path.join(root, "finance")));
  assert.ok(!rooted.allows(path.join(os.tmpdir(), "elsewhere")), "outside the root");
});
