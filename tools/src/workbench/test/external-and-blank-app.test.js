import { writeManifest } from './support/test-server.js';
// Two ways a real app differs from the full sample fixture:
//   - a brand-new app that has only workbench.json (no specs/, data/, work/ folders yet) must start
//     and serve every view without failing, and without writing files it doesn't need;
//   - an app kept OUTSIDE the MDEX repository (its own folder and git repo beside it) must be
//     served — its own files, the shared framework files, and its own git history — while
//     traversal outside both is still refused.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { startTestServer } from "./support/test-server.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "..");
const SCRATCH_ROOT = path.join(REPO_ROOT, "mde", "tools", "src", "workbench", "test", ".tmp");
const git = (cwd, args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

// The same shape a real new app starts with: specs/data/notes/navigation/views all configured,
// none of the folders created yet. frameworkRel points from the app folder to the framework.
function appConfig(frameworkRel) {
  return {
    type: "app-config",
    Application: {
      name: "Blank",
      specs: {
        entities: "specs/requirements/entities",
        useCases: "specs/requirements/use-cases",
        pages: "specs/design/pages",
        roles: "specs/requirements/roles",
        notes: "work/notes/annotations.jsonl",
        architecture: "specs/architecture/overview.md",
        data: "data/data.json",
        seed: "data/seed.json",
      },
    },
    navigation: {
      "Application Specs": { Requirements: "specs/requirements", Design: "specs/design" },
      Work: "work",
      "MDE Framework": { Method: `${frameworkRel}/../mde/method` },
    },
    views: { Requirements: `${frameworkRel}/../mde/tools/src/workbench/views/requirements.md`, Work: `${frameworkRel}/../mde/tools/src/workbench/views/work.md` },
  };
}

function listFiles(dir) {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === ".git") continue; const full = path.join(d, e.name); if (e.isDirectory()) walk(full); else out.push(path.relative(dir, full).split(path.sep).join("/")); } };
  walk(dir);
  return out.sort();
}

test("a new app with only workbench.json starts and serves every view", async (t) => {
  fs.mkdirSync(SCRATCH_ROOT, { recursive: true });
  const appDir = fs.mkdtempSync(path.join(SCRATCH_ROOT, "blank-"));
  const frameworkRel = path.relative(appDir, path.join(REPO_ROOT, "framework")).split(path.sep).join("/");
  writeManifest(appDir);
  fs.writeFileSync(path.join(appDir, "workbench.json"), JSON.stringify(appConfig(frameworkRel), null, 2));
  const server = await startTestServer(appDir);
  t.after(async () => { await server.close(); fs.rmSync(appDir, { recursive: true, force: true }); });
  const get = async (p) => { const r = await fetch(server.baseUrl + p); return { status: r.status, body: await r.json().catch(() => null) }; };

  await t.test("empty model, no failure", async () => {
    assert.deepEqual((await get("/model")).body, {});
    assert.deepEqual((await get("/use-cases")).body, {});
    assert.deepEqual((await get("/notes")).body, []);
    assert.equal((await get("/api/concept-graph")).status, 200);
  });

  await t.test("tree lists configured folders even though they don't exist", async () => {
    const { status, body } = await get("/api/tree");
    assert.equal(status, 200);
    const labels = body.tree.map((n) => n.label || n.name);
    assert.ok(labels.includes("Application Specs") && labels.includes("Work"), labels.join(","));
  });

  await t.test("views render with 'nothing yet' content instead of errors", async () => {
    for (const view of ["requirements", "work"]) {
      const { status, body } = await get(`/api/file?path=${encodeURIComponent(`${frameworkRel}/../mde/tools/src/workbench/views/${view}.md`)}`);
      assert.equal(status, 200, view);
      assert.ok(body.html && body.html.length > 20, view);
    }
  });

  await t.test("annotations and reviews routes answer on an empty app", async () => {
    assert.deepEqual((await get("/api/annotations")).body.annotations, []);
    assert.deepEqual((await get("/api/reviews")).body.reviews, []);
    assert.equal((await get("/api/file?path=specs/requirements/missing.md")).status, 404);
  });

  await t.test("first page annotation creates its folder", async () => {
    const res = await fetch(`${server.baseUrl}/api/annotations`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pagePath: "x.md", target: { selector: "h1" }, note: "first" }) });
    assert.equal(res.status, 201);
    assert.ok(fs.existsSync(path.join(appDir, "work", "notes", "page-annotations.jsonl")));
  });

  await t.test("startup wrote nothing but the access log and the note just saved", () => {
    const written = listFiles(appDir).filter((f) => f !== "mde.json" && f !== "workbench.json" && f !== ".server-version");
    assert.deepEqual(written.filter((f) => !f.startsWith("logs/") && !f.startsWith("work/notes/")), []);
  });
});

test("an app outside the repository is served, with its own git history", async (t) => {
  const appDir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-external-app-"));
  const frameworkRel = path.relative(appDir, path.join(REPO_ROOT, "framework")).split(path.sep).join("/");
  const config = appConfig(frameworkRel);
  fs.mkdirSync(path.join(appDir, "specs", "requirements", "entities"), { recursive: true });
  fs.writeFileSync(path.join(appDir, "specs", "requirements", "domain.md"), "# Domain\n\nOutside app.\n");
  writeManifest(appDir);
  fs.writeFileSync(path.join(appDir, "workbench.json"), JSON.stringify(config, null, 2));
  git(appDir, ["init", "-q", "-b", "outside-main"]);
  git(appDir, ["config", "user.email", "test@example.com"]);
  git(appDir, ["config", "user.name", "Test"]);
  git(appDir, ["config", "commit.gpgsign", "false"]);
  git(appDir, ["add", "-A"]);
  git(appDir, ["commit", "-q", "-m", "outside app initial"]);
  fs.writeFileSync(path.join(appDir, "specs", "requirements", "domain.md"), "# Domain\n\nChanged.\n");

  const server = await startTestServer(appDir);
  t.after(async () => { await server.close(); fs.rmSync(appDir, { recursive: true, force: true }); });
  const get = async (p) => { const r = await fetch(server.baseUrl + p); return { status: r.status, body: await r.json().catch(() => null) }; };

  await t.test("the app's own files are served", async () => {
    const file = await get("/api/file?path=specs/requirements/domain.md");
    assert.equal(file.status, 200, JSON.stringify(file.body));
    assert.match(file.body.html, /Changed/);
  });

  await t.test("shared framework files are still served", async () => {
    const view = await get(`/api/file?path=${encodeURIComponent(`${frameworkRel}/../mde/tools/src/workbench/views/requirements.md`)}`);
    assert.equal(view.status, 200);
  });

  await t.test("traversal outside both the app and the repository is refused", async () => {
    const outside = path.relative(appDir, path.parse(appDir).root).split(path.sep).join("/") + "/Windows/win.ini";
    for (const url of [`/api/file?path=${encodeURIComponent(outside)}`, `/api/file/history?path=${encodeURIComponent(outside)}`]) {
      const res = await get(url);
      assert.equal(res.status, 400, url);
      assert.match(res.body.error, /within the repository or the application folder/);
    }
  });

  await t.test("git features use the app's own repository", async () => {
    const status = await get("/api/vcs/status");
    assert.equal(status.body.available, true);
    assert.equal(status.body.branch, "outside-main");
    assert.ok(status.body.files.some((f) => f.path === "specs/requirements/domain.md"), JSON.stringify(status.body.files));
    const history = await get("/api/file/history?path=specs/requirements/domain.md");
    assert.deepEqual(history.body.commits.map((c) => c.subject), ["outside app initial"]);
    // A file served from MDE's own repository is not the app's: none of MDE's commits show here.
    const framework = await get(`/api/file/history?path=${encodeURIComponent(`${frameworkRel}/../mde/tools/src/workbench/views/requirements.md`)}`);
    assert.deepEqual([framework.body.commits, framework.body.outside], [[], true]);
    const details = await get("/api/file-details?path=specs/requirements/domain.md");
    assert.equal(details.body.status, "uncommitted");
    const commits = await get("/api/reviews/commits");
    assert.ok(commits.body.commits.some((c) => c.label === "outside app initial"));
  });
});


test("mde.json alone resolves custom Specs, App, Work, and Method paths", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-manifest-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const manifest = { type: "mde", specs: "knowledge", app: "implementation", work: "execution", method: path.join(REPO_ROOT, "mde/method") };
  fs.writeFileSync(path.join(dir, "mde.json"), JSON.stringify(manifest));
  const server = await startTestServer(dir);
  t.after(() => server.close());
  assert.equal(server.ctx.dataFile, path.join(dir, "implementation/data/data.json"));
  assert.equal(server.ctx.configuredPath("notes"), path.join(dir, "execution/notes/annotations.jsonl"), "the annotations component's notes file");
  assert.equal(server.ctx.architectureFile, path.join(dir, "knowledge/architecture/overview.md"));
  // The project's areas, then MDE Docs (the Workbench's own documentation, wherever the tools are).
  const { "MDE Docs": docs, ...areas } = server.ctx.navigation;
  assert.deepEqual(areas, { Specs: "knowledge", App: "implementation", Work: "execution", Method: manifest.method });
  assert.ok(docs, "MDE Docs is in the tree");
  assert.equal((await fetch(server.baseUrl + "/")).status, 200);
  assert.ok(!fs.existsSync(path.join(dir, "implementation/workbench.json")));
});

test("a path mde.json leaves out takes its conventional folder", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-manifest-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, "mde.json"), JSON.stringify({ type: "mde", specs: "./specs", app: "./app" }));
  const server = await startTestServer(dir);
  t.after(() => server.close());
  const { "MDE Docs": _docs, ...areas } = server.ctx.navigation;
  assert.deepEqual(areas, { Specs: "./specs", App: "./app", Work: "./work", Method: "./method" });
  assert.equal(server.ctx.configuredPath("notes"), path.join(dir, "work/notes/annotations.jsonl"));
  assert.equal((await fetch(server.baseUrl + "/")).status, 200);
});
