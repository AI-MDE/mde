// End-to-end tests: boot the REAL Workbench HTTP server (see support/test-server.js) against a
// throwaway app fixture and exercise it over real HTTP, the way a browser actually would —
// distinct from the unit tests in this directory, which call service classes directly. This
// layer exists because several bugs this session (the appConfigDir-vs-root scoping bug in
// Reviews/Vcs, the CLAUDECODE env-inheritance bug) were only ever caught by driving a real
// request through the real composition root, not by unit-testing a service in isolation.
import test from "node:test";
import assert from "node:assert/strict";
import { makeTestApp, startTestServer } from "./support/test-server.js";

async function getJson(baseUrl, path) {
  const res = await fetch(baseUrl + path);
  return { status: res.status, body: await res.json() };
}
async function postJson(baseUrl, path, data) {
  const res = await fetch(baseUrl + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  return { status: res.status, body: await res.json() };
}
async function putJson(baseUrl, path, data) {
  const res = await fetch(baseUrl + path, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  return { status: res.status, body: await res.json() };
}

test("server boots and serves the generic Dynamic API against the fixture's own entity", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    const created = await postJson(server.baseUrl, "/data/Widget", { name: "Sprocket" });
    assert.equal(created.status, 201);
    assert.equal(created.body.name, "Sprocket");
    const listed = await getJson(server.baseUrl, "/data/Widget");
    assert.equal(listed.status, 200);
    assert.equal(listed.body.length, 1);
  } finally { await server.close(); app.cleanup(); }
});

test("GET /api/version reports the resolved appConfigPath (real path, not the repo default)", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/version");
    assert.equal(result.status, 200);
    assert.ok(result.body.appConfigPath.includes(app.appDir.split(/[/\\]/).pop()));
  } finally { await server.close(); app.cleanup(); }
});

// Reviews/Vcs are NOT e2e-tested over real HTTP here, deliberately: both services run `git`
// with cwd=ctx.root, and buildContext always sets ctx.root to the real repo root (matching
// production, where every app is a subfolder of ONE real repo, never its own separate repo).
// An e2e fixture that init's its own nested .git inside a scratch folder is invisible to a git
// command run with cwd=the OUTER real repo root — it would silently operate on THIS repo's own
// real git state instead of the fixture's isolated one, which is both wrong (not testing what
// it claims to) and unsafe (reads/could mutate real repo state during a test run). Full
// coverage of both services, including the exact appConfigDir-vs-git-repo-root reprojection
// logic, instead lives in ReviewsService.test.js and VcsService.test.js, which construct a
// real, standalone git repo per test and pass it as BOTH root and appConfigDir (and, for the
// nested-scoping regression test specifically, a real repo with an app subfolder inside it) —
// the same real `git` binary, just without the buildContext/ctx.root production wiring that
// makes an HTTP-level test unsafe to run against this actual repository.

test("a view page's {{list:type}} and {{workstatus:folder}} render correctly when fetched over real HTTP", async () => {
  const app = makeTestApp();
  app.write("work/goal.md", "# Work Package\n\n## Goal\n\nBuild the e2e suite.\n");
  app.write("views/summary.md", "# Summary\n\n{{list:entity}}\n\n{{workstatus:work}}\n");
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/file?path=" + encodeURIComponent("views/summary.md"));
    assert.equal(result.status, 200);
    assert.match(result.body.html, /list-block-count">1</, "the fixture's one entity (Widget) is listed");
    assert.match(result.body.html, /Build the e2e suite\./);
  } finally { await server.close(); app.cleanup(); }
});

test("AI routes are reachable and correctly gated by Application.ai_agent.access over real HTTP", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    // Default config (no ai_agent key) is access:"full" — demo mode isn't set either, so a real
    // question would try to spawn a real CLI; instead verify the ROUTE and gating logic without
    // actually invoking one, by checking the disabled-access path, which is fully deterministic.
    const disabledApp = makeTestApp();
    disabledApp.write("workbench.json", JSON.stringify({
      type: "app-config",
      Application: {
        specs: { entities: "specs/requirements/entities", data: "data.json", seed: "seed.json", notes: "notes.jsonl" },
        ai_agent: { access: "none" },
      },
    }, null, 2));
    const disabledServer = await startTestServer(disabledApp.appDir);
    try {
      const result = await postJson(disabledServer.baseUrl, "/ai/ask", { question: "test?" });
      assert.equal(result.status, 503);
      assert.match(result.body.error, /disabled/i);
    } finally { await disabledServer.close(); disabledApp.cleanup(); }
  } finally { await server.close(); app.cleanup(); }
});

test("AI Assist in demo mode answers over the streaming SSE endpoint without spawning a real CLI", async () => {
  const app = makeTestApp();
  app.write("workbench.json", JSON.stringify({
    type: "app-config",
    Application: {
      specs: { entities: "specs/requirements/entities", data: "data.json", seed: "seed.json", notes: "notes.jsonl" },
      ai_agent: { mode: "demo" },
    },
  }, null, 2));
  const server = await startTestServer(app.appDir);
  try {
    const payload = encodeURIComponent(JSON.stringify({ question: "Hello?", mode: "user", agent: "claude", page: {}, history: [], sessionId: null }));
    const res = await fetch(`${server.baseUrl}/ai/ask-stream?payload=${payload}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "text/event-stream");
    const raw = await res.text();
    assert.match(raw, /event: requestId/);
    assert.match(raw, /event: done/);
    assert.match(raw, /Demo mode/);
  } finally { await server.close(); app.cleanup(); }
});

test("/ai/cancel returns cancelled:false for an unknown requestId over real HTTP", async () => {
  const app = makeTestApp();
  const server = await startTestServer(app.appDir);
  try {
    const result = await postJson(server.baseUrl, "/ai/cancel", { requestId: "not-a-real-request" });
    assert.equal(result.status, 200);
    assert.equal(result.body.cancelled, false);
  } finally { await server.close(); app.cleanup(); }
});

// Regression test for a real reported bug: opening a .png (or any other binary file reachable
// through the tree — NavigationService.walkDirectory lists every file, not just .md/.json) via
// /api/file used to read it as UTF-8 text, HTML-escape the resulting garbage (ballooning a small
// binary file into a much larger string), and send that AND the raw bytes back to the client,
// which then set the whole thing as .innerHTML — slow, and the actual cause of "the Workbench
// hangs for a while" on a .png with no other explanation. See FileService.ts's own
// BINARY_EXTENSIONS comment for the fix.
test("GET /api/file on a .png returns a small image preview instead of decoding it as text", async () => {
  const app = makeTestApp();
  // A real (tiny) PNG — not just an arbitrary byte string — so this test fails honestly if a
  // future change starts sniffing content instead of trusting the extension.
  const pngBytes = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108020000009077053d0000000a49444154789c6360000002000100feff030000000049454e44ae426082", "hex");
  app.write("specs/screenshot.png", pngBytes);
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/file?path=" + encodeURIComponent("specs/screenshot.png"));
    assert.equal(result.status, 200);
    assert.equal(result.body.mode, "image");
    assert.equal(result.body.raw, "");
    assert.match(result.body.html, /<img [^>]*src="\/api\/file-raw\?path=specs%2Fscreenshot\.png/);
    assert.match(result.body.html, new RegExp(String(pngBytes.length)));
    // The whole point, made precise rather than size-relative (the fixture's PNG is tiny, so a
    // ratio-based check would pass by accident): the response's HTML must not contain the PNG's
    // own magic-number byte sequence re-encoded as text/mojibake anywhere — a regression back to
    // reading it as UTF-8 would leak fragments of the decoded (and then HTML-escaped) bytes here.
    assert.ok(!result.body.html.includes("PNG"), "the PNG's own text-visible signature bytes must not appear in the response — mode:binary must mean the file was never decoded as text");
  } finally { await server.close(); app.cleanup(); }
});

test("GET /api/file on a non-image binary file (.pdf) still returns the binary-file notice", async () => {
  const app = makeTestApp();
  app.write("specs/doc.pdf", Buffer.from("255044462d312e340a", "hex"));
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/api/file?path=" + encodeURIComponent("specs/doc.pdf"));
    assert.equal(result.status, 200);
    assert.equal(result.body.mode, "binary");
    assert.match(result.body.html, /binary file/i);
  } finally { await server.close(); app.cleanup(); }
});

test("GET /api/file-raw serves image bytes with the right type, and refuses non-images and escapes", async () => {
  const app = makeTestApp();
  const pngBytes = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108020000009077053d0000000a49444154789c6360000002000100feff030000000049454e44ae426082", "hex");
  app.write("specs/screenshot.png", pngBytes);
  app.write("specs/doc.pdf", Buffer.from("255044462d312e340a", "hex"));
  const server = await startTestServer(app.appDir);
  try {
    const ok = await fetch(server.baseUrl + "/api/file-raw?path=" + encodeURIComponent("specs/screenshot.png"));
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get("content-type"), "image/png");
    assert.deepEqual(Buffer.from(await ok.arrayBuffer()), pngBytes);
    assert.equal((await fetch(server.baseUrl + "/api/file-raw?path=" + encodeURIComponent("specs/doc.pdf"))).status, 404, "non-image files are not served raw");
    assert.equal((await fetch(server.baseUrl + "/api/file-raw?path=" + encodeURIComponent("../../../../Windows/win.ini"))).status, 404, "paths outside the project are refused");
  } finally { await server.close(); app.cleanup(); }
});

test("GET /files/content on a .png is refused (415) instead of decoding it as text", async () => {
  const app = makeTestApp();
  const pngBytes = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108020000009077053d0000000a49444154789c6360000002000100feff030000000049454e44ae426082", "hex");
  app.write("specs/screenshot.png", pngBytes);
  const server = await startTestServer(app.appDir);
  try {
    const result = await getJson(server.baseUrl, "/files/content?path=" + encodeURIComponent("specs/screenshot.png"));
    assert.equal(result.status, 415);
  } finally { await server.close(); app.cleanup(); }
});
