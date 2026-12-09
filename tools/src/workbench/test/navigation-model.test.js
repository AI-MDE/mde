// The left panel's navigation file (src/services/navigation/): the YAML it is written in, the
// model's checks, the sections it gives the tree in their order, and saving and resetting it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { YamlSubset, YamlError } from "../src/services/navigation/YamlSubset.ts";
import { NavigationModel, NavigationSource } from "../src/services/navigation/NavigationModel.ts";

const workbenchRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function project(t, { customNavigation = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-navigation-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const folder of ["specs/requirements", "specs/architecture", "specs/design", "specs/archive", "work/notes", "method"]) fs.mkdirSync(path.join(dir, folder), { recursive: true });
  fs.writeFileSync(path.join(dir, "work", "goal.md"), "# Goal\n");
  fs.writeFileSync(path.join(dir, "work", "agenda.md"), "# Agenda\n");
  const areas = { specs: "./specs", app: "./app", work: "./work", method: "./method", evidence: "./evidence" };
  return { dir, model: new NavigationModel({ appConfigDir: dir, workbenchRoot, areas, customNavigation, uiModes: { edit: true } }) };
}

test("the YAML it is written in: block and flow, quotes, comments; errors name their line", () => {
  const value = YamlSubset.parse([
    "panel: [notes, find]   # a comment",
    "tabs:",
    "  - id: a",
    "    items:",
    "      - { id: x, folder: \"@specs\", order: [b, \"*\"] }",
    "      - id: y",
    "        view: timeline",
    "buttons:",
    "- types",
    "quoted: 'it''s # kept'",
  ].join("\n"));
  assert.deepEqual(value, {
    panel: ["notes", "find"],
    tabs: [{ id: "a", items: [{ id: "x", folder: "@specs", order: ["b", "*"] }, { id: "y", view: "timeline" }] }],
    buttons: ["types"],
    quoted: "it's # kept",
  });
  for (const [text, line] of [["a: 1\n  b: 2", 2], ["a: [1, 2", 1], ["x: 1\nx: 2", 2], ["\tx: 1", 1]]) {
    assert.throws(() => YamlSubset.parse(text), (e) => e instanceof YamlError && e.line === line, text);
  }
});

test("the Workbench's default file is valid, and gives the default tabs", (t) => {
  const { model } = project(t);
  const checked = model.read();
  assert.deepEqual(checked.errors, []);
  assert.equal(model.source(), NavigationSource.Defaults);
  assert.deepEqual(model.clientLayout(checked.model).tabs.map((tab) => `${tab.id}/${tab.kind}`), ["application/tree", "method/tree", "activity/activity"]);
  assert.deepEqual(model.treeSections(checked.model).map((s) => `${s.tab}:${s.label}`), ["application:Specs", "application:Work", "method:Method"], "missing folders (app, evidence, docs) are left out");
});

test("errors: unknown keys, kinds, views and locations; ids used twice; paths outside the project", (t) => {
  const { model } = project(t);
  const { model: result, errors } = model.check([
    "panel: [notes, sidebar]",
    "tabs:",
    "  - id: a",
    "    items:",
    "      - { id: x, folder: ../elsewhere }",
    "      - { id: x, view: nope }",
    "      - { id: y, folder: \"@nowhere\" }",
    "      - { id: z }",
    "      - { id: w, view: types, folder: specs }",
  ].join("\n"));
  assert.equal(result, null);
  const text = errors.join("\n");
  for (const expected of [/unknown panel part "sidebar"/, /not inside the project/, /"x" is used twice/, /unknown view "nope"/, /unknown location "@nowhere"/, /\(z\): one kind is needed/, /\(w\): one kind is needed.*view and folder/]) assert.match(text, expected);
});

test("the file's keys are the panel's parts: one left out is hidden; filters share a row; the old panel list still reads", (t) => {
  const { model } = project(t);
  const tabs = "tabs:
  - { id: a, folder: \"@specs\" }
";
  const layout = (text) => model.check(text).model && model.clientLayout(model.check(text).model);
  assert.deepEqual(layout("notes:
filters: [status]
" + tabs).panel, ["notes", "status-filter", "tabs"]);
  assert.deepEqual(layout("find:
filters:
" + tabs + "buttons:
").panel, ["find", "type-filter", "status-filter", "tabs", "buttons"]);
  assert.deepEqual(layout("find:
filters:
" + tabs + "buttons:
").buttons, ["types", "tags", "graph", "settings"], "an empty buttons line: all of them");
  assert.deepEqual(layout("panel: [find, tabs]
" + tabs).panel, ["find", "tabs"], "the older form");
  assert.match(model.check("type-filter:  status-filter:
" + tabs).errors.join(), /on one line.*filters: [type, status]/);
  assert.match(model.check("sidebar:
" + tabs).errors.join(), /unknown key "sidebar"/);
});

test("a folder that is not an MDE project (no mde.json): its files and Activity, no Specs, App, Work or Method", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-navigation-plain-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "design"));
  const model = new NavigationModel({ appConfigDir: dir, workbenchRoot, mdeProject: false, areas: {}, customNavigation: false, uiModes: { edit: true } });
  const checked = model.read();
  assert.deepEqual(checked.errors, []);
  assert.deepEqual(model.clientLayout(checked.model).tabs.map((tab) => tab.id), ["files", "activity"]);
  assert.deepEqual(model.treeSections(checked.model).map((s) => `${s.label}:${s.path}`), ["Files:."]);
  assert.match(model.check("tabs:
  - { id: a, folder: \"@specs\" }
").errors.join(), /no mde.json/);
});

test("a folder's order: names before \"*\" first, names after it last, the rest between", () => {
  const ordered = NavigationModel.ordered(["a", "b", "c", "d", "e"], (x) => x, ["d", "b", "*", "a"]);
  assert.deepEqual(ordered, ["d", "b", "c", "e", "a"]);
  assert.deepEqual(NavigationModel.ordered(["b", "a"], (x) => x, []), ["b", "a"], "no order: as given");
});

test("saving writes the project's file and it is in force; a file with errors is refused; reset removes it", (t) => {
  const { dir, model } = project(t);
  const text = "tabs:\n  - id: specs-only\n    label: Specs\n    items:\n      - { id: specs, folder: \"@specs\", order: [design, \"*\"] }\nbuttons: [settings]\n";
  const saved = model.save({ text });
  assert.equal(saved.source, NavigationSource.Project);
  assert.equal(fs.readFileSync(path.join(dir, "navigation.yaml"), "utf8"), text);
  assert.deepEqual(saved.layout.buttons, ["settings"]);
  assert.deepEqual(saved.sections.map((s) => s.tab), ["specs-only"]);

  assert.throws(() => model.save({ text: "tabs: nope" }), (e) => e.status === 400 && e.errors.length > 0);
  assert.equal(fs.readFileSync(path.join(dir, "navigation.yaml"), "utf8"), text, "the saved file is untouched");

  model.reset();
  assert.equal(fs.existsSync(path.join(dir, "navigation.yaml")), false);
  assert.equal(model.source(), NavigationSource.Defaults);
});

test("a project file broken by hand: the default is shown, with its errors", (t) => {
  const { dir, model } = project(t);
  fs.writeFileSync(path.join(dir, "navigation.yaml"), "tabs:\n  - id: a\n    items: [ { id: x, view: nope } ]\n");
  const checked = model.read();
  assert.ok(checked.model, "the default model");
  assert.match(checked.errors.join(), /unknown view "nope"/);
  assert.match(checked.warnings.join(), /default navigation is shown/);
});

test("workbench.json's own navigation stays in force until a navigation.yaml is written", (t) => {
  const { model } = project(t, { customNavigation: true });
  assert.equal(model.source(), NavigationSource.WorkbenchJson);
  assert.equal(model.active, false);
  model.save({ text: "tabs:\n  - { id: a, folder: \"@specs\" }\n" });
  assert.equal(model.active, true);
});
