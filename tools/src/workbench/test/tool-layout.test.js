// The Workbench customizer, first release: the tools in the page's named blocks, shown or hidden
// and in what order, for the whole Workbench (workbench.config.json "tools"). Client side
// (public/workbench/core/ui/ToolLayout.js): applying an arrangement to the page, listing the tools,
// and turning what the user arranged into what the file keeps. Server side: workbench-settings.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ToolLayout } from "../public/workbench/core/ui/ToolLayout.js";
import { Slot } from "../public/workbench/core/ui/Slot.js";

const clientRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "workbench");
const read = (file) => fs.readFileSync(path.join(clientRoot, file), "utf8");

// Just enough of the DOM: a block whose children can be read, reordered and flagged.
class FakeElement {
  constructor(dataset = {}, title = null) { this.dataset = { ...dataset }; this.flags = new Set(); this.title = title; this.children = []; }
  getAttribute(name) { return name === "title" ? this.title : null; }
  toggleAttribute(name, on) { if (on) this.flags.add(name); else this.flags.delete(name); }
  hasAttribute(name) { return this.flags.has(name); }
  append(...elements) { this.appended = (this.appended || 0) + 1; this.children = elements; }
}
class FakePage {
  constructor(slots) { this.slots = slots; }
  querySelectorAll() { return this.slots; }
}
const tool = (id, order, extra = {}) => new FakeElement({ slotItem: id, ...(order === undefined ? {} : { slotOrder: String(order) }), ...extra });
const block = (name, ...children) => Object.assign(new FakeElement({ slot: name }), { children });

test("an arrangement moves and hides tools; a tool's elements stay together; nothing moves when nothing changed", () => {
  const live = tool("entity-data-live", 5, { family: "entity-data", slotLabel: "Live" });
  const annotate = tool("annotations-toolbar", 10, { family: "annotations" });
  const suggest = tool("annotations-toolbar", 10, { family: "annotations" });
  const edit = tool("core.edit", 100, { slotLabel: "Edit" });
  const save = tool("core.edit", 100);
  const contents = tool("core.contents", 110);
  const docTools = block(Slot.DocumentTools, live, annotate, suggest, edit, save, contents);
  const page = new FakePage([docTools]);

  new ToolLayout().apply(page);
  assert.equal(docTools.appended, undefined, "in their own places already: not moved");

  const layout = new ToolLayout({ [Slot.DocumentTools]: { "core.contents": { order: 1 }, "entity-data-live": { hidden: true } } });
  layout.apply(page);
  assert.deepEqual(docTools.children, [contents, live, annotate, suggest, edit, save]);
  assert.equal(live.hasAttribute("data-slot-hidden"), true);
  assert.equal(contents.dataset.slotOwnOrder, "110", "its own place is kept");

  layout.update({}).apply(page);
  assert.deepEqual(docTools.children, [live, annotate, suggest, edit, save, contents], "back in its own place");
  assert.equal(live.hasAttribute("data-slot-hidden"), false);
});

test("describe lists each block's tools once, in place, with label, family and own position", () => {
  const page = new FakePage([
    block(Slot.DocumentTools, tool("core.edit", 100, { slotLabel: "Edit" }), tool("core.edit", 100), tool("core.stacked-pages", 120, { slotLabel: "Stacked pages" })),
    block(Slot.TreeTools, Object.assign(tool("annotations-count", 10, { family: "annotations" }), { title: "Annotations" })),
  ]);
  const described = new ToolLayout({ [Slot.DocumentTools]: { "core.stacked-pages": { order: 50, hidden: true } } }).describe(page);
  assert.deepEqual(described, [
    { block: Slot.DocumentTools, tools: [
      { id: "core.stacked-pages", label: "Stacked pages", family: "shell", ownOrder: 120, order: 50, hidden: true },
      { id: "core.edit", label: "Edit", family: "shell", ownOrder: 100, order: 100, hidden: false },
    ] },
    { block: Slot.TreeTools, tools: [{ id: "annotations-count", label: "Annotations", family: "annotations", ownOrder: 10, order: 10, hidden: false }] },
  ]);
});

test("what the file keeps of a block: nothing for the tools' own places; hidden ones; every position once moved", () => {
  const own = [{ id: "a", ownOrder: 5 }, { id: "b", ownOrder: 10 }, { id: "c", ownOrder: 100 }].map((row) => ({ ...row, hidden: false }));
  assert.deepEqual(ToolLayout.blockArrangement(own), {});
  assert.deepEqual(ToolLayout.blockArrangement(own.map((row) => ({ ...row, hidden: row.id === "b" }))), { b: { hidden: true } });
  assert.deepEqual(ToolLayout.blockArrangement([own[2], own[0], own[1]]), { c: { order: 10 }, a: { order: 20 }, b: { order: 30 } });
});

test("every tool in the page can be named: the core's carry an id and a label, the components' a label", () => {
  const html = read("index.html");
  for (const id of ["docEditToggle", "docEditSave", "docEditCancel", "docTocToggle", "docStackToggle", "pageReview"]) {
    assert.match(html, new RegExp(`id="${id}"[^>]*data-slot-item="[a-z.-]+"`), `${id} has its tool id`);
  }
  for (const item of ["core.edit", "core.contents", "core.stacked-pages", "review-feedback"]) {
    assert.match(html, new RegExp(`data-slot-item="${item.replace(".", "\\.")}" data-slot-label="[^"]+"`), `${item} has its label`);
  }
  for (const file of ["families/annotations/AnnotationsChrome.js", "families/entity-data/EntityDataTools.js"]) {
    for (const line of read(file).split("\n").filter((l) => l.includes("slots.register("))) assert.match(line, /label: "[^"]+"/, `${file}: ${line.trim()}`);
  }
  assert.match(read("style.css"), /\[data-slot-hidden\]\s*\{\s*display:\s*none !important;/);
  assert.match(read("core/ui/PageSlots.js"), /ToolLayout\.shared\.apply\(this\.document\)/, "applied once the tools are in");
  assert.match(read("services/nav-preferences.js"), /ToolLayout\.shared\.update\(/, "the saved arrangement reaches the page on load and on save");
  assert.match(read("views/settings-view.js"), /ToolLayout\.shared\.describe\(document\)/, "Settings lists the page's tools");
});

test("Customize mode: a tool moves by a step or by a drop, only within its block; a click hides or shows it", async () => {
  globalThis.CSS ??= { escape: (s) => s };
  const { CustomizeMode } = await import("../public/workbench/components/customize-mode.js");
  const page = { querySelectorAll: () => [], querySelector: () => null, body: { dataset: {} } };
  const mode = new CustomizeMode({ document: page });
  const row = (id, ownOrder) => ({ id, ownOrder, hidden: false });
  mode.rows = new Map([[Slot.DocumentTools, [row("live", 5), row("core.edit", 100), row("core.contents", 110)]], [Slot.TreeTools, [row("count", 10)]]]);
  const ids = () => mode.rows.get(Slot.DocumentTools).map((r) => r.id);

  mode.step(Slot.DocumentTools, "core.contents", -1);
  assert.deepEqual(ids(), ["live", "core.contents", "core.edit"]);
  mode.step(Slot.DocumentTools, "live", -1);
  assert.deepEqual(ids(), ["live", "core.contents", "core.edit"], "the first stays first");
  mode.place(Slot.DocumentTools, "live", "core.edit", true);
  assert.deepEqual(ids(), ["core.contents", "core.edit", "live"]);
  mode.place(Slot.DocumentTools, "count", "core.edit", false);
  assert.deepEqual(ids(), ["core.contents", "core.edit", "live"], "a tool of another block is not placed here");
  mode.toggle(Slot.DocumentTools, "core.edit");
  assert.equal(mode.rows.get(Slot.DocumentTools)[1].hidden, true);
  assert.deepEqual(ToolLayout.blockArrangement(mode.rows.get(Slot.DocumentTools)),
    { "core.contents": { order: 10 }, "core.edit": { hidden: true, order: 20 }, live: { order: 30 } }, "what Save writes, as the Tools tab would");
});

test("Customize mode is offered in the footer and in Settings → Tools, hidden until the Workbench may save", () => {
  assert.match(read("index.html"), /<button id="customizeBtn"[^>]*\bhidden\b/);
  const app = read("app.js");
  assert.match(app, /CustomizeMode\.shared = new CustomizeMode\(\{ document, pageMode \}\)/);
  assert.ok(app.indexOf("new PageSlots(document, extensions).mount()") < app.indexOf("new CustomizeMode("), "after the tools are in the page");
  assert.match(read("views/settings-view.js"), /data-tool-customize/);
  const mode = read("components/customize-mode.js");
  assert.match(mode, /pageMode\?\.enter\(CUSTOMIZE_MODE\)/, "the page knows it is being customized");
  assert.match(mode, /stopImmediatePropagation\(\)/, "no click reaches a tool while customizing");
  assert.match(mode, /event\.key === "Escape"/, "Escape cancels");
  assert.match(read("style.css"), /body\[data-customizing\] \[data-customize-handle\]\[data-slot-hidden\]/, "a hidden tool shows faded while customizing");
});

test("the header's, footer's and right panel's controls are tools of named blocks, as the older navigation key names them", () => {
  const html = read("index.html");
  for (const [block, ids] of Object.entries({
    "title-tools": ["core.project-switcher"],
    "header-tools": ["review-picker", "core.search", "core.current-user"],
    "footer-tools": ["core.theme"],
    "panel-sections": ["core.changed-files"],
  })) {
    assert.match(html, new RegExp(`data-slot="${block}"`), `${block} is declared`);
    for (const id of ids) assert.match(html, new RegExp(`data-slot-item="${id.replace(".", "\\.")}" data-slot-label="[^"]+"`), `${id} is a named tool`);
  }
  const layout = fs.readFileSync(path.join(clientRoot, "..", "..", "src", "server", "tool-layout.ts"), "utf8");
  for (const id of ["core.project-switcher", "review-picker", "core.search", "core.current-user", "core.theme", "core.changed-files"]) {
    assert.ok(layout.includes(`"${id}"`), `the older navigation key maps to ${id}`);
  }
});

test("Settings names no component: it draws what each family declares and the page's tools", () => {
  const server = fs.readFileSync(path.join(clientRoot, "..", "..", "src", "server", "workbench-settings.ts"), "utf8");
  const settingsView = read("views/settings-view.js");
  const form = settingsView.slice(settingsView.indexOf("class WorkbenchSettingsForm"), settingsView.indexOf("class NavigationFileForm"));
  const component = /annotation|review|ai-?assist|aiAssist|entity|timeline|releases|engineering|roles|running-app/i;
  for (const [name, source] of [["workbench-settings.ts", server], ["settings-view.js (the Plugins and tools form)", form], ["nav-preferences.js", read("services/nav-preferences.js")]]) {
    const line = source.split("\n").find((l) => component.test(l));
    assert.equal(line, undefined, `${name} names a component: ${line?.trim()}`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(clientRoot, "..", "..", "families.json"), "utf8"));
  const ai = manifest.families.find((f) => f.id === "ai-assist");
  assert.ok(ai.settings.some((setting) => setting.key === ai.switch), "AI Assist declares its own switch setting");
  assert.ok(manifest.families.find((f) => f.id === "review").views.some((view) => view.key === "timeline"), "review declares its views");
});
