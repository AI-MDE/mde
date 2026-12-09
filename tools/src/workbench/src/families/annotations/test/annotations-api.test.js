// /api/annotations over real HTTP: creating, updating one annotation without touching the others,
// screenshots stored as files and cleaned up, removing, and each project keeping its own.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestApp, startTestServer } from "../../../../test/support/test-server.js";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const json = (res) => res.json();

async function withServer(fn) {
  const app = makeTestApp({ withGit: false });
  const server = await startTestServer(app.appDir);
  const api = (p, init) => fetch(`${server.baseUrl}${p}`, init);
  const send = (method, p, body) => api(p, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  try { await fn({ app, api, send }); } finally { await server.close(); app.cleanup(); }
}

test("an annotation is created, then changed one field at a time; the others are left alone", async () => {
  await withServer(async ({ api, send }) => {
    const a = await json(await send("POST", "/api/annotations", { pagePath: "specs/a.md", note: "First", target: { selector: "h2", tag: "h2", text: "A" } }));
    const b = await json(await send("POST", "/api/annotations", { pagePath: "specs/b.md", note: "Second" }));
    assert.equal(a.done, false);
    assert.equal(a.note, "First");

    const changed = await send("PATCH", `/api/annotations/${a.id}`, { note: "  First, edited  " });
    assert.equal(changed.status, 200);
    assert.equal((await json(changed)).note, "First, edited");
    const closed = await json(await send("PATCH", `/api/annotations/${a.id}`, { done: true }));
    assert.equal(closed.done, true);
    assert.equal(closed.note, "First, edited", "a field not sent is kept");
    assert.deepEqual(closed.target, { selector: "h2", tag: "h2", text: "A" });

    const all = (await json(await api("/api/annotations"))).annotations;
    assert.deepEqual(all.map((x) => [x.note, x.done]), [["First, edited", true], ["Second", false]]);
    assert.ok(all.find((x) => x.id === b.id), "the other annotation is still there");
  });
});

test("an update is checked: unknown id, empty note, a done that is not true or false", async () => {
  await withServer(async ({ send }) => {
    const a = await json(await send("POST", "/api/annotations", { pagePath: "x.md", note: "N" }));
    assert.equal((await send("PATCH", "/api/annotations/no-such-id", { note: "x" })).status, 404);
    assert.equal((await send("PATCH", `/api/annotations/${a.id}`, { note: "   " })).status, 400);
    assert.equal((await send("PATCH", `/api/annotations/${a.id}`, { done: "yes" })).status, 400);
    assert.equal((await send("PATCH", `/api/annotations/${a.id}`, { screenshot: 42 })).status, 400);
    assert.equal((await send("POST", "/api/annotations", { pagePath: "x.md", note: "" })).status, 400);
  });
});

test("a screenshot is stored as a file, replaced and removed with it, and served back", async () => {
  await withServer(async ({ app, api, send }) => {
    const a = await json(await send("POST", "/api/annotations", { pagePath: "x.md", note: "With a picture", screenshot: PNG }));
    assert.match(a.screenshot, /^work\/notes\/.+\.png$|annotation/, a.screenshot);
    const first = path.join(app.appDir, a.screenshot);
    assert.ok(fs.existsSync(first), "the image is a file");
    const served = await api(`/api/annotation-screenshot?path=${encodeURIComponent(a.screenshot)}`);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get("content-type"), "image/png");

    // replaced: the same file name, rewritten; removed: the file goes
    const replaced = await json(await send("PATCH", `/api/annotations/${a.id}`, { screenshot: PNG }));
    assert.ok(fs.existsSync(path.join(app.appDir, replaced.screenshot)));
    const cleared = await json(await send("PATCH", `/api/annotations/${a.id}`, { screenshot: null }));
    assert.equal(cleared.screenshot, null);
    assert.equal(fs.existsSync(first), false, "the old image is removed with the screenshot");

    // a screenshot path outside the screenshots folder is never served
    assert.equal((await api(`/api/annotation-screenshot?path=${encodeURIComponent("workbench.json")}`)).status, 404);
  });
});

test("removing an annotation removes its screenshot; removing it again is a 404", async () => {
  await withServer(async ({ app, api, send }) => {
    const a = await json(await send("POST", "/api/annotations", { pagePath: "x.md", note: "Gone soon", screenshot: PNG }));
    const file = path.join(app.appDir, a.screenshot);
    assert.equal((await api(`/api/annotations/${a.id}`, { method: "DELETE" })).status, 204);
    assert.equal(fs.existsSync(file), false);
    assert.equal((await api(`/api/annotations/${a.id}`, { method: "DELETE" })).status, 404);
    assert.deepEqual((await json(await api("/api/annotations"))).annotations, []);
  });
});

test("annotations persist across a server restart", async () => {
  const app = makeTestApp({ withGit: false });
  try {
    let server = await startTestServer(app.appDir);
    const created = await (await fetch(`${server.baseUrl}/api/annotations`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pagePath: "x.md", note: "Kept" }) })).json();
    await fetch(`${server.baseUrl}/api/annotations/${created.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ done: true }) });
    await server.close();
    const { reloadBundle } = await import("../../../server/project-bundle.ts");
    await reloadBundle(path.join(app.appDir, "mde.json"));
    server = await startTestServer(app.appDir);
    const all = (await (await fetch(`${server.baseUrl}/api/annotations`)).json()).annotations;
    assert.deepEqual(all.map((x) => [x.note, x.done]), [["Kept", true]]);
    await server.close();
  } finally { app.cleanup(); }
});
