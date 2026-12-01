import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runProbe, probeExpectations, apiRoot, writeProbeReport } from "../../cli/probe.mjs";
import { parseTrx, parseCobertura, parseLcov, trxSuites, rawCoverage } from "../../cli/native-results.mjs";
import { testCounts } from "../../cli/evidence-facts.mjs";
import { analyzeCodeCoverage } from "../../cli/coverage-report.mjs";

// A project with one capability: Order, two roles. The clerk takes orders (create, submit, read);
// the sales admin approves them (approve, read).
function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-probe-"));
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  write("specs/requirements/roles/clerk.md", "---\ntype: role\ntitle: Clerk\nid: clerk\n---\n");
  write("specs/requirements/roles/sales-admin.md", "---\ntype: role\ntitle: Sales Admin\nid: salesAdmin\n---\n");
  write("specs/requirements/capabilities/sales/order/order.md", [
    "---", "type: entity", "title: Order", "---", "", "# Order", "", "## Operations", "",
    "- **Create** — open an order", "- **Read** — view it", "- **Submit** — send it", "",
    "## Transitions", "", "- Submitted → Approved: Approve", "",
  ].join("\n"));
  const useCase = (file, actors, ops) => write(`specs/requirements/capabilities/sales/use-cases/${file}.md`, [
    "---", "type: use-case", `title: ${file}`, "---", "", "## Actors", "", ...actors.map((a) => `- [${a}](../../../roles/${a}.md)`), "",
    "## Invoked Entity Operations", "", ...ops.map((o) => `- [Order](../order/order.md) — ${o}`), "",
  ].join("\n"));
  useCase("take-order", ["clerk"], ["Create", "Submit"]);
  useCase("approve-order", ["sales-admin"], ["Approve", "Read"]);
  write(".env", "API_PORT=4100\nBASE_PATH=/shop\nAPI_BASE=/api\n");
  return { dir, write };
}

const ROUTES = [
  { entity: "Order", operation: "create", method: "POST", path: "/orders" },
  { entity: "Order", operation: "read", method: "GET", path: "/orders/{id}" },
  { entity: "Order", operation: "submit", method: "POST", path: "/orders/{id}/submit" },
  { entity: "Order", operation: "approve", method: "POST", path: "/orders/{id}/approve" },
];
const GRANTS = { "POST /orders": ["clerk"], "GET /orders/:id": ["clerk", "salesAdmin"], "POST /orders/:id/submit": ["clerk"], "POST /orders/:id/approve": ["salesAdmin"] };

// A fake application behind fetch. `mode`: "correct" enforces the grants; "open" lets everyone in;
// "no-map" has no operations map. Errors use one body, { error: { category, message } }.
function fakeApp({ mode = "correct", root = "http://localhost:4100/shop/api" } = {}) {
  const calls = [];
  const reply = (status, json, cookies = []) => ({ status, text: async () => (json === undefined ? "" : JSON.stringify(json)), headers: { get: (h) => (h.toLowerCase() === "set-cookie" && cookies.length ? cookies.join(", ") : null), getSetCookie: () => cookies } });
  const err = (status, category) => reply(status, { error: { category, message: category } });
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method });
    const p = url.slice(root.length);
    if (p === "/__mde/operations") return mode === "no-map" ? err(404, "not-found") : reply(200, ROUTES);
    if (p === "/__mde/session") return reply(200, { token: `tok-${JSON.parse(init.body).role}` });
    const key = `${init.method} ${p.replace(/\/0{8}-0{4}-0{4}-0{4}-0{12}/, "/:id")}`;
    if (!GRANTS[key]) return err(404, "not-found");
    const auth = init.headers?.Authorization || "";
    if (mode === "open") return err(422, "invalid-input");
    if (!auth) return err(401, "not-signed-in");
    const role = auth.replace("Bearer tok-", "");
    if (!GRANTS[key].includes(role)) return err(403, "not-permitted");
    return key.includes(":id") ? err(404, "not-found") : err(422, "invalid-input");
  };
  return { fetchImpl, calls };
}

test("probe: what it expects comes from the requirements alone", () => {
  const { dir } = project();
  const exp = probeExpectations(path.join(dir, "specs"));
  assert.deepEqual(exp.roles, ["clerk", "salesAdmin"]);
  const byOp = Object.fromEntries(exp.rows.map((r) => [`${r.entity}.${r.operation}`, r.allowed]));
  assert.deepEqual(byOp, { "Order.approve": ["salesAdmin"], "Order.create": ["clerk"], "Order.read": ["clerk", "salesAdmin"], "Order.submit": ["clerk"] });
  assert.equal(apiRoot(dir), "http://localhost:4100/shop/api", "from the project's .env: API_PORT, BASE_PATH, API_BASE");
});

test("probe: an application that enforces the grants passes, and the report shows the matrix", async () => {
  const { dir } = project();
  const result = await runProbe({ project: dir, fetchImpl: fakeApp().fetchImpl });
  assert.equal(result.status, "passed", result.detail);
  assert.equal(result.counts.exposed, 4);
  assert.equal(result.counts.pairsOk, 8);
  assert.equal(result.counts.anonymousOk, 4);
  const file = writeProbeReport(result, path.join(dir, "evidence", "probe", "authorization.md"));
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /\*\*Passed:\*\*/);
  assert.match(text, /`Order\.approve` \| `POST \/orders\/\{id\}\/approve`/);
});

test("probe: an application with no authorization fails, naming what was let through", async () => {
  const { dir } = project();
  const result = await runProbe({ project: dir, fetchImpl: fakeApp({ mode: "open" }).fetchImpl });
  assert.equal(result.status, "failed");
  assert.equal(result.counts.allowedWrongly, 3, "each role let into the operations it is not granted: create and submit for the sales admin, approve for the clerk");
  assert.equal(result.counts.anonymousOk, 0, "anonymous callers let through everywhere");
  assert.match(result.detail, /3 let through that should be refused/);
  const approve = result.rows.find((r) => r.operation === "approve");
  assert.deepEqual({ ok: approve.results.clerk.ok, status: approve.results.clerk.status, allowed: approve.results.clerk.allowed }, { ok: false, status: 422, allowed: false });
});

test("probe: a missing operation fails; no operations map makes it unavailable, not passed", async () => {
  const { dir } = project();
  const partial = fakeApp();
  const withoutApprove = async (url, init) => (url.endsWith("/__mde/operations")
    ? { status: 200, text: async () => JSON.stringify(ROUTES.filter((r) => r.operation !== "approve")), headers: { get: () => null, getSetCookie: () => [] } }
    : partial.fetchImpl(url, init));
  const missing = await runProbe({ project: dir, fetchImpl: withoutApprove });
  assert.equal(missing.status, "failed");
  assert.match(missing.detail, /3 of 4 operations exposed/);
  const none = await runProbe({ project: dir, fetchImpl: fakeApp({ mode: "no-map" }).fetchImpl });
  assert.equal(none.status, "unavailable");
  assert.match(none.detail, /__mde\/operations answered 404, and there is no mde-probe\.json/);
});

test("probe: mde-probe.json supplies the routes and a login recipe for an application without the __mde endpoints", async () => {
  const { dir, write } = project();
  write("mde-probe.json", JSON.stringify({ operations: ROUTES, session: { method: "POST", path: "/auth/login", body: { email: "{user}", password: "demo" }, users: { clerk: "clerk@x", salesAdmin: "admin@x" }, token: "data.token" } }));
  const app = fakeApp({ mode: "no-map" });
  const users = { "clerk@x": "clerk", "admin@x": "salesAdmin" };
  const fetchImpl = async (url, init) => (url.endsWith("/auth/login")
    ? { status: 200, text: async () => JSON.stringify({ data: { token: `tok-${users[JSON.parse(init.body).email]}` } }), headers: { get: () => null, getSetCookie: () => [] } }
    : app.fetchImpl(url, init));
  const result = await runProbe({ project: dir, fetchImpl });
  assert.equal(result.status, "passed", result.detail);
  assert.equal(result.from, "mde-probe.json");
});

test("native results: TRX, Cobertura and LCOV are read from the runners' own output", () => {
  const trx = parseTrx(`<?xml version="1.0"?><TestRun><Results>
    <UnitTestResult testName="Order is refused when empty" outcome="Passed" />
    <UnitTestResult testName="Order &amp; approval" outcome="Failed" />
    <UnitTestResult testName="Later" outcome="NotExecuted" />
  </Results><ResultSummary outcome="Failed"><Counters total="3" executed="2" passed="1" failed="1" error="0" /></ResultSummary></TestRun>`);
  assert.deepEqual({ passed: trx.passed, failed: trx.failed, skipped: trx.skipped }, { passed: 1, failed: 1, skipped: 1 });
  assert.equal(trx.tests[1].name, "Order & approval");

  const cob = parseCobertura(`<coverage line-rate="0.5"><sources><source>/src</source></sources><packages><package><classes>
    <class name="Order" filename="Order.cs"><lines><line number="1" hits="1"/><line number="2" hits="0"/><line number="3" hits="2" branch="true" condition-coverage="50% (1/2)"/></lines></class>
    <class name="Order+Inner" filename="Order.cs"><lines><line number="2" hits="1"/></lines></class>
  </classes></package></packages></coverage>`);
  assert.deepEqual(cob.total.lines, { covered: 3, total: 3, pct: 100 }, "a line hit in any class counts once");
  assert.deepEqual(cob.total.branches, { covered: 1, total: 2, pct: 50 });

  const lcov = parseLcov("SF:src/a.ts\nLF:10\nLH:7\nBRF:4\nBRH:2\nend_of_record\nSF:src/b.ts\nLF:10\nLH:3\nend_of_record\n");
  assert.deepEqual(lcov.total.lines, { covered: 10, total: 20, pct: 50 });
  assert.equal(lcov["src/a.ts"].lines.pct, 70);
});

test("native results: this run's folder is counted, and marked as the runners' own", () => {
  const { dir, write } = project();
  write("evidence/tests/runs/latest/dotnet/unit.trx", `<TestRun><Results><UnitTestResult testName="a" outcome="Passed"/></Results><ResultSummary><Counters total="1" passed="1" failed="0"/></ResultSummary></TestRun>`);
  write("evidence/tests/runs/latest/dotnet/coverage.cobertura.xml", `<coverage><classes><class filename="A.cs"><lines><line number="1" hits="1"/><line number="2" hits="0"/></lines></class></classes></coverage>`);
  write("evidence/tests/raw/api.json", JSON.stringify({ passed: 5, failed: 0 }));
  assert.equal(trxSuites(path.join(dir, "evidence/tests/runs/latest")).length, 1);
  assert.equal(rawCoverage(path.join(dir, "evidence/tests/runs/latest")).length, 1);
  const counts = testCounts(dir, {});
  assert.deepEqual(counts.map((c) => [c.suite, Boolean(c.fresh)]), [["unit", true], ["api", false]], "the runner's TRX first, fresh; the application's own report after, not fresh");
  const code = analyzeCodeCoverage({ project: dir, manifest: {} });
  assert.equal(code.overall.lines, 50, "computed from the raw Cobertura, not a summary");
  assert.equal(code.runs[0].fresh, true);
});
