// Shared setup for Playwright specs: boots a real Workbench server (the same composition
// test/support/test-server.js's Node-test-runner consumers use) and returns its baseUrl alongside
// the underlying makeTestApp() fixture, so a spec can write files into the app before/while
// driving the page against it.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { makeTestApp, startTestServer } from "../support/test-server.js";
import { createWizardRoutes } from "../../src/routes/wizard.ts";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..", "..");

// makeTestApp()'s own workbench.json has no "navigation" key at all, so NavigationService.tree()
// (which builds the sidebar tree purely from that config, not from what files happen to exist on
// disk) always returns an empty tree for it — fine for the server-only tests in test/*.test.js,
// which drive specific routes directly, but useless for a browser test that needs a real,
// clickable tree with roles/notes/Types-Tags-Graph content. `navigation` here adds a fuller one:
// "Specs" (walks the fixture's specs/ folder, where its widget.json — and, per test, a
// screenshot.png — already live), plus the dynamic "roles"/"notes" source nodes
// (NavigationService.dynamicSourceNode) that loadRolesView()/loadNotesView() need a real tree
// entry for. A second entity (Order) is added so Types/Tags/Graph have more than one node to
// show — matching external-and-blank-app.test.js's own appConfig() shape for the same reasons.
export async function bootWorkbench(opts) {
  const app = makeTestApp(opts);
  app.write("specs/requirements/entities/order.json", JSON.stringify({
    type: "entity", name: "Order", key: "id", tags: ["commerce"],
    attributes: { id: { type: "uuid", generated: true }, total: { type: "number" } },
    operations: { create: { action: "create" }, get: { action: "get" }, list: { action: "list" } },
  }, null, 2));
  app.write("workbench.json", JSON.stringify({
    type: "app-config",
    Application: {
      name: "Browser Test App",
      specs: { entities: "specs/requirements/entities", data: "data.json", seed: "seed.json", notes: "notes.jsonl" },
    },
    navigation: {
      Specs: "specs",
      Roles: { source: "roles" },
      Notes: { source: "notes" },
    },
  }, null, 2));
  const server = await startTestServer(app.appDir);
  return {
    app,
    server,
    async close() {
      await server.close();
      app.cleanup();
    },
  };
}

// Deep-links straight to a file via "?path=" (app.js's own currentUrlViewPath()/urlForViewPath()
// contract) instead of navigating to "/" and then clicking through the tree. Landing on "/" makes
// app.js auto-select SOME file (whichever loadHome()'s own default-file logic picks) and
// auto-expand its ancestor folders (revealSelectedTreePath()) — which file that is, and therefore
// which folders start expanded/collapsed, isn't something a test should have to predict just to
// reach a KNOWN, different file. Deep-linking sidesteps all of that: the requested file is what
// loads, full stop, regardless of tree/collapse state.
export function fileUrl(baseUrl, path) {
  return `${baseUrl}/?path=${encodeURIComponent(path)}`;
}

// Boots a real setup-wizard HTTP server (routes/wizard.ts's createWizardRoutes — the same
// composition main.ts uses for a folder with no workbench.json yet) against an EMPTY scratch folder, on
// an OS-assigned port. `onCreated` (called once /wizard/create actually writes workbench.json — see
// wizard.ts's own contract) is exposed to the caller so a test can await the handoff instead of
// guessing at timing, the same thing the real wizard client's own waitForHandoff() polls for.
export async function bootWizard() {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-wizard-test-"));
  let resolveCreated;
  const created = new Promise((resolve) => { resolveCreated = resolve; });
  const wizardRoutes = createWizardRoutes({
    root: REPO_ROOT,
    frameworkDir: path.join(REPO_ROOT, "mde", "tools"),
    project: projectDir,
    onCreated: () => resolveCreated(),
  });
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);
    wizardRoutes(req, res, url).then((handled) => {
      if (!handled) { res.statusCode = 404; res.end("Not found"); }
    }).catch((err) => {
      res.statusCode = err?.status || 500;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: err?.message || "Internal error" }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    projectDir,
    created,
    async close() {
      const closed = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      await closed;
      fs.rmSync(projectDir, { recursive: true, force: true });
    },
  };
}

// Collects every console message and page error a Playwright `page` emits from the moment this
// is called — attach right after `page` is created, before navigating, so nothing from the
// initial load is missed. A spec asserts on the returned array's contents (or just its length)
// rather than repeating this wiring itself.
export function collectPageErrors(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  // A request the browser itself abandons (a reload or a navigation cancelling one still in
  // flight, net::ERR_ABORTED) is not a failure of the Workbench.
  page.on("requestfailed", (req) => {
    const reason = req.failure()?.errorText || "";
    if (!/ERR_ABORTED/.test(reason)) errors.push(`requestfailed: ${req.method()} ${req.url()} (${reason})`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) errors.push(`http ${res.status()}: ${res.request().method()} ${res.url()}`);
  });
  return errors;
}
