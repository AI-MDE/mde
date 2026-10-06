import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { PageStore, defaultPages } from "../src/design-data/pages.ts";

const entities = new Map([
  ["Employee", { type: "entity", name: "Employee", key: "employeeId", attributes: {
    employeeId: { type: "uuid", generated: true },
    name: { type: "string", required: true }
  }, relationships: {} }]
]);
const architecture = { constraints: {} };

test("defaultPages returns a plain array, not a wrapped object", () => {
  // Regression guard: PageStore.pages must be the array of pages directly (a page consumer
  // does `shell.pages.pages.find(...)`), not `{ pages: [...] }`. The nested shape previously
  // shipped and broke every entity-views.js page with "shell?.pages?.pages.find is not a
  // function" as soon as /pages was hit, since JSON.stringify(PageStore) surfaced the wrapper.
  assert.deepEqual(defaultPages(), []);
});

test("PageStore.pages is an array when the pages directory doesn't exist", () => {
  const store = new PageStore({ pagesDirectory: path.join(os.tmpdir(), "mdex-pages-missing-" + Date.now()), entities, getArchitecture: () => architecture });
  assert.ok(Array.isArray(store.pages), "PageStore.pages must be an array");
  assert.equal(store.pages.length, 0);
});

test("PageStore loads, saves, and removes pages, keeping .pages a flat array throughout", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-pages-"));
  try {
    const store = new PageStore({ pagesDirectory: directory, entities, getArchitecture: () => architecture });
    assert.ok(Array.isArray(store.pages));

    const page = { type: "page", id: "emp-list", entity: "Employee", name: "Employee List", view: "grid" };
    store.pages.push(page);
    store.save(page);
    assert.ok(Array.isArray(store.pages), "pages stays an array after save()");
    assert.equal(store.pages.length, 1);
    assert.equal(store.pages[0].id, "emp-list");
    assert.equal(store.pages[0].route, "/pages/employee-list");

    // A fresh store reloading from disk should see the same flat-array shape.
    const reloaded = new PageStore({ pagesDirectory: directory, entities, getArchitecture: () => architecture });
    assert.ok(Array.isArray(reloaded.pages));
    assert.equal(reloaded.pages.length, 1);
    assert.equal(reloaded.pages[0].id, "emp-list");

    assert.ok(store.remove("emp-list"));
    assert.ok(Array.isArray(store.pages), "pages stays an array after remove()");
    assert.equal(store.pages.length, 0);
    assert.equal(store.remove("emp-list"), false, "removing a page twice returns false");
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test("a saved page or default naming a removed view loads as its successor: List as Grid, Split as Profile", async () => {
  const { loadEntityViews } = await import("../src/design-data/layout.ts");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "mde-pages-old-"));
  try {
    fs.writeFileSync(path.join(directory, "a.json"), JSON.stringify({ type: "page", id: "a", entity: "Employee", name: "A", view: "list" }));
    fs.writeFileSync(path.join(directory, "b.json"), JSON.stringify({ type: "page", id: "b", entity: "Employee", name: "B", view: "split", layout: { displayStyle: "split" } }));
    const store = new PageStore({ pagesDirectory: directory, entities, getArchitecture: () => architecture });
    assert.deepEqual(store.pages.map((p) => [p.id, p.view]), [["a", "grid"], ["b", "profile"]]);
    assert.equal(store.pages[1].layout.displayStyle, "profile");
    const viewsFile = path.join(directory, "entity-views.json");
    fs.writeFileSync(viewsFile, JSON.stringify({ defaultView: { Employee: "split", Project: "list" } }));
    assert.deepEqual(loadEntityViews(viewsFile).defaultView, { Employee: "profile", Project: "grid" });
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
