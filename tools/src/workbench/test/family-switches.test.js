// Switching plugin families on and off (workbench.config.json's "families"; families.ts's
// FamilySwitches; work/workbench enhancements.md, section 3.1.2): what the configuration accepts,
// how "aiAssist": "off" and "families": { "ai-assist": false } are one switch, what /api/families
// tells the client, and that a family switched off builds no server plugin.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadWorkbenchConfig } from "../src/server/workbench-config.ts";
import { FamilyId, FamilyManifest, FamilySwitches } from "../src/server/families.ts";
import { FamilyServerPlugins } from "../src/server/family-plugins/index.ts";

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "mde-families-"));
const configFor = (config) => {
  const dir = scratch();
  fs.writeFileSync(path.join(dir, "workbench.config.json"), JSON.stringify(config));
  return loadWorkbenchConfig({ project: dir });
};
const manifest = FamilyManifest.load();

test("no configuration: every family is on", () => {
  const { families } = loadWorkbenchConfig({ project: scratch() });
  for (const family of manifest.families) assert.ok(families.isOn(family.id), family.id);
  assert.deepEqual(families.offIds(), []);
});

test("\"families\": false switches a family off; true or absent leaves it on", () => {
  const { families } = configFor({ families: { review: false, annotations: true } });
  assert.equal(families.isOn(FamilyId.Review), false);
  assert.equal(families.isOn(FamilyId.Annotations), true);
  assert.equal(families.isOn(FamilyId.EngineeringViews), true);
  assert.deepEqual(families.offIds(), [FamilyId.Review]);
});

test("the core cannot be switched off, and an unknown family or a non-boolean is an error", () => {
  assert.throws(() => configFor({ families: { shell: false } }), /core and cannot be switched off/);
  assert.throws(() => configFor({ families: { reviews: false } }), /unknown family "reviews"/);
  assert.throws(() => configFor({ families: { review: "off" } }), /must be true or false/);
  assert.throws(() => configFor({ families: ["review"] }), /must be an object/);
  assert.doesNotThrow(() => configFor({ families: { shell: true } }), "naming the core as on is harmless");
});

test("\"aiAssist\": \"off\" and \"families\": { \"ai-assist\": false } are one switch", () => {
  const byPlugin = configFor({ plugins: { aiAssist: "off" } });
  assert.equal(byPlugin.families.isOn(FamilyId.AiAssist), false);
  const byFamily = configFor({ families: { "ai-assist": false } });
  assert.equal(byFamily.plugins.aiAssist, "off");
  assert.equal(configFor({}).plugins.aiAssist, "live", "neither: AI Assist is live as before");
});

test("the site preset leaves the families as configured", () => {
  const config = configFor({ site: true, families: { review: false } });
  assert.equal(config.site, true);
  assert.deepEqual(config.families.offIds(), [FamilyId.Review]);
  assert.equal(config.plugins.aiAssist, "demo", "the preset's AI Assist demo is unchanged");
});

test("/api/families: every family, its class and client modules, and whether it is on", () => {
  const described = FamilySwitches.fromConfig({ review: false }, [], manifest).describe();
  assert.deepEqual(described.families.map((f) => f.id), manifest.families.map((f) => f.id));
  const review = described.families.find((f) => f.id === FamilyId.Review);
  assert.equal(review.on, false);
  assert.deepEqual(review.client, manifest.get(FamilyId.Review).client);
  assert.equal(described.families.find((f) => f.id === FamilyId.Shell).on, true);
});

test("a family switched off cannot be opened by its URL: its pages and scripts are not served", () => {
  const switches = FamilySwitches.fromConfig({ "entity-data": false, review: false }, [], manifest);
  assert.ok(switches.isPublicPathOff("/entity-data.html"), "the Entity Data window");
  assert.ok(switches.isPublicPathOff("/workbench/entity-data-app.js"), "under /workbench/ too");
  assert.ok(switches.isPublicPathOff("/views/review.js"));
  assert.ok(switches.isPublicPathOff("/views%2Freview.js"), "an escaped path is decoded first");
  assert.ok(!switches.isPublicPathOff("/index.html"), "the core's page");
  assert.ok(!switches.isPublicPathOff("/families/annotations/annotations.js"), "a family that is on");
  assert.ok(!switches.isPublicPathOff("/style.css"), "a file no family lists");
  assert.ok(!switches.isPublicPathOff("/%E0%A4%A"), "a malformed escape is no family's file");
  assert.ok(!FamilySwitches.allOn(manifest).isPublicPathOff("/entity-data.html"), "every family on");
});

test("a family switched off builds no server plugin", () => {
  const allPluginFamiliesOff = Object.fromEntries(manifest.families.filter((f) => !manifest.isCore(f)).map((f) => [f.id, false]));
  const switches = FamilySwitches.fromConfig(allPluginFamiliesOff, [], manifest);
  // No plugin is built, so the core services are never touched.
  const registry = new FamilyServerPlugins(/** @type {any} */ ({ ctx: null, fileService: null }), switches);
  assert.deepEqual(registry.plugins, []);
  assert.equal(registry.runningApp, null);
});
