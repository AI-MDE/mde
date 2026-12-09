import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestApp, startTestServer } from "./support/test-server.js";
import { CorsPolicy } from "../src/core/server/CorsPolicy.ts";
const allowedOrigin = (origin, configured) => new CorsPolicy(configured).allowedOrigin(origin);

test("local development origins are allowed by default; MDE_RUNTIME_ORIGINS replaces them", () => {
  assert.equal(allowedOrigin("http://localhost:5173", ""), "http://localhost:5173");
  assert.equal(allowedOrigin("http://127.0.0.1:3000", ""), "http://127.0.0.1:3000");
  assert.equal(allowedOrigin("https://example.com", ""), null);
  assert.equal(allowedOrigin("http://localhost:5173", "https://app.example.com"), null);
  assert.equal(allowedOrigin("https://app.example.com", "https://app.example.com, https://other.test"), "https://app.example.com");
  assert.equal(allowedOrigin("https://anything.test", "*"), "https://anything.test");
});

test("the Workbench opens the runtime's API to a local frontend, and never its own API", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  const origin = "http://localhost:5173";
  try {
    const model = await fetch(`${server.baseUrl}/model`, { headers: { origin } });
    assert.equal(model.status, 200);
    assert.equal(model.headers.get("access-control-allow-origin"), origin);

    const preflight = await fetch(`${server.baseUrl}/api/Widget`, { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } });
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get("access-control-allow-headers"), /x-role/);
    const created = await fetch(`${server.baseUrl}/api/Widget`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ name: "Sprocket" }) });
    assert.equal(created.status, 201);
    assert.equal(created.headers.get("access-control-allow-origin"), origin);

    const own = await fetch(`${server.baseUrl}/api/version`, { headers: { origin } });
    assert.equal(own.status, 200);
    assert.equal(own.headers.get("access-control-allow-origin"), null, "the Workbench's own API is not opened");
    assert.equal((await fetch(`${server.baseUrl}/model`, { headers: { origin: "https://elsewhere.test" } })).headers.get("access-control-allow-origin"), null);
  } finally { await server.close(); app.cleanup(); }
});

test("the Workbench's bypass skips the runtime's role checks; a cross-origin frontend cannot send it", async () => {
  const app = makeTestApp();
  const file = `${app.appDir}/specs/requirements/entities/widget.json`;
  const widget = JSON.parse(fs.readFileSync(file, "utf8"));
  widget.authorization = { list: { Admin: "Yes", Guest: "No" } };
  fs.writeFileSync(file, JSON.stringify(widget));
  const server = await startTestServer(app.appDir);
  try {
    assert.equal((await fetch(`${server.baseUrl}/api/Widget`, { headers: { "x-role": "Guest" } })).status, 403);
    assert.equal((await fetch(`${server.baseUrl}/api/Widget`, { headers: { "x-role": "Guest", "x-mde-bypass-authorization": "1" } })).status, 200);
    const preflight = await fetch(`${server.baseUrl}/api/Widget`, { method: "OPTIONS", headers: { origin: "http://localhost:5173", "access-control-request-method": "GET" } });
    assert.doesNotMatch(preflight.headers.get("access-control-allow-headers"), /bypass/);
  } finally { await server.close(); app.cleanup(); }
});

test("a data list filters on the entity's attributes only; the page's ?folder= is not a filter", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    for (const name of ["Sprocket", "Gear"]) await fetch(`${server.baseUrl}/api/Widget`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    const all = await (await fetch(`${server.baseUrl}/api/Widget?folder=${encodeURIComponent(app.appDir)}`)).json();
    assert.deepEqual(all.map((w) => w.name).sort(), ["Gear", "Sprocket"]);
    const one = await (await fetch(`${server.baseUrl}/api/Widget?name=Gear&folder=x`)).json();
    assert.deepEqual(one.map((w) => w.name), ["Gear"]);
  } finally { await server.close(); app.cleanup(); }
});

// The Method's Use Case location allows use cases under their capability
// (specs/requirements/capabilities/<capability>/use-cases/) as well as in
// specs/requirements/use-cases/. The runtime read only the latter, so an application organized
// by capability had no use cases in Live.
test("use cases under a capability are read, as well as those in requirements/use-cases", async () => {
  const app = makeTestApp({ withGit: false });
  const write = (rel, title) => {
    const file = path.join(app.appDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `---\ntype: use-case\ntitle: ${title}\n---\n\n# ${title}\n\n## Goal\n\nDo it.\n\n## Flow\n\n1. Someone does it.\n`);
  };
  write("specs/requirements/capabilities/sales/use-cases/place-order.md", "Place Order");
  write("specs/requirements/use-cases/cancel-order.md", "Cancel Order");
  const server = await startTestServer(app.appDir);
  try {
    const res = await fetch(`${server.baseUrl}/use-cases`);
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(await res.json()).sort(), ["Cancel Order", "Place Order"]);
  } finally { await server.close(); }
});
