// Content search (src/services/ContentSearch.ts): the index, its builder, the disk snapshot, and
// the search answer (NavigationService.search) with content hits after name matches.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ContentSearch, SearchIndex, SearchIndexMode, SearchIndexSnapshot, SearchLimits } from "../src/services/ContentSearch.ts";
import { NavigationService } from "../src/services/NavigationService.ts";

const scratch = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-content-search-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const write = (root, file, text) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
const skipsFolder = (name) => name.startsWith(".") || name === "node_modules";

function project(t) {
  const root = scratch(t);
  write(root, "specs/requirements/employee.md", "# Employee\n\nAn employee has a payroll number.\n");
  write(root, "specs/requirements/payroll.md", "# Payroll run\n\nRuns monthly.\n");
  write(root, "docs/guide.md", "Intro\n\nSee the payroll section.\n");
  write(root, "docs/logo.png", "payroll");
  write(root, "docs/node_modules/x/readme.md", "payroll");
  write(root, "docs/.hidden/notes.md", "payroll");
  return root;
}

const contentSearch = (root, mode = SearchIndexMode.Memory, cacheRoot) => new ContentSearch({
  mode, appConfigDir: root, cacheRoot, skipsFolder,
  roots: () => [path.join(root, "specs"), path.join(root, "docs")],
});

test("the index finds text in files, headings first, with the line and a snippet", () => {
  const index = new SearchIndex();
  index.set("b.md", 1, 1, "intro\nthe Widget is blue\n");
  index.set("a.md", 1, 1, "# Widget\nmore\n");
  index.set("c/d.md", 1, 1, "nothing here\n");
  const hits = index.query("widget", [""], 10);
  assert.deepEqual(hits.map((h) => [h.file, h.line, h.heading]), [["a.md", 1, true], ["b.md", 2, false]]);
  assert.equal(hits[1].snippet, "the Widget is blue");
  assert.deepEqual(index.query("nothing", ["c"], 10).map((h) => h.file), ["c/d.md"], "within a folder");
  assert.deepEqual(index.query("nothing", ["a.md", "e"], 10), []);
});

test("a long line's snippet is cut around the match", () => {
  const index = new SearchIndex();
  index.set("long.md", 1, 1, `${"x".repeat(500)} needle ${"y".repeat(500)}`);
  const [hit] = index.query("needle", [""], 1);
  assert.ok(hit.snippet.startsWith("…") && hit.snippet.endsWith("…"));
  assert.ok(hit.snippet.includes("needle"));
  assert.ok(hit.snippet.length <= SearchLimits.snippetLength + 2);
});

test("the build reads text files under the roots, skipping what the tree skips, binaries and big files", async (t) => {
  const root = project(t);
  write(root, "docs/big.md", "payroll ".repeat(SearchLimits.maxFileBytes / 8 + 1));
  const search = contentSearch(root);
  assert.equal(search.indexing, true, "indexing until the first build is done");
  search.start();
  await search.settled();
  assert.equal(search.indexing, false);
  assert.deepEqual(search.search("payroll", [""], 10).map((h) => h.file), ["specs/requirements/payroll.md", "docs/guide.md", "specs/requirements/employee.md"]);
  assert.deepEqual(search.search("pa", [""], 10), [], "too short: names only");
  assert.deepEqual(search.search("payroll", ["docs"], 10).map((h) => h.file), ["docs/guide.md"]);
  await search.close();
});

test("the watcher's changes are applied: a file changed, added, removed; an unnamed change re-syncs", async (t) => {
  const root = project(t);
  const search = contentSearch(root);
  search.start();
  await search.settled();
  write(root, "docs/guide.md", "No match now.\n");
  write(root, "docs/new.md", "payroll, again\n");
  fs.rmSync(path.join(root, "specs/requirements/employee.md"));
  search.changed(["docs/guide.md", "docs/new.md", "specs/requirements/employee.md"], false);
  await search.settled();
  assert.deepEqual(search.search("payroll", [""], 10).map((h) => h.file), ["specs/requirements/payroll.md", "docs/new.md"]);
  write(root, "specs/other.md", "payroll too\n");
  search.changed([], true);
  await search.settled();
  assert.ok(search.search("payroll", [""], 10).some((h) => h.file === "specs/other.md"));
  await search.close();
});

test("off: no content search, nothing built", async (t) => {
  const root = project(t);
  const search = contentSearch(root, SearchIndexMode.Off);
  search.start();
  await search.settled();
  assert.equal(search.indexing, false);
  assert.equal(search.fileCount, 0);
  assert.deepEqual(search.search("payroll", [""], 10), []);
});

test("disk: the snapshot is saved on close, outside the project, and a restart re-reads only what changed", async (t) => {
  const root = project(t);
  const cacheRoot = scratch(t);
  const first = contentSearch(root, SearchIndexMode.Disk, cacheRoot);
  first.start();
  await first.settled();
  await first.close();
  const snapshot = new SearchIndexSnapshot(root, cacheRoot);
  assert.ok(fs.existsSync(snapshot.file), "saved");
  assert.ok(path.relative(root, snapshot.file).startsWith(".."), "outside the project");
  const loaded = new SearchIndex();
  assert.equal(await snapshot.load(loaded), true);
  assert.deepEqual(loaded.keys().sort(), ["docs/guide.md", "specs/requirements/employee.md", "specs/requirements/payroll.md"]);

  // A restart starts from the snapshot and brings it in line with the disk.
  write(root, "docs/added.md", "payroll added\n");
  fs.rmSync(path.join(root, "docs/guide.md"));
  const second = contentSearch(root, SearchIndexMode.Disk, cacheRoot);
  second.start();
  await second.settled();
  const files = second.search("payroll", [""], 10).map((h) => h.file);
  assert.ok(files.includes("docs/added.md"), "a new file is read");
  assert.ok(!files.includes("docs/guide.md"), "a removed file is dropped");
  await second.close();
});

test("a snapshot of another project, or a corrupt one, is not used", async (t) => {
  const root = project(t);
  const cacheRoot = scratch(t);
  const snapshot = new SearchIndexSnapshot(root, cacheRoot);
  fs.mkdirSync(path.dirname(snapshot.file), { recursive: true });
  fs.writeFileSync(snapshot.file, "not gzip");
  assert.equal(await snapshot.load(new SearchIndex()), false);
  const other = new SearchIndex();
  other.set("x.md", 1, 1, "x");
  await new SearchIndexSnapshot(path.join(root, "elsewhere"), cacheRoot).save(other);
  assert.notEqual(new SearchIndexSnapshot(path.join(root, "elsewhere"), cacheRoot).file, snapshot.file, "one snapshot per project");
});

test("search answers name matches first, then content hits, leaving out files already listed", async (t) => {
  const root = project(t);
  const empty = Object.assign(new Map(), { sourceFiles: new Map() });
  const navigation = new NavigationService({ appConfigDir: root, navigation: { Specs: "./specs", Docs: "./docs" }, exclude: ["node_modules"], entities: empty, useCases: empty, views: {} });
  const search = new ContentSearch({ mode: SearchIndexMode.Memory, appConfigDir: root, roots: () => navigation.searchRoots(), skipsFolder: (n, a) => navigation.skipsFolder(n, a) });
  navigation.attachContentSearch(search);
  search.start();
  await search.settled();
  const answer = navigation.search("payroll", "all");
  assert.deepEqual({ indexing: answer.indexing, contentSearch: answer.contentSearch }, { indexing: false, contentSearch: "memory" });
  assert.deepEqual(answer.results.map((r) => [r.type, r.file.replace(/^\.\//, "")]), [
    ["file", "specs/requirements/payroll.md"],
    ["content", "docs/guide.md"],
    ["content", "specs/requirements/employee.md"],
  ]);
  assert.deepEqual(navigation.search("payroll", "docs").results.map((r) => r.file), ["docs/guide.md"], "the scope narrows content hits too");
  await search.close();
});
