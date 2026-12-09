// The core's ways for a component to reach the page and the others (core/ui/PageSlots.js,
// core/Commands.js, core/PageMode.js; specs/architecture/workbench.md): its chrome goes
// into the page's named slots, its actions are commands run by id, and its work on the page is a
// page mode. index.html declares every slot, and names no component's chrome that moved out.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ClientExtensions } from "../public/workbench/core/extensions/ClientExtensions.js";
import { WorkbenchEvent } from "../public/workbench/core/extensions/WorkbenchEvent.js";
import { Commands } from "../public/workbench/core/Commands.js";
import { PageMode } from "../public/workbench/core/PageMode.js";
import { PageSlots } from "../public/workbench/core/ui/PageSlots.js";
import { Slot } from "../public/workbench/core/ui/Slot.js";
import { CurrentDocument } from "../public/workbench/core/CurrentDocument.js";
import { DocumentInfo } from "../public/workbench/core/DocumentInfo.js";

const clientRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "workbench");
const read = (file) => fs.readFileSync(path.join(clientRoot, file), "utf8");

// Just enough of the DOM for PageSlots: elements with children, dataset and insertBefore.
class FakeElement {
  constructor(tag, attributes = {}) { this.tag = tag; this.children = []; this.dataset = { ...attributes }; this.attributes = {}; }
  insertBefore(child, before) {
    const at = before ? this.children.indexOf(before) : -1;
    if (at < 0) this.children.push(child); else this.children.splice(at, 0, child);
  }
  appendChild(child) { this.children.push(child); }
  getAttribute(name) { return this.attributes[name] ?? null; }
}
class FakeDocument {
  constructor(slots) { this.head = new FakeElement("head"); this.slots = slots; }
  querySelector(selector) { return this.slots[/data-slot="([^"]+)"/.exec(selector)?.[1]] || null; }
  querySelectorAll() { return this.head.children; }
  createElement(tag) { return new FakeElement(tag); }
}

test("page slots: each component's chrome goes into its slot, in order, tagged with its owner; its stylesheet is linked once", () => {
  const toolbar = new FakeElement("div");
  const written = new FakeElement("button", { name: "written in index.html" });
  toolbar.appendChild(written);
  const document = new FakeDocument({ [Slot.DocumentTools]: toolbar });
  const extensions = new ClientExtensions();
  extensions.slots.register("entity-data", { id: "live", slot: Slot.DocumentTools, order: 200, render: () => new FakeElement("button", { name: "live" }) });
  extensions.slots.register("annotations", { id: "annotate", slot: Slot.DocumentTools, order: 10, render: () => [new FakeElement("button", { name: "annotate" }), new FakeElement("button", { name: "suggest" })] });
  extensions.slots.register("review", { id: "nothing", slot: Slot.DocumentTools, render: () => null });
  extensions.slots.register("review", { id: "lost", slot: "no.such.slot", render: () => new FakeElement("div") });
  extensions.styles.register("annotations", "/families/annotations/annotations.css");
  extensions.styles.register("annotations", "/families/annotations/annotations.css");

  const errors = []; const report = console.error; console.error = (...a) => errors.push(a.join(" "));
  try { new PageSlots(document, extensions).mount(); } finally { console.error = report; }

  assert.deepEqual(toolbar.children.map((e) => e.dataset.name), ["annotate", "suggest", "written in index.html", "live"]);
  assert.deepEqual(toolbar.children.map((e) => e.dataset.family), ["annotations", "annotations", undefined, "entity-data"]);
  assert.equal(toolbar.children[0].dataset.slotItem, "annotate");
  assert.equal(document.head.children.length, 1, "a stylesheet is linked once");
  assert.equal(document.head.children[0].href, "/families/annotations/annotations.css");
  assert.match(errors.join("\n"), /no slot "no.such.slot"/, "a slot the page lacks is reported, and the rest still mount");
});

test("commands: run by id, one owner each; a command nobody registered answers undefined", async () => {
  const commands = new Commands();
  commands.register("annotations", { id: "annotations.count", label: "Count", run: ({ page }) => (page === "a.md" ? 2 : 0) });
  assert.equal(await commands.run("annotations.count", { page: "a.md" }), 2);
  assert.equal(commands.has("review.next"), false);
  assert.equal(await commands.run("review.next"), undefined);
  assert.throws(() => commands.register("review", { id: "annotations.count", run: () => 0 }), /already registered by annotations/);
  assert.throws(() => commands.register("review", { id: "x" }), /needs an id and run/);
  assert.deepEqual(commands.list(), [{ id: "annotations.count", label: "Count", owner: "annotations" }]);
  commands.removeOwner("annotations");
  assert.equal(commands.has("annotations.count"), false);
});

test("page mode: entering and leaving publish what changed; work started is published on entering", () => {
  const heard = [];
  const extensions = new ClientExtensions();
  extensions.events.on(WorkbenchEvent.PageModeChanged, (e) => heard.push(`mode ${e.mode} ${e.on}`));
  extensions.events.on(WorkbenchEvent.PageWorkStarted, (e) => heard.push(`work ${e.by}`));
  const mode = new PageMode(extensions.events);
  assert.equal(mode.isOn(), false);
  mode.enter("annotate"); mode.enter("annotate");
  assert.equal(mode.isOn(), true); assert.equal(mode.isOn("annotate"), true); assert.equal(mode.isOn("suggest"), false);
  mode.leave("annotate"); mode.leave("annotate");
  assert.equal(mode.isOn(), false);
  assert.deepEqual(heard, ["mode annotate true", "work annotate", "mode annotate false"]);
});

test("index.html declares every slot, and holds no annotations chrome: annotations adds its own", () => {
  const html = read("index.html");
  for (const slot of Object.values(Slot)) assert.match(html, new RegExp(`data-slot="${slot.replace(".", "\\.")}"`), `slot ${slot}`);
  for (const id of ["annotationMode", "suggestMode", "annotationCountBtn", "details-page-annotations-section", "annotationEditor"]) {
    assert.doesNotMatch(html, new RegExp(`id="${id}"`), `${id} belongs to the annotations family`);
  }
  assert.doesNotMatch(read("style.css"), /\.annotation-|#annotationMode|suggest-mode/, "annotations' styles are in its own stylesheet");
});

test("the document tools block holds the core's own tools, each at its position, so a component's icon goes between them", () => {
  const html = read("index.html");
  const block = /<div class="slot" data-slot="document-tools">([\s\S]*?)\n {8}<\/div>/.exec(html)?.[1] || "";
  const positions = [...block.matchAll(/<button id="(\w+)"[^>]*data-slot-order="(\d+)"/g)].map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(positions.map(([id]) => id), ["docEditToggle", "docEditSave", "docEditCancel", "docTocToggle", "docStackToggle"]);
  assert.deepEqual(positions.map(([, order]) => order), [...positions.map(([, order]) => order)].sort((a, b) => a - b), "written in the order of their positions");
});

test("the core reads no component's classes or ids: page-stack and doc-tabs ask PageMode and hear PageWorkStarted", () => {
  for (const file of ["components/page-stack.js", "components/doc-tabs.js", "components/file-details.js"]) {
    assert.doesNotMatch(read(file), /annotation-mode|suggest-mode|annotationMode|suggestMode|details-page-annotations-section/, file);
  }
});

test("the open document: every change is announced once, with what it was; the same version again announces nothing", () => {
  const extensions = new ClientExtensions();
  const heard = [];
  extensions.events.on(WorkbenchEvent.DocumentChanged, ({ document, previous }) => heard.push(`${previous?.path ?? "none"} -> ${document?.path ?? "none"}`));
  const current = new CurrentDocument(extensions.events);
  const order = DocumentInfo.fromServer("specs/Order.md", { title: "Order", artifactType: "entity", artifactName: "Order", mode: "markdown", version: "v1" });
  assert.deepEqual({ ...order }, { path: "specs/Order.md", title: "Order", type: "entity", name: "Order", editable: true, version: "v1", prose: false });
  assert.ok(Object.isFrozen(order));

  current.show(order);
  current.show(DocumentInfo.fromServer("specs/Order.md", { title: "Order", artifactType: "entity", artifactName: "Order", mode: "markdown", version: "v1" }));
  current.show(DocumentInfo.fromServer("specs/Order.md", { version: "v2" }));
  current.clear();
  current.clear();
  current.show(DocumentInfo.fromServer("docs/a.md", {}));
  assert.deepEqual(heard, ["none -> specs/Order.md", "specs/Order.md -> specs/Order.md", "specs/Order.md -> none", "none -> docs/a.md"]);
  assert.equal(current.document.path, "docs/a.md", "a component starting late reads the open document");
});

test("follow: a handler runs once for the document already open, then after every change", () => {
  const extensions = new ClientExtensions();
  const current = new CurrentDocument(extensions.events);
  current.show(DocumentInfo.fromServer("specs/Order.md", { version: "v1" }, { prose: true }));
  const seen = [];
  current.follow((info) => seen.push(info ? `${info.path} ${info.version} ${info.prose}` : "none"));
  const saved = current.document.with({ version: "v2" });
  assert.equal(saved.path, "specs/Order.md");
  assert.ok(Object.isFrozen(saved));
  current.show(saved);
  current.clear();
  assert.deepEqual(seen, ["specs/Order.md v1 true", "specs/Order.md v2 true", "none"]);
});

test("prose: one rule, in the core: paragraphs, list items or cells", () => {
  assert.equal(DocumentInfo.hasProse({ querySelector: (s) => (s === "p, li, td" ? {} : null) }), true);
  assert.equal(DocumentInfo.hasProse({ querySelector: () => null }), false);
  assert.equal(DocumentInfo.hasProse(null), false);
});

test("the core shows no component's document tool: Live is entity data's, and follows the open document", () => {
  for (const file of ["index.html", "views/doc-viewer.js", "style.css"]) assert.doesNotMatch(read(file), /docLiveBtn|entity-data\.html/, file);
  const tools = read("families/entity-data/EntityDataTools.js");
  assert.match(tools, /currentDocument\.follow\(/);
  assert.match(tools, /Slot\.DocumentTools/);
});

test("conditional tools decide from the open document, not the page or the path", () => {
  const annotations = read("families/annotations/annotations.js");
  assert.match(annotations, /currentDocument\?\.follow\(showSuggestFor\)/, "Suggest follows the open document");
  assert.match(annotations, /!info\?\.prose/, "Suggest shows on prose");
  assert.doesNotMatch(annotations, /#doc p, #doc li, #doc td/, "Suggest no longer reads the page itself");
  assert.match(read("families/annotations/AnnotationsChrome.js"), /id="suggestMode"[^>]*\bhidden>/, "Suggest is inserted hidden");
  const viewer = read("views/doc-viewer.js");
  assert.match(viewer, /currentDocument\?\.follow\(/, "the core's Edit and Contents follow it too");
  assert.match(viewer, /!info\?\.editable/, "Edit shows on an editable document only");
});

test("the event model: every event names its publisher and payload, and none is declared that nobody publishes", () => {
  const source = read("core/extensions/WorkbenchEvent.js");
  const published = ["app.js", "views/doc-viewer.js", "components/file-details.js", "core/CurrentDocument.js", "core/CurrentPage.js", "core/PageMode.js",
    "families/annotations/annotations.js", "views/app-host.js"].map(read).join("\n");
  const lines = source.split("\n");
  for (const name of Object.keys(WorkbenchEvent)) {
    // The comment above the event, from its "/**" to the key: it writes the payload, { ... }.
    const at = lines.findIndex((line) => line.trim().startsWith(`${name}:`));
    const start = lines.slice(0, at).findLastIndex((line) => line.includes("/**"));
    assert.ok(at > 0 && start >= 0, `${name} has a comment`);
    assert.match(lines.slice(start, at).join(" "), /\{[^}]*\}/, `${name} documents its payload`);
    assert.ok(published.includes(`emit(WorkbenchEvent.${name},`), `${name} is published somewhere`);
  }
});
