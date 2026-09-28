// /ai/* routes over real HTTP against a fixture app in AI demo mode (so no CLI is spawned):
// the SSE stream's event sequence, model passthrough/validation, and the models endpoint.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestApp, startTestServer } from "./support/test-server.js";

function withAiAgent(app, aiAgent) {
  const file = path.join(app.appDir, "workbench.json");
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  config.Application.ai_agent = aiAgent;
  fs.writeFileSync(file, JSON.stringify(config, null, 2));
}

// Reads a whole (finite) SSE response into [{event, data}] — the server ends the response after
// its done/error event.
async function readSse(response) {
  const text = await response.text();
  return text.split(/\n\n/).map((block) => {
    const event = block.match(/^event: (.*)$/m)?.[1];
    const data = block.match(/^data: (.*)$/m)?.[1];
    return event ? { event, data: data ? JSON.parse(data) : null } : null;
  }).filter(Boolean);
}

const streamUrl = (baseUrl, payload) => `${baseUrl}/ai/ask-stream?payload=${encodeURIComponent(JSON.stringify(payload))}`;

test("AI routes (demo mode): SSE stream, model selection, models list", async (t) => {
  const app = makeTestApp({ withGit: false });
  withAiAgent(app, { mode: "demo", access: "full" });
  const server = await startTestServer(app.appDir);
  t.after(async () => { await server.close(); app.cleanup(); });

  await t.test("ask-stream sends requestId first, then done carrying the chosen model", async () => {
    const response = await fetch(streamUrl(server.baseUrl, { question: "What is this page?", agent: "claude", model: "sonnet" }));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/event-stream/);
    const events = await readSse(response);
    assert.equal(events[0].event, "requestId");
    assert.match(events[0].data.requestId, /^[0-9a-f-]{36}$/);
    const done = events.find((e) => e.event === "done");
    assert.ok(done, `expected a done event, got ${JSON.stringify(events)}`);
    assert.equal(done.data.demo, true);
    assert.equal(done.data.model, "sonnet");
    assert.equal(done.data.agent, "claude");
    assert.match(done.data.prompt, /What is this page\?/);
    // The agent works in the app's folder, not the server's cwd.
    assert.ok(done.data.prompt.includes(`application's folder (${app.appDir})`), done.data.prompt);
  });

  await t.test("ask-stream without a model reports the CLI default (null)", async () => {
    const events = await readSse(await fetch(streamUrl(server.baseUrl, { question: "hi", agent: "codex" })));
    const done = events.find((e) => e.event === "done");
    assert.equal(done.data.model, null);
    assert.equal(done.data.agent, "codex");
  });

  await t.test("ask-stream with an invalid model ends with an error event, nothing spawned", async () => {
    const events = await readSse(await fetch(streamUrl(server.baseUrl, { question: "hi", model: "--dangerously-skip-permissions" })));
    const error = events.find((e) => e.event === "error");
    assert.ok(error, `expected an error event, got ${JSON.stringify(events)}`);
    assert.match(error.data.error, /Invalid model name/);
    assert.ok(!events.some((e) => e.event === "done"));
  });

  await t.test("ask-stream without a question is a 400", async () => {
    const response = await fetch(streamUrl(server.baseUrl, { question: "  " }));
    assert.equal(response.status, 400);
  });

  await t.test("POST /ai/ask honors the model too", async () => {
    const response = await fetch(`${server.baseUrl}/ai/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "hi", model: "opus" }) });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.model, "opus");
    const bad = await fetch(`${server.baseUrl}/ai/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "hi", model: "a b" }) });
    assert.equal(bad.status, 400);
  });

  await t.test("GET /ai/models?agent=claude lists selectable models", async () => {
    const response = await fetch(`${server.baseUrl}/ai/models?agent=claude`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.agent, "claude");
    assert.ok(body.models.some((m) => m.id === "sonnet"));
  });

  await t.test("POST /ai/cancel for an unknown request reports nothing cancelled", async () => {
    const response = await fetch(`${server.baseUrl}/ai/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ requestId: "nope" }) });
    assert.deepEqual(await response.json(), { cancelled: false });
  });
});

test("AI routes (access none): stream and models are refused", async (t) => {
  const app = makeTestApp({ withGit: false });
  withAiAgent(app, { mode: "live", access: "none" });
  const server = await startTestServer(app.appDir);
  t.after(async () => { await server.close(); app.cleanup(); });

  const events = await readSse(await fetch(streamUrl(server.baseUrl, { question: "hi", model: "sonnet" })));
  const error = events.find((e) => e.event === "error");
  assert.ok(error);
  assert.match(error.data.error, /disabled/i);
  const models = await fetch(`${server.baseUrl}/ai/models?agent=claude`);
  assert.equal(models.status, 503);
});
