import test from "node:test";
import assert from "node:assert/strict";
import { makeTestApp } from "./support/test-server.js";
import { startRuntime, allowedOrigin } from "../src/server/runtime-server.ts";
import { parseArgs } from "../../cli/index.mjs";

test("local development origins are allowed by default; --origin replaces them", () => {
  assert.equal(allowedOrigin("http://localhost:5173"), "http://localhost:5173");
  assert.equal(allowedOrigin("http://127.0.0.1:3000"), "http://127.0.0.1:3000");
  assert.equal(allowedOrigin("https://example.com"), null);
  assert.equal(allowedOrigin("http://localhost:5173", ["https://app.example.com"]), null);
  assert.equal(allowedOrigin("https://app.example.com", ["https://app.example.com"]), "https://app.example.com");
  assert.equal(allowedOrigin("https://anything.test", ["*"]), "https://anything.test");
  assert.deepEqual(parseArgs(["runtime", "app", "--port", "4000", "--origin", "http://a.test", "--origin", "http://b.test"]).origins, ["http://a.test", "http://b.test"]);
});

test("the runtime serves its API on its own port, with CORS for a local frontend, and nothing of the Workbench", async () => {
  const app = makeTestApp();
  const runtime = await startRuntime({ project: app.appDir, port: 0, host: "127.0.0.1" });
  const base = `http://127.0.0.1:${runtime.server.address().port}`;
  try {
    const origin = "http://localhost:5173";
    const model = await fetch(`${base}/model`, { headers: { origin } });
    assert.equal(model.status, 200);
    assert.equal(model.headers.get("access-control-allow-origin"), origin);
    assert.ok(JSON.stringify(await model.json()).includes("Widget"));

    const preflight = await fetch(`${base}/data/Widget`, { method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } });
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get("access-control-allow-headers"), /x-role/);

    const created = await fetch(`${base}/data/Widget`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ name: "Sprocket" }) });
    assert.equal(created.status, 201);
    const list = await (await fetch(`${base}/data/Widget`, { headers: { origin } })).json();
    assert.ok(list.some((w) => w.name === "Sprocket"));

    assert.equal((await fetch(`${base}/api/tree`)).status, 404, "no Workbench routes");
    assert.equal((await fetch(`${base}/model`, { headers: { origin: "https://elsewhere.test" } })).headers.get("access-control-allow-origin"), null);
  } finally { await runtime.close(); app.cleanup(); }
});
