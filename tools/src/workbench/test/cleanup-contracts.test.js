import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { body } from "../src/server/http.ts";
import { DocumentStore } from "../src/services/DocumentStore.ts";
import { ResourceCache } from "../src/server/resource-cache.ts";
import { ProjectIndex } from "../src/services/ProjectIndex.ts";
import { setCurrentPath, getCurrentPath, disposeCurrentView } from "../public/workbench/services/router.js";
import { makeTestApp, startTestServer } from "./support/test-server.js";

test("body rejects malformed, non-object, oversized and aborted requests", async () => {
  for (const [raw, status] of [["{", 400], ["[]", 400], ["null", 400], ['{"a":"long"}', 413]]) {
    const req = new PassThrough(); req.headers = {};
    const result = body(req, 8);
    req.end(raw);
    await assert.rejects(result, error => error.status === status);
  }
  const req = new PassThrough(); req.headers = {};
  const aborted = body(req); req.emit("aborted");
  await assert.rejects(aborted, error => error.status === 400);
  const valid = new PassThrough(); valid.headers = {};
  const parsed = body(valid); valid.end('{"text":"hello"}');
  assert.deepEqual(await parsed, { text: "hello" });
});

test("atomic saves reject stale content and leave no temporary files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-save-"));
  try {
    const file = path.join(dir, "doc.md"); fs.writeFileSync(file, "original");
    const store = new DocumentStore(); const original = store.read(file);
    fs.writeFileSync(file, "external edit");
    assert.equal(store.write(file, "my edit", original.version).error, 409);
    assert.equal(fs.readFileSync(file, "utf8"), "external edit");
    const saved = store.write(file, "merged edit", store.read(file).version);
    assert.equal(saved.version, store.read(file).version);
    assert.deepEqual(fs.readdirSync(dir), ["doc.md"]);
    assert.equal(store.write(file, "unguarded", "").error, 428);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("cache shares builds and shutdown waits for pending initialization", async () => {
  const cache = new ResourceCache(); let release; let disposed = 0; let builds = 0;
  const gate = new Promise(resolve => { release = resolve; });
  const build = async () => { builds++; await gate; return { dispose: async () => { disposed++; } }; };
  const first = cache.get("project", build); const second = cache.get("project", build);
  const closing = cache.close(); release();
  assert.equal(await first, await second);
  await closing;
  assert.equal(builds, 1); assert.equal(disposed, 1); assert.equal(cache.size, 0);
});

test("failed initialization can retry and eviction disposes before replacement", async () => {
  const cache = new ResourceCache();
  await assert.rejects(cache.get("project", async () => { throw new Error("bad config"); }));
  let disposed = false;
  await cache.get("project", async () => ({ dispose: async () => { disposed = true; } }));
  const evicting = cache.evict("project");
  await cache.get("project", async () => { assert.ok(disposed); return { dispose: async () => {} }; });
  await evicting; await cache.close();
});

test("navigation owns state, aborts obsolete loads and disposes subscriptions once", () => {
  let cleaned = 0;
  const first = setCurrentPath("first.md"); first.onDispose(() => cleaned++);
  const second = setCurrentPath("second.md");
  assert.equal(getCurrentPath(), "second.md");
  assert.ok(first.signal.aborted); assert.equal(first.isCurrent(), false); assert.ok(second.isCurrent());
  first.dispose(); assert.equal(cleaned, 1); disposeCurrentView(); assert.ok(second.signal.aborted);
});

test("shared index refreshes metadata and relationships after invalidation", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-index-"));
  try {
    const file = path.join(dir, "concept.md");
    fs.writeFileSync(file, "---\ntype: entity\ntitle: First\n---\n");
    const index = new ProjectIndex({ appConfigDir: dir });
    assert.equal(index.scan().get("entity")[0].name, "First");
    fs.writeFileSync(file, "---\ntype: role\ntitle: Second\n---\n");
    index.invalidate(); assert.equal(index.scan().has("entity"), false);
    assert.equal(index.scan(["role"]).get("role")[0].name, "Second");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("file HTTP contract returns versions and rejects invalid or conflicting saves", async () => {
  const app = makeTestApp(); app.write("safe.md", "# Initial\n");
  const server = await startTestServer(app.appDir);
  const url = `${server.baseUrl}/api/file?path=safe.md`;
  try {
    const loaded = await (await fetch(url)).json();
    const save = value => fetch(url, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(value) });
    assert.equal((await save({ content: "no version" })).status, 428);
    app.write("safe.md", "# External\n");
    assert.equal((await save({ content: "stale", version: loaded.version })).status, 409);
    const fresh = await (await fetch(url)).json();
    assert.equal((await save({ content: "# Saved\n", version: fresh.version })).status, 200);
    const bad = await fetch(url, { method: "PUT", body: "{" });
    assert.equal(bad.status, 400); assert.match((await bad.json()).error, /JSON/);
    assert.equal((await save({ content: "x".repeat(2 * 1024 * 1024) })).status, 413);
  } finally { await server.close(); app.cleanup(); }
});
