// Addresses and the view registry (work/workbench enhancements.md, section 5.9, WB-33): the
// Workbench's location strings read as addresses unchanged, and the registry picks a view by an
// address's scheme and id. The table below is "a table of addresses and their expected views".
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Address, Scheme } from "../public/workbench/services/address.js";
import { ViewRegistry } from "../public/workbench/services/view-registry.js";

const clientRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "workbench");

test("location strings read as addresses, unchanged", () => {
  const table = [
    ["specs/requirements/x.md", Scheme.File, "specs/requirements/x.md", ""],
    ["./docs/a b.md", Scheme.File, "./docs/a b.md", ""],
    ["C:/work/app/readme.md", Scheme.File, "C:/work/app/readme.md", ""],
    ["__types__", Scheme.View, "types", ""],
    ["__git-issues__", Scheme.View, "git-issues", ""],
    ["app", Scheme.View, "app", ""],
    ["__work-item__reviews__2026-11-30-a__", Scheme.WorkItem, "reviews/2026-11-30-a", ""],
    ["prototype/home", Scheme.Prototype, "home", ""],
    ["roles:", "roles", "", ""],
    ["notes:", "notes", "", ""],
    ["entity:Employee", "entity", "Employee", ""],
    ["page:orders#filters", "page", "orders", "filters"],
    ["entity-data:Employee", "entity-data", "Employee", ""],
  ];
  for (const [location, scheme, id, fragment] of table) {
    const address = Address.parse(location);
    assert.deepEqual({ scheme: address.scheme, id: address.id, fragment: address.fragment }, { scheme, id, fragment }, location);
    assert.equal(address.raw, location, "the string it was read from is kept");
    assert.equal(String(address), location);
  }
  assert.equal(Address.parse(""), null, "no location: Home");
  assert.equal(Address.parse(null), null);
});

test("two locations are the same page when scheme and id agree", () => {
  assert.ok(Address.same("__types__", "__types__"));
  assert.ok(Address.same("page:orders#filters", "page:orders"), "a fragment is a place on the page");
  assert.ok(!Address.same("__types__", "__tags__"));
  assert.ok(!Address.same("roles:", "notes:"));
  assert.ok(Address.same("", null), "Home is Home");
});

// The views the Workbench registers today (shell-modules.js, plugins.js, app.js), with each open()
// recording what it was asked to show.
function registryOfToday() {
  const opened = [];
  const view = (id, scheme, ids) => ({ id, scheme, ...(ids ? { ids } : {}), open: (address) => opened.push([id, address.raw]) });
  const views = new ViewRegistry()
    .register({ ...view("file", Scheme.File), fallback: true })
    .register(view("types", Scheme.View, ["types"]))
    .register(view("tags", Scheme.View, ["tags"]))
    .register(view("graph", Scheme.View, ["graph"]))
    .register(view("roles", "roles"))
    .register(view("notes", "notes"))
    .register(view("retired-entity-data", "entity-data"))
    .register(view("retired-use-case-run", "use-case-run"))
    // The plugin families' views (services/plugins.js).
    .register(view("app", Scheme.View, ["app"]))
    .register(view("prototype", Scheme.Prototype))
    .register(view("timeline", Scheme.View, ["timeline"]))
    .register(view("current", Scheme.View, ["current"]))
    .register(view("releases", Scheme.View, ["releases"]))
    .register(view("annotations", Scheme.View, ["annotations"]))
    .register(view("work-item", Scheme.WorkItem));
  return { views, opened };
}

test("each address opens its expected view; anything else is the file view", async () => {
  const { views, opened } = registryOfToday();
  const expected = [
    ["specs/x.md", "file"],
    ["entity:Employee", "file"],
    ["page:orders", "file"],
    ["__types__", "types"],
    ["__tags__", "tags"],
    ["__graph__", "graph"],
    ["roles:", "roles"],
    ["notes:", "notes"],
    ["entity-data:Employee", "retired-entity-data"],
    ["use-case-run:hire", "retired-use-case-run"],
    ["app", "app"],
    ["prototype/home", "prototype"],
    ["__timeline__", "timeline"],
    ["__current__", "current"],
    ["__releases__", "releases"],
    ["__annotations__", "annotations"],
    ["__work-item__reviews__2026-11-30-a__", "work-item"],
    // Nothing registers Git Issues (it never had a view): the file view, as any unknown location.
    ["__git-issues__", "file"],
  ];
  for (const [location, viewId] of expected) assert.equal(views.resolve(location)?.id, viewId, location);
  assert.equal(views.find("specs/x.md"), null, "find() never answers the fallback");
  assert.equal(views.find("roles:")?.id, "roles");
  assert.equal(await views.open("__tags__"), true);
  assert.equal(await views.open(""), false, "no address: nothing to open");
  assert.deepEqual(opened, [["tags", "__tags__"]]);
});

test("the higher priority wins; a view is registered once; there is one fallback", () => {
  const views = new ViewRegistry()
    .register({ id: "plain", scheme: "board", open() {} })
    .register({ id: "better", scheme: "board", priority: 5, open() {} });
  assert.equal(views.resolve("board:x").id, "better");
  assert.throws(() => views.register({ id: "plain", scheme: "other", open() {} }), /registered twice/);
  views.register({ id: "file", scheme: Scheme.File, fallback: true, open() {} });
  assert.throws(() => views.register({ id: "file2", scheme: Scheme.File, fallback: true, open() {} }), /Two fallback views/);
  assert.throws(() => views.register({ id: "broken", scheme: "x" }), /needs an id and mount\(host, context\), open\(address, options\) or load\(\)/);
});

test("a view on the contract (mount) is shown through the attached host; one that opens, by itself", async () => {
  const shown = [];
  class BoardView { constructor() { this.id = "board"; this.scheme = "board"; } mount() { return { title: "Board" }; } }
  const views = new ViewRegistry()
    .register(new BoardView())
    .register({ id: "plain", scheme: "plain", open: (address) => shown.push(["open", address.raw]) });
  await assert.rejects(views.open("board:x"), /no view host is attached/, "a mounting view needs the host");
  views.attachHost({ show: async (view, address) => shown.push(["host", view.id, address.raw]) });
  await views.open("board:x");
  await views.open("plain:y");
  assert.deepEqual(shown, [["host", "board", "board:x"], ["open", "plain:y"]]);
  assert.equal(typeof views.find("board:x").mount, "function", "a class instance keeps its methods when registered");
});

test("Types, Tags and Graph are on the view contract, and their addresses resolve to them", async () => {
  const { VIEWS: CONCEPT_VIEWS } = await import("../public/workbench/views/concepts-view.js");
  const views = new ViewRegistry();
  for (const view of CONCEPT_VIEWS) {
    assert.equal(typeof view.mount, "function", `${view.id} mounts`);
    assert.equal(view.open, undefined, `${view.id} does not draw by itself`);
    views.register(view);
  }
  assert.deepEqual(["__types__", "__tags__", "__graph__"].map((location) => views.resolve(location)?.id), ["types", "tags", "graph"]);
  assert.deepEqual(CONCEPT_VIEWS.map((view) => view.title), ["Types", "Tags", "Graph"]);
});

test("a view declared lazily is never loaded until opened, then loaded once", async () => {
  let loads = 0;
  const mounted = [];
  const module = { VIEWS: [{ id: "board", scheme: "board", mount: () => { mounted.push("board"); return {}; } }, { id: "list", scheme: "list", mount: () => ({}) }] };
  const load = async () => { loads++; return module; };
  const views = new ViewRegistry()
    .register({ id: "board", scheme: "board", load })
    .register({ id: "never", scheme: "never", load: async () => { throw new Error("should not load"); } });
  views.attachHost({ show: async (view) => { view.mount(); } });
  assert.equal(views.resolve("board:x").id, "board", "the declaration resolves before loading");
  assert.equal(loads, 0, "registering and resolving load nothing");
  assert.equal(views.isLoaded("board"), false);
  await views.open("board:x");
  await views.open("board:y");
  assert.equal(loads, 1, "loaded once, on first open");
  assert.deepEqual(mounted, ["board", "board"]);
  assert.equal(views.isLoaded("never"), false, "a view nobody opens is never loaded");
});

test("a lazy view whose module lacks it is an error, and a failed load is tried again", async () => {
  let attempts = 0;
  const views = new ViewRegistry()
    .register({ id: "missing", scheme: "missing", load: async () => ({ VIEWS: [] }) })
    .register({ id: "flaky", scheme: "flaky", load: async () => { attempts++; if (attempts === 1) throw new Error("network"); return { VIEWS: [{ id: "flaky", scheme: "flaky", open: () => {} }] }; } });
  await assert.rejects(views.open("missing:x"), /has no view of that id/);
  await assert.rejects(views.open("flaky:x"), /network/);
  await views.open("flaky:x");
  assert.equal(attempts, 2);
});

test("Types, Tags and Graph are declared lazily: no shell contract imports concepts-view.js at startup", () => {
  const source = fs.readFileSync(path.join(clientRoot, "services", "shell-modules.js"), "utf8");
  assert.ok(!/path:\s*"\.\.\/views\/concepts-view\.js"/.test(source), "no eager contract for concepts-view.js");
  assert.match(source, /import\("\.\.\/views\/concepts-view\.js"\)/, "a lazy load instead");
  for (const id of ["types", "tags", "graph"]) assert.match(source, new RegExp(`id: "${id}", scheme: Scheme\\.View, ids: \\["${id}"\\][^\\n]*load: loadConceptViews`));
});

test("a view on the contract reaches nothing of the shell: concepts-view.js uses its host and context only", () => {
  const source = fs.readFileSync(path.join(clientRoot, "views", "concepts-view.js"), "utf8");
  const reaches = /document\.getElementById|document\.querySelector|setCurrentPath|syncBrowserHistory|renderBreadcrumb|clearTracePanel|loadFileDetails|setDocTabState|applyNavSelection|hideAppHost|\bloadFile\b|getJson/g;
  assert.deepEqual(source.match(reaches) ?? [], []);
});

test("the shell names no registered view: none in app.js, no roles:/notes: in doc-viewer.js", () => {
  const app = fs.readFileSync(path.join(clientRoot, "app.js"), "utf8");
  const viewNames = /__[a-z-]+__|__work-item__|"app"|"prototype\/"|load(Types|Tags|Graph|Roles|Notes|Timeline|CurrentChanges|Releases|Annotations|GitIssues)View|loadApp\b|openWorkTreeItemDetail|openUnregisteredPluginView/g;
  assert.deepEqual(app.match(viewNames) ?? [], []);
  const docViewer = fs.readFileSync(path.join(clientRoot, "views", "doc-viewer.js"), "utf8");
  assert.deepEqual(docViewer.match(/"(roles|notes):"|load(Roles|Notes)View/g) ?? [], []);
  const treeNav = fs.readFileSync(path.join(clientRoot, "components", "tree-nav.js"), "utf8");
  assert.deepEqual(treeNav.match(/__(types|tags|graph|timeline|current|releases|git-issues)__/g) ?? [], [], "shortcut selection goes by address");
});
