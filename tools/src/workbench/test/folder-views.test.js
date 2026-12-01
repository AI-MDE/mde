// A project's folder views on the Settings page (src/server/folder-views.ts): the built-in ones and
// the project's own, saved to its workbench.json and applied to the views the tree reads.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FolderViews } from "../src/server/folder-views.ts";

function project(t, workbenchJson) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-folder-views-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "specs", "requirements"), { recursive: true });
  fs.mkdirSync(path.join(dir, "views"), { recursive: true });
  fs.writeFileSync(path.join(dir, "views", "mine.md"), "# Mine\n");
  const builtInPage = path.join(dir, "builtin-views", "requirements.md");
  fs.mkdirSync(path.dirname(builtInPage), { recursive: true });
  fs.writeFileSync(builtInPage, "# Requirements\n");
  const appConfigPath = path.join(dir, "workbench.json");
  if (workbenchJson) fs.writeFileSync(appConfigPath, JSON.stringify(workbenchJson));
  const builtInViews = { "specs/requirements": builtInPage };
  const ctx = { appConfigDir: dir, appConfigPath, builtInViews, views: { ...builtInViews }, uiModes: { edit: true } };
  return { dir, ctx, appConfigPath, folderViews: new FolderViews(ctx) };
}

test("describes the built-in views and the project's own, which replace them", (t) => {
  const { folderViews } = project(t, { views: { "./specs/requirements/": "views/mine.md", work: "views/none.md" } });
  const described = folderViews.describe();
  assert.equal(described.canSave, true);
  assert.deepEqual(described.builtIn.map((v) => [v.folder, v.overridden]), [["specs/requirements", true]]);
  assert.deepEqual(described.own.map((v) => [v.folder, v.page, v.overrides, v.missing]), [
    ["specs/requirements", "views/mine.md", true, false],
    ["work", "views/none.md", false, true],
  ]);
});

test("saving writes the project's own views, keeps every other key, and applies them at once", (t) => {
  const { ctx, appConfigPath, folderViews } = project(t, { exclude: ["dist"], navigation: { Specs: "specs" } });
  folderViews.save({ views: { "specs/requirements": "views/mine.md" } });
  const written = JSON.parse(fs.readFileSync(appConfigPath, "utf8"));
  assert.deepEqual(written.exclude, ["dist"]);
  assert.deepEqual(written.navigation, { Specs: "specs" });
  assert.deepEqual(written.views, { "specs/requirements": "views/mine.md" });
  assert.equal(ctx.views["specs/requirements"], "views/mine.md", "the tree's views follow");

  folderViews.save({ views: {} });
  assert.equal("views" in JSON.parse(fs.readFileSync(appConfigPath, "utf8")), false, "none of its own, no key");
  assert.equal(ctx.views["specs/requirements"], path.join(ctx.appConfigDir, "builtin-views", "requirements.md"), "the built-in one is back");
});

test("a folder or page outside the project, a page that is not Markdown, or a folder with no page is refused", (t) => {
  const { appConfigPath, folderViews } = project(t, null);
  const refused = (views) => assert.throws(() => folderViews.save({ views }), (e) => e.status === 400, JSON.stringify(views));
  refused({ "../elsewhere": "views/mine.md" });
  refused({ specs: "../outside.md" });
  refused({ specs: "C:/abs/page.md" });
  refused({ specs: "views/mine.txt" });
  refused({ specs: "" });
  refused({ "": "views/mine.md" });
  assert.throws(() => folderViews.save({ views: ["specs"] }), (e) => e.status === 400);
  assert.equal(fs.existsSync(appConfigPath), false, "nothing written");
});

test("copy to edit: the built-in page is copied into the project's views/ and the folder uses the copy", (t) => {
  const { dir, ctx, appConfigPath, folderViews } = project(t, null);
  fs.writeFileSync(path.join(dir, "views", "requirements.md"), "# Taken\n");
  const answer = folderViews.copyBuiltIn({ folder: "specs/requirements" });
  assert.equal(answer.copied, "views/requirements-2.md", "a name not yet taken");
  assert.equal(fs.readFileSync(path.join(dir, answer.copied), "utf8"), "# Requirements\n");
  assert.deepEqual(JSON.parse(fs.readFileSync(appConfigPath, "utf8")).views, { "specs/requirements": "views/requirements-2.md" });
  assert.equal(ctx.views["specs/requirements"], "views/requirements-2.md");
  assert.equal(fs.readFileSync(path.join(dir, "builtin-views", "requirements.md"), "utf8"), "# Requirements\n", "the built-in page is untouched");
  assert.throws(() => folderViews.copyBuiltIn({ folder: "work" }), (e) => e.status === 400);
});

test("reload follows workbench.json edited by hand", (t) => {
  const { ctx, appConfigPath, folderViews } = project(t, null);
  fs.writeFileSync(appConfigPath, JSON.stringify({ views: { work: "views/mine.md" } }));
  folderViews.reload();
  assert.equal(ctx.views.work, "views/mine.md");
  assert.ok(ctx.views["specs/requirements"], "built-in ones kept");
});
