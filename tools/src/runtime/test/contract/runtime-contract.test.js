// The runtime contract (SCENARIOS.md), tested at the HTTP interface through the Workbench server.
// C* scenarios are the behavior callers rely on; B* scenarios pin the defects the runtime rewrite
// fixed, so they stay fixed.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { makeTestApp, startTestServer } from "../../../workbench/test/support/test-server.js";
import { writeContractModel } from "./model.js";

const BYPASS = { "x-mde-bypass-authorization": "1" };

async function boot(appDir) {
  let app;
  if (!appDir) { app = makeTestApp({ withGit: false }); writeContractModel(app.appDir); appDir = app.appDir; }
  const server = await startTestServer(appDir);
  async function call(method, url, { body, headers = BYPASS, raw } = {}) {
    const res = await fetch(`${server.baseUrl}${url}`, {
      method, headers: { ...(body !== undefined || raw !== undefined ? { "content-type": "application/json" } : {}), ...headers },
      body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    return { status: res.status, body: json, text };
  }
  return {
    appDir, call,
    get: (url, opts) => call("GET", url, opts),
    post: (url, body, opts = {}) => call("POST", url, { ...opts, body }),
    patch: (url, body, opts = {}) => call("PATCH", url, { ...opts, body }),
    del: (url, opts) => call("DELETE", url, opts),
    close: () => server.close(),
    cleanup: () => app?.cleanup?.(),
  };
}

// One fresh application per test: every scenario starts from the seed.
function scenario(name, options, fn) {
  if (typeof options === "function") { fn = options; options = {}; }
  test(name, options, async () => {
    const rt = await boot();
    try { await fn(rt); } finally { await rt.close(); rt.cleanup(); }
  });
}

// ---- Model and metadata ----

scenario("C1 /model lists every entity with its attributes, key, operations, relationships, description", async (rt) => {
  const { status, body } = await rt.get("/model");
  assert.equal(status, 200);
  for (const name of ["Customer", "Equipment", "Person", "ServiceRequest", "LoopA", "LoopB"]) assert.ok(body[name], name);
  assert.equal(body.Customer.key, "id");
  assert.equal(body.Customer.description, "A business we serve.");
  assert.ok(body.Customer.operations.create && body.ServiceRequest.operations.submit);
  assert.ok(Object.values(body.Customer.relationships || {}).some((r) => r.entity === "Equipment"));
});

scenario("C2 /use-cases lists the use cases; /capabilities the capabilities and their ABEs", async (rt) => {
  const useCases = (await rt.get("/use-cases")).body;
  assert.ok(useCases.SubmitAndAccept && useCases["Walk Through"]);
  const caps = (await rt.get("/capabilities")).body;
  assert.deepEqual(caps.map((c) => [c.id, c.abes.map((a) => [a.id, a.primary])]), [["service", [["customer", "Customer"]]]]);
});

scenario("C3 entities from ABE folders and from requirements/entities/ both load; references resolve across them", async (rt) => {
  const model = (await rt.get("/model")).body;
  assert.deepEqual(model.Equipment.attributes.customer, { type: "reference", entity: "Customer", required: true });
  assert.equal(model.Equipment.attributes.owner.entity, "Person", "Person lives in requirements/entities/");
});

// ---- Reading ----

scenario("C4 a list gives each record's references by their display label", async (rt) => {
  const { status, body } = await rt.get("/data/Equipment");
  assert.equal(status, 200);
  const eq = body.find((r) => r.id === "eq-1");
  assert.equal(eq._labels.customer, "Acme");
});

scenario("C5 one record with its labels; an unknown id is 404", async (rt) => {
  const one = await rt.get("/data/Equipment/eq-1");
  assert.equal(one.status, 200);
  assert.equal(one.body.serial, "SN-1");
  assert.equal(one.body._labels.customer, "Acme");
  const missing = await rt.get("/data/Equipment/nope");
  assert.equal(missing.status, 404);
  assert.ok(missing.body.error);
});

scenario("C6 a list filters by a declared attribute; other parameters are ignored", async (rt) => {
  const { body } = await rt.get("/data/Customer?tier=Gold&folder=whatever");
  assert.deepEqual(body.map((r) => r.id), ["cust-1"]);
});

scenario("B1 a list filter matches a number or boolean attribute", async (rt) => {
  assert.deepEqual((await rt.get("/data/Customer?credit=500")).body.map((r) => r.id), ["cust-1"]);
  assert.deepEqual((await rt.get("/data/Customer?active=true")).body.map((r) => r.id), ["cust-1"]);
});

scenario("C7 an unknown entity is 404 on both APIs", async (rt) => {
  assert.equal((await rt.get("/data/Nope")).status, 404);
  assert.equal((await rt.get("/api/Nope")).status, 404);
});

scenario("C8 a record's history lists its changes, oldest first", async (rt) => {
  await rt.post("/api/ServiceRequest/submit", { id: "sr-1" });
  const { status, body } = await rt.get("/history/ServiceRequest/sr-1");
  assert.equal(status, 200);
  assert.deepEqual(body.map((e) => e.action), ["create", "transition"]);
});

// ---- Creating ----

scenario("C9 creating returns the record, 201, with a generated key when none is given", async (rt) => {
  const { status, body } = await rt.post("/data/Customer", { name: "Gamma" });
  assert.equal(status, 201);
  assert.ok(body.id);
  assert.equal((await rt.get(`/data/Customer/${encodeURIComponent(body.id)}`)).status, 200);
});

scenario("C10 a missing required attribute is refused, naming it; nothing is stored", async (rt) => {
  const before = (await rt.get("/data/Customer")).body.length;
  const { status, body } = await rt.post("/data/Customer", { tier: "Gold" });
  assert.equal(status, 400);
  assert.match(body.error, /name/);
  assert.equal((await rt.get("/data/Customer")).body.length, before);
});

scenario("C11 a reference to a record that does not exist is refused; nothing is stored", async (rt) => {
  const { status } = await rt.post("/data/Equipment", { serial: "SN-9", customer: "no-such" });
  assert.equal(status, 400);
  assert.ok(!(await rt.get("/data/Equipment")).body.some((r) => r.serial === "SN-9"));
});

scenario("B2 creating with an existing id is refused, 409; the existing record is unchanged", async (rt) => {
  const { status } = await rt.post("/data/Customer", { id: "cust-1", name: "Impostor" });
  assert.equal(status, 409);
  assert.equal((await rt.get("/data/Customer/cust-1")).body.name, "Acme");
});

scenario("C12 a declared default is applied when the value is absent", async (rt) => {
  const { body } = await rt.post("/data/ServiceRequest", { title: "New" });
  assert.equal(body.status, "Draft");
});

// ---- Updating ----

scenario("C13 updating changes the given attributes, 200; an unknown id is 404", async (rt) => {
  const { status, body } = await rt.patch("/data/Customer/cust-1", { name: "Acme Ltd" });
  assert.equal(status, 200);
  assert.equal(body.name, "Acme Ltd");
  assert.equal((await rt.get("/data/Customer/cust-1")).body.name, "Acme Ltd");
  assert.equal((await rt.patch("/data/Customer/nope", { name: "x" })).status, 404);
});

scenario("C14 an unknown or read-only attribute is refused, 400", async (rt) => {
  assert.equal((await rt.patch("/data/Customer/cust-1", { nope: 1 })).status, 400);
  assert.equal((await rt.patch("/data/ServiceRequest/sr-1", { createdAt: "2020-01-01" })).status, 400, "audit's createdAt is read-only");
});

scenario("B3 a refused update leaves the record exactly as it was", async (rt) => {
  const { status } = await rt.patch("/data/Customer/cust-1", { name: "Changed", nope: 1 });
  assert.equal(status, 400);
  assert.equal((await rt.get("/data/Customer/cust-1")).body.name, "Acme");
});

scenario("B4 clearing a required attribute is refused", async (rt) => {
  assert.equal((await rt.patch("/data/Customer/cust-1", { name: "" })).status, 400);
  assert.equal((await rt.patch("/data/Customer/cust-1", { name: null })).status, 400);
  assert.equal((await rt.get("/data/Customer/cust-1")).body.name, "Acme");
});

// ---- Deleting ----

scenario("C15 deleting removes the record, 204; an unknown id is 404", async (rt) => {
  assert.equal((await rt.del("/data/Customer/cust-2")).status, 204);
  assert.equal((await rt.get("/data/Customer/cust-2")).status, 404);
  assert.equal((await rt.del("/data/Customer/cust-2")).status, 404);
});

scenario("B5 deleting a record others reference is refused, 409, naming what references it", async (rt) => {
  const { status, body } = await rt.del("/data/Customer/cust-1");
  assert.equal(status, 409);
  assert.match(body.error, /Equipment/);
  assert.equal((await rt.get("/data/Customer/cust-1")).status, 200);
});

// ---- Operations and transitions ----

scenario("C16 an operation runs a transition, 200", async (rt) => {
  const { status, body } = await rt.post("/api/ServiceRequest/submit", { id: "sr-1" });
  assert.equal(status, 200);
  assert.equal(body.status, "Submitted");
});

scenario("C17 a transition from a state it does not start from is refused; the state is unchanged", async (rt) => {
  assert.equal((await rt.post("/api/ServiceRequest/accept", { id: "sr-1" })).status, 400);
  assert.equal((await rt.get("/data/ServiceRequest/sr-1")).body.status, "Draft");
});

scenario("C18 a failing rule refuses the operation with the rule's message", async (rt) => {
  await rt.post("/api/ServiceRequest/submit", { id: "sr-1" });
  const { status, body } = await rt.post("/api/ServiceRequest/accept", { id: "sr-1" });
  assert.equal(status, 400);
  assert.match(body.error, /needs a technician/);
});

scenario("B6 a transition refused by a constraint leaves the state unchanged", async (rt) => {
  await rt.post("/api/ServiceRequest/submit", { id: "sr-1" });
  await rt.post("/api/ServiceRequest/accept", { id: "sr-1" });
  assert.equal((await rt.get("/data/ServiceRequest/sr-1")).body.status, "Submitted");
});

scenario("C19 an unknown operation is refused", async (rt) => {
  assert.equal((await rt.post("/api/ServiceRequest/fly", { id: "sr-1" })).status, 400);
});

// ---- The second API ----

scenario("C20 /api/<Entity> behaves as /data/<Entity> for create, read, update, delete", async (rt) => {
  const created = await rt.post("/api/Customer", { name: "Delta" });
  assert.equal(created.status, 201);
  const id = created.body.id;
  assert.ok((await rt.get("/api/Customer")).body.some((r) => r.id === id));
  assert.equal((await rt.get(`/api/Customer/${id}`)).body.name, "Delta");
  assert.equal((await rt.patch(`/api/Customer/${id}`, { name: "Delta 2" })).body.name, "Delta 2");
  assert.equal((await rt.del(`/api/Customer/${id}`)).status, 204);
  assert.equal((await rt.get(`/api/Customer/${id}`)).status, 404);
});

scenario("B7 an id that needs encoding works the same on both APIs", async (rt) => {
  assert.equal((await rt.post("/data/Customer", { id: "a b/c", name: "Spaced" })).status, 201);
  const path = `/Customer/${encodeURIComponent("a b/c")}`;
  assert.equal((await rt.get(`/data${path}`)).status, 200);
  assert.equal((await rt.get(`/api${path}`)).status, 200);
});

// ---- Use cases ----

scenario("C21 a use case runs its steps in order and returns each step's result", async (rt) => {
  await rt.patch("/data/ServiceRequest/sr-1", { technician: "Sam" });
  const { status, body } = await rt.post("/use-cases/SubmitAndAccept/run", { request: "sr-1" });
  assert.equal(status, 200);
  assert.deepEqual(body.results.map((r) => r.title), ["Submit", "Accept"]);
  assert.equal((await rt.get("/data/ServiceRequest/sr-1")).body.status, "Accepted");
});

scenario("C22 a Markdown use case (a walkthrough) is refused", async (rt) => {
  assert.equal((await rt.post("/use-cases/Walk%20Through/run", {})).status, 400);
});

scenario("B8 a use case whose second step fails leaves the first step's change undone", async (rt) => {
  assert.equal((await rt.post("/use-cases/SubmitAndAccept/run", { request: "sr-1" })).status, 400);
  assert.equal((await rt.get("/data/ServiceRequest/sr-1")).body.status, "Draft");
});

// ---- Authorization ----

scenario("C23 an allowed role succeeds; a denied one is 403 naming the role and operation", async (rt) => {
  const allowed = await rt.post("/data/ServiceRequest", { title: "By dispatcher" }, { headers: { "x-role": "Dispatcher" } });
  assert.equal(allowed.status, 201);
  const denied = await rt.post("/data/ServiceRequest", { title: "By manager" }, { headers: { "x-role": "Manager" } });
  assert.equal(denied.status, 403);
  assert.match(denied.body.error, /Manager.*create/);
});

scenario("C24 an entity with no Authorization table allows every role", async (rt) => {
  assert.equal((await rt.get("/data/Customer", { headers: { "x-role": "Anyone" } })).status, 200);
});

scenario("C25 the bypass header skips the checks", async (rt) => {
  assert.equal((await rt.post("/data/ServiceRequest", { title: "Bypassed" }, { headers: { "x-role": "Manager", ...BYPASS } })).status, 201);
});

scenario("B9 roles match the Authorization table whatever their case", async (rt) => {
  assert.equal((await rt.post("/data/ServiceRequest", { title: "lowercase role" }, { headers: { "x-role": "dispatcher" } })).status, 201);
});

// ---- Labels ----

scenario("C26 a display of first and last name is both, joined by a space", async (rt) => {
  assert.equal((await rt.get("/data/Equipment/eq-1")).body._labels.owner, "Ada Lovelace");
});

scenario("B10 a display that refers back to itself gives a label, not a failure", async (rt) => {
  assert.equal((await rt.post("/data/LoopA", { id: "a-1" })).status, 201);
  assert.equal((await rt.post("/data/LoopB", { id: "b-1", a: "a-1" })).status, 201);
  assert.equal((await rt.patch("/data/LoopA/a-1", { b: "b-1" })).status, 200);
  const { status, body } = await rt.get("/data/LoopB/b-1");
  assert.equal(status, 200);
  assert.equal(typeof body._labels.a, "string");
});

// ---- Errors and limits ----

scenario("B11 an internal failure is 500 with a generic message", async (rt) => {
  const { status, body } = await rt.post("/use-cases/Broken/run", {});
  assert.equal(status, 500);
  assert.doesNotMatch(body.error, /Cannot read|undefined/);
});

scenario("B12 an oversized body is 413; a body that is not JSON is 400", async (rt) => {
  assert.equal((await rt.call("POST", "/data/Customer", { raw: "{" })).status, 400);
  const huge = JSON.stringify({ name: "x".repeat(1_100_000) });
  assert.equal((await rt.call("POST", "/data/Customer", { raw: huge })).status, 413);
});

// ---- Persistence ----

test("C27 with JSON persistence every change is written, and a restart reads it back", async () => {
  const first = await boot();
  try {
    await first.post("/data/Customer", { id: "cust-9", name: "Persisted" });
    const stored = JSON.parse(fs.readFileSync(path.join(first.appDir, "data.json"), "utf8"));
    assert.ok(JSON.stringify(stored).includes("Persisted"));
  } finally { await first.close(); }
  const second = await boot(first.appDir);
  try { assert.equal((await second.get("/data/Customer/cust-9")).body.name, "Persisted"); }
  finally { await second.close(); first.cleanup(); }
});

scenario("C28 the seed loads on first start: references, enum casing, and a refused record skipped", async (rt) => {
  assert.equal((await rt.get("/data/Customer/cust-2")).body.tier, "Silver", "\"silver\" in the seed");
  assert.equal((await rt.get("/data/Equipment/eq-1")).status, 200);
  assert.equal((await rt.get("/data/Equipment/eq-bad")).status, 404, "its customer does not exist: skipped");
});

// ---- Security ----

scenario("B13 a project's .env is never readable through the runtime", async (rt) => {
  for (const url of ["/files/content?path=.env", "/files/content?path=%2F.env", "/files/list?path=."]) {
    const { text } = await rt.get(url);
    assert.doesNotMatch(text, /topsecret-value/, url);
    assert.doesNotMatch(text, /"\.env"/, url);
  }
});
