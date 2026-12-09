// The annotations component's own records: its files, its JSON-lines stores, and its notes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { JsonLinesStore } from "../JsonLinesStore.ts";
import { AnnotationFiles } from "../AnnotationFiles.ts";
import { NotesService } from "../NotesService.ts";
import { ServerExtensions } from "../../../core/server/extensions/ServerExtensions.ts";
import { AnnotationsServerPlugin } from "../AnnotationsServerPlugin.ts";

const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), "mde-annotations-"));

test("JSON-lines store: a missing file is no records; saving creates its folder; a bad line names its number", () => {
  const dir = scratch();
  try {
    const store = new JsonLinesStore(path.join(dir, "work", "notes", "annotations.jsonl"));
    assert.deepEqual(store.load(), []);
    store.save([{ id: "n1", text: "hello" }, { id: "n2", text: "again" }]);
    assert.deepEqual(store.load(), [{ id: "n1", text: "hello" }, { id: "n2", text: "again" }]);
    fs.writeFileSync(store.file, '{"id":"ok"}\nnot json\n');
    assert.throws(() => store.load(), /Invalid JSON on line 2/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("annotation files: the configured notes path, the page annotations beside it, defaults otherwise", () => {
  const configured = new AnnotationFiles({ appConfigDir: "/p", configuredPath: (key) => (key === "notes" ? "/p/execution/notes/annotations.jsonl" : null) });
  assert.equal(configured.notesFile, "/p/execution/notes/annotations.jsonl");
  assert.equal(configured.pageAnnotationsFile, path.join("/p/execution/notes", "page-annotations.jsonl"));
  assert.equal(configured.screenshotsDir, path.join("/p", "work", "notes"));
  const defaults = new AnnotationFiles({ appConfigDir: "/p", configuredPath: () => null });
  assert.equal(defaults.notesFile, path.join("/p", "work", "notes", "annotations.jsonl"));
  assert.deepEqual(defaults.written(), [defaults.notesFile, defaults.pageAnnotationsFile]);
});

test("notes: created, updated and removed in their own store", () => {
  const dir = scratch();
  try {
    const store = new JsonLinesStore(path.join(dir, "notes.jsonl"));
    const notes = new NotesService(store);
    const note = notes.create({ target: "entity:Order", text: "  Who approves?  " });
    assert.equal(note.text, "Who approves?");
    assert.deepEqual(new NotesService(store).list("entity:Order").map((n) => n.id), [note.id], "saved: a new service reads it back");
    notes.update(note.id, { status: "Resolved" });
    assert.equal(new NotesService(store).list()[0].status, "Resolved");
    assert.throws(() => notes.create({ target: "entity:Order", text: " " }), /required/);
    notes.remove(note.id);
    assert.deepEqual(store.load(), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("the component plugs in through the core's extension points: its routes, and the files the live reload ignores", async () => {
  const dir = scratch();
  try {
    const ctx = { appConfigDir: dir, configuredPath: () => null };
    const plugin = new AnnotationsServerPlugin({ ctx, fileService: null });
    const extensions = new ServerExtensions();
    extensions.routes.register(plugin.family, plugin);
    plugin.contribute(extensions);
    assert.deepEqual(extensions.watchExclusions.contributions(), [path.join(dir, "work", "notes", "annotations.jsonl"), path.join(dir, "work", "notes", "page-annotations.jsonl")]);
    assert.deepEqual(extensions.watchExclusions.owners(), ["annotations"]);
    assert.equal(await extensions.handleRoute({ method: "GET" }, {}, new URL("http://x/api/reviews")), false, "not its path");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
