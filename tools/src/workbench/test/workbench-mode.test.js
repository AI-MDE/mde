import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { makeTestApp, startTestServer } from "./support/test-server.js";
import { LazyRuntimePlugin } from "../src/server/lazy-runtime.ts";
import { parseArgs } from "../../cli/index.mjs";

test("browsing never loads malformed runtime artifacts; initialization can retry", async () => {
  const app = makeTestApp();
  app.write("specs/requirements/entities/widget.json", "invalid runtime JSON");
  app.write("document.md", "# Browse this without a runtime\n");
  const server = await startTestServer(app.appDir);
  try {
    assert.equal(server.bundle.runtime.status, "unloaded");
    for (const route of ["/", "/api/version", "/api/ui-modes", "/api/tree", "/api/concept-types", "/api/file?path=document.md"]) {
      assert.equal((await fetch(server.baseUrl + route)).status, 200, route);
    }
    assert.equal(server.bundle.runtime.status, "unloaded");
    assert.equal("entities" in server.ctx, false);
    assert.equal("store" in server.ctx, false);
    assert.equal((await fetch(server.baseUrl + "/model")).status, 500);
    assert.equal(server.bundle.runtime.status, "failed");
    app.write("specs/requirements/entities/widget.json", JSON.stringify({ type: "entity", name: "Widget", key: "id", attributes: { id: { type: "uuid" } } }));
    const [first, second] = await Promise.all([server.bundle.runtime.ensure(), server.bundle.runtime.ensure()]);
    assert.equal(first, second);
    assert.ok(first.ctx.store);
    assert.ok(first.ctx.entities.has("Widget"));
    assert.equal(server.bundle.runtime.status, "ready");
  } finally { await server.close(); app.cleanup(); }
});

test("the runtime reloads its model after the Specs change: an ABE folder added after it loaded is found", async () => {
  const app = makeTestApp();
  app.write("specs/requirements/capabilities/hr/employee/employee.json", JSON.stringify({ type: "entity", name: "Employee", key: "id", attributes: { id: { type: "uuid" } } }));
  const server = await startTestServer(app.appDir);
  try {
    const first = await server.bundle.runtime.ensure();
    assert.deepEqual([...first.ctx.entities.keys()], ["Employee"]);
    app.write("specs/requirements/capabilities/hr/client/client.json", JSON.stringify({ type: "entity", name: "Client", key: "id", attributes: { id: { type: "uuid" } } }));
    server.bundle.runtime.reload();
    assert.equal(server.bundle.runtime.status, "unloaded");
    const second = await server.bundle.runtime.ensure();
    assert.notEqual(first, second);
    assert.deepEqual([...second.ctx.entities.keys()].sort(), ["Client", "Employee"]);
  } finally { await server.close(); app.cleanup(); }
});

test("knowledge mode has no runtime or fabricated runtime objects", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  const plugin = new LazyRuntimePlugin({ ...server.ctx, workbenchMode: "knowledge" });
  try {
    await assert.rejects(plugin.ensure(), error => error.status === 409);
    assert.equal(plugin.status, "unloaded");
    await plugin.dispose();
    await assert.rejects(plugin.ensure(), error => error.status === 503);
  } finally { await server.close(); app.cleanup(); }
});

test("Workbench CLI has explicit arguments in both supported syntaxes", () => {
  const spaced = parseArgs(["workbench", "C:/my project", "--port", "3092", "--host", "127.0.0.1", "--mode", "knowledge"]);
  const equals = parseArgs(["workbench", "C:/my project", "--port=3092", "--host=127.0.0.1", "--mode=knowledge"]);
  assert.deepEqual(spaced, equals);
  assert.equal(spaced.project, "C:/my project");
  assert.throws(() => parseArgs(["workbench", "--port"]), /requires a value/);
  assert.throws(() => parseArgs(["workbench", "--mode", "invalid"]), /knowledge or execution/);
});
