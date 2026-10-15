import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createPickerRoutes, projectsUnder } from "../src/routes/picker.ts";

// A workspace: two projects one level down, one two levels down, a project's own folders that
// are not searched (a nested mde.json under app/ is not a project of the workspace), and a folder
// with no mde.json directly under the root (notes/), browsed as-is.
function workspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-picker-"));
  for (const rel of ["hr/mde.json", "crm/mde.json", "samples/demo/mde.json", "hr/app/mde.json", "notes/readme.md"]) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), "{}");
  }
  return root;
}

async function projects(handler) {
  const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  const handled = await handler({ method: "GET" }, res, new URL("http://x/picker/projects"));
  assert.equal(handled, true);
  return JSON.parse(res.body);
}

test("projectsUnder: every project folder under the root, by its path from the root; a project's own folders are not searched", () => {
  const root = workspace();
  assert.deepEqual(projectsUnder(root).map((p) => p.name), ["crm", "hr", "notes", "samples/demo"]);
  assert.equal(projectsUnder(root)[0].path, path.join(root, "crm", "mde.json"));
});

test("read-only with an access root: the picker lists the folders under it, and offers no open or new", async () => {
  const root = workspace();
  const data = await projects(createPickerRoutes({ readOnly: true, accessRoot: root }));
  assert.deepEqual(data.projects.map((p) => p.name), ["crm", "hr", "notes", "samples/demo"]);
  assert.equal(data.canOpen, false);
  assert.equal(data.canCreate, false);
});

test("read-only with folders: only those, with or without an mde.json, when they hold anything", async () => {
  const root = workspace();
  fs.mkdirSync(path.join(root, "empty"));
  const data = await projects(createPickerRoutes({ readOnly: true, accessRoot: root, folders: [path.join(root, "hr"), path.join(root, "notes"), path.join(root, "empty")] }));
  assert.deepEqual(data.projects.map((p) => p.name), ["hr", "notes"]);
});

// Folders directly under the root without an mde.json: each is listed (industry-patterns), unless
// it holds projects, which are listed instead (apps/ lists apps/shop); empty and hidden folders
// are not, and neither is a plain folder deeper down (apps/docs).
test("projectsUnder: every folder directly under the root, unless it holds projects or nothing", () => {
  const root = workspace();
  for (const rel of ["industry-patterns/model/a.md", "apps/shop/mde.json", "apps/docs/a.md", ".hidden/a.md"]) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), "{}");
  }
  fs.mkdirSync(path.join(root, "empty"));
  assert.deepEqual(projectsUnder(root).map((p) => p.name), ["apps/shop", "crm", "hr", "industry-patterns", "notes", "samples/demo"]);
});

test("not read-only: the registry, with open and new offered", async () => {
  const data = await projects(createPickerRoutes({ allows: () => false }));
  assert.deepEqual(data.projects, []);
  assert.equal(data.canOpen, true);
  assert.equal(data.canCreate, true);
});
