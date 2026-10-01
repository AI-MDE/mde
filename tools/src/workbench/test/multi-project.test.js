// Multi-project serving: one HTTP server (the same composition main.ts uses — registry.ts +
// project-bundle.ts + request-project.ts) concurrently serving two DIFFERENT app fixtures on one
// port, resolved per-request via "?folder=" / the project cookie. This is the actual regression
// target for Plan A: a bug here would mean two projects' data, logs, or routes bleeding into each
// other under one process, which the single-project e2e tests (test-server.js) can't catch since
// they only ever build one ctx per server.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { makeTestApp } from "./support/test-server.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");

// Fresh module state per test: registry.ts's registry root comes from MDEX_REGISTRY_DIR (read
// fresh on every call, no caching), and project-bundle.ts's `bundles` cache is module-level and
// NOT reset between tests — so each test needs its own dynamic import of main's building blocks
// to get an isolated bundle cache too, the same isolation trick registry.test.js already uses.
async function freshServer() {
  const registryDir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-registry-test-"));
  process.env.MDEX_REGISTRY_DIR = registryDir;
  const suffix = `?t=${Date.now()}-${Math.random()}`;
  const projectBundleModule = await import(`../src/server/project-bundle.ts${suffix}`);
  const { getOrBuildBundle, closeAllBundles } = projectBundleModule;
  const { registerProject } = await import(`../src/server/registry.ts${suffix}`);
  const { resolveProjectForRequest } = await import(`../src/server/request-project.ts${suffix}`);

  const server = http.createServer((req, res) => {
    (async () => {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const project = resolveProjectForRequest(req, res, url);
      if (!project) { res.statusCode = 404; res.end("no project resolved"); return; }
      const bundle = await getOrBuildBundle(project.path, {}, REPO_ROOT);
      await bundle.handleRequest(req, res);
    })().catch((err) => { res.statusCode = 500; res.end(String(err)); });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    registerProject,
    // Closes every bundle's live-reload fs.watch handle (see project-bundle.ts's own comment on
    // closeAllBundles) as well as the HTTP server — without this, each test leaks a permanent
    // recursive filesystem watcher per project it built, keeping the event loop alive forever
    // (the same failure mode test-server.js's own close() was written to avoid).
    close: async () => { await closeAllBundles(); await new Promise(resolve => server.close(resolve)); },
  };
}

// A cookie jar of exactly one cookie, mimicking a single browser tab: capture Set-Cookie from
// each response and resend it on the next request, the way request-project.ts's cookie fallback
// is meant to be exercised (as opposed to always passing "?folder=" explicitly).
function jar() {
  let cookie = null;
  return {
    async fetch(url, opts = {}) {
      const headers = { ...(opts.headers || {}) };
      if (cookie) headers.cookie = cookie;
      const res = await fetch(url, { ...opts, headers });
      const setCookie = res.headers.get("set-cookie");
      if (setCookie) cookie = setCookie.split(";")[0];
      return res;
    },
  };
}

test("two different projects served by the same process/port stay fully isolated", async () => {
  const server = await freshServer();
  const appA = makeTestApp({ withGit: false });
  const appB = makeTestApp({ withGit: false });
  try {
    const projectA = server.registerProject(path.join(appA.appDir, "mde.json"));
    const projectB = server.registerProject(path.join(appB.appDir, "mde.json"));
    assert.notEqual(projectA.id, projectB.id);

    // Create a Widget in A only, via "?folder=" — no cookie involved yet.
    const createRes = await fetch(`${server.baseUrl}/data/Widget?folder=${projectA.id}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "OnlyInA" }),
    });
    assert.equal(createRes.status, 201);

    const listA = await fetch(`${server.baseUrl}/data/Widget?folder=${projectA.id}`).then((r) => r.json());
    assert.equal(listA.length, 1);
    assert.equal(listA[0].name, "OnlyInA");

    // B's own store must still be empty — a shared/leaking store would show A's record here too.
    const listB = await fetch(`${server.baseUrl}/data/Widget?folder=${projectB.id}`).then((r) => r.json());
    assert.equal(listB.length, 0);

    // /api/version reports each project's OWN appConfigPath, not whichever loaded first/last.
    const versionA = await fetch(`${server.baseUrl}/api/version?folder=${projectA.id}`).then((r) => r.json());
    const versionB = await fetch(`${server.baseUrl}/api/version?folder=${projectB.id}`).then((r) => r.json());
    assert.ok(versionA.appConfigPath.includes(path.basename(appA.appDir)));
    assert.ok(versionB.appConfigPath.includes(path.basename(appB.appDir)));
    assert.notEqual(versionA.appConfigPath, versionB.appConfigPath);
  } finally {
    await server.close();
    appA.cleanup();
    appB.cleanup();
  }
});

test("the project cookie set by an explicit '?folder=' is honored on a later request with no query param", async () => {
  const server = await freshServer();
  const app = makeTestApp({ withGit: false });
  try {
    const project = server.registerProject(path.join(app.appDir, "mde.json"));
    const client = jar();
    // First request: explicit folder param, which also sets the cookie (request-project.ts).
    const first = await client.fetch(`${server.baseUrl}/api/version?folder=${project.id}`);
    assert.equal(first.status, 200);
    // Second request: no "?folder=" at all — must still resolve via the cookie the first request set.
    const second = await client.fetch(`${server.baseUrl}/api/version`);
    assert.equal(second.status, 200);
    const body = await second.json();
    assert.ok(body.appConfigPath.includes(path.basename(app.appDir)));
  } finally {
    await server.close();
    app.cleanup();
  }
});

test("the served shell stamps data-project-root with THIS project's own path, so the client's projectApiUrl()/SSE plumbing (api-client.js) has a real value to append as '?folder='", async () => {
  const server = await freshServer();
  const appA = makeTestApp({ withGit: false });
  const appB = makeTestApp({ withGit: false });
  try {
    const projectA = server.registerProject(path.join(appA.appDir, "mde.json"));
    const projectB = server.registerProject(path.join(appB.appDir, "mde.json"));

    const pageA = await fetch(`${server.baseUrl}/?folder=${projectA.id}`).then((r) => r.text());
    const pageB = await fetch(`${server.baseUrl}/?folder=${projectB.id}`).then((r) => r.text());

    const rootA = /data-project-root="([^"]*)"/.exec(pageA)?.[1];
    const rootB = /data-project-root="([^"]*)"/.exec(pageB)?.[1];
    assert.ok(rootA, "project A's shell has a non-empty data-project-root");
    assert.ok(rootB, "project B's shell has a non-empty data-project-root");
    assert.notEqual(rootA, rootB, "each project's shell carries its OWN root, not a shared/default one");
    // And that stamped value is itself something resolveRegisteredProject can resolve back —
    // it's appConfigDir (a folder), which resolveRegisteredProject accepts alongside mde.json
    // itself and a registry id (see registry.ts).
    assert.ok(path.resolve(rootA).toLowerCase() === path.resolve(path.dirname(projectA.path)).toLowerCase());
  } finally {
    await server.close();
    appA.cleanup();
    appB.cleanup();
  }
});

test("getOrBuildBundle caches per project: a second request for the same project does not rebuild", async () => {
  const suffix = `?t=${Date.now()}-${Math.random()}`;
  process.env.MDEX_REGISTRY_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-registry-test-"));
  const { getOrBuildBundle, cachedBundleCount, closeAllBundles } = await import(`../src/server/project-bundle.ts${suffix}`);
  const app = makeTestApp({ withGit: false });
  try {
    assert.equal(cachedBundleCount(), 0);
    const first = await getOrBuildBundle(path.join(app.appDir, "mde.json"), {}, REPO_ROOT);
    const second = await getOrBuildBundle(path.join(app.appDir, "mde.json"), {}, REPO_ROOT);
    assert.equal(cachedBundleCount(), 1);
    assert.equal(first, second, "same bundle instance, not rebuilt");
  } finally {
    await closeAllBundles();
    app.cleanup();
  }
});
