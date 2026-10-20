// Boots the REAL Workbench HTTP server (buildContext + createDesignRoutes + runtime's own
// createRoutes) against a throwaway, on-disk app fixture, listening on an OS-assigned free port
// — used by the e2e tests to exercise actual routes over real HTTP instead of calling service
// classes directly. This is deliberately the same composition main.ts uses, not a stand-in.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { execFileSync } from "node:child_process";
import { getOrBuildBundle, reloadBundle } from "../../src/server/project-bundle.ts";
import { repositoryRoot } from "../../../paths.mjs";

// The REAL repositoryRoot paths.mjs computes for production (main.ts), not a second, independent
// hand-rolled relative traversal — using this file's own separately-computed constant here would
// have made EVERY e2e test in this suite blind to a real regression in paths.mjs itself (which is
// exactly what happened: repositoryRoot was silently narrowed to packageRoot by a sentinel-file
// check that could never pass, and no test caught it, because every one of them supplied its own
// independently-correct root instead of exercising the actual broken value). Importing it directly
// here means any future regression in paths.mjs's repositoryRoot breaks this whole suite
// immediately, not silently.
const REPO_ROOT = repositoryRoot;
// Every file-serving route (safe-path.ts's resolveWithin/isWithin) requires a request path to
// resolve inside the repo root or the app's own folder, so an app may live anywhere (see
// external-and-blank-app.test.js, which uses the OS temp directory). These fixtures live under
// a gitignored scratch folder inside this repo (see .gitignore), each with its OWN git repo
// init'd inside it (a nested .git) for the git-backed routes (Reviews/Vcs), which run git from
// the app's folder — real, but isolated from this repo's actual history: no test here ever
// runs `git` with this repo as the target, only against the fixture's own nested repo.
const SCRATCH_ROOT = path.join(REPO_ROOT, "mde", "tools", "src", "workbench", "test", ".tmp");

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

// A minimal but real application fixture: one entity, a seed file, a notes file — everything
// buildContext() requires to exist on disk before it'll start. Also a real, ISOLATED git repo
// (init'd inside the fixture itself, not touching this repo's real history), since
/** A port free on this machine now (asked of a child process, so it can be had synchronously). */
export function freePort() {
  return Number(execFileSync(process.execPath, ["-e", "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close()})"], { encoding: "utf8" }));
}

export function writeManifest(appDir) {
  fs.writeFileSync(path.join(appDir, "mde.json"), JSON.stringify({type:"mde", specs:"specs", app:".", work:"work", method:path.join(REPO_ROOT,"mde/method")}));
}

// ReviewsService/VcsService routes shell out to git and need a real working tree.
export function makeTestApp({ withGit = true } = {}) {
  fs.mkdirSync(SCRATCH_ROOT, { recursive: true });
  const appDir = fs.mkdtempSync(path.join(SCRATCH_ROOT, "app-"));
  writeManifest(appDir);
  // The runtime is where the project's .env says (else 3092, the runtime's default): a fixture has
  // a port of its own there, as a real project has, so fixtures never meet on one runtime.
  fs.writeFileSync(path.join(appDir, ".env"), `MDE_RUNTIME_PORT=${freePort()}\n`);
  fs.mkdirSync(path.join(appDir, "specs", "requirements", "entities"), { recursive: true });
  fs.writeFileSync(path.join(appDir, "specs", "requirements", "entities", "widget.json"), JSON.stringify({
    type: "entity", name: "Widget", key: "id",
    attributes: { id: { type: "uuid", generated: true }, name: { type: "string", required: true } },
    // The runtime does not synthesize implicit CRUD operations — each one must be declared
    // explicitly (see app/specs/entities/*.json for the real shape this fixture mirrors), or
    // even a plain POST/GET against /data/Widget 400s with "Unknown operation".
    operations: { create: { action: "create" }, get: { action: "get" }, list: { action: "list" }, update: { action: "update" }, delete: { action: "delete" } },
  }, null, 2));
  fs.writeFileSync(path.join(appDir, "data.json"), JSON.stringify({ type: "data", records: {} }, null, 2));
  fs.writeFileSync(path.join(appDir, "seed.json"), JSON.stringify({ type: "seed", records: {} }, null, 2));
  fs.writeFileSync(path.join(appDir, "notes.jsonl"), "");
  fs.writeFileSync(path.join(appDir, "workbench.json"), JSON.stringify({
    type: "app-config",
    Application: {
      name: "E2E Test App",
      specs: {
        entities: "specs/requirements/entities",
        data: "data.json",
        seed: "seed.json",
        notes: "notes.jsonl",
      },
    },
  }, null, 2));
  if (withGit) {
    git(appDir, ["init", "-q"]);
    git(appDir, ["config", "user.email", "test@example.com"]);
    git(appDir, ["config", "user.name", "Test"]);
    git(appDir, ["config", "commit.gpgsign", "false"]);
    git(appDir, ["add", "-A"]);
    git(appDir, ["commit", "-q", "-m", "initial fixture"]);
  }
  return {
    appDir,
    write(relPath, content) {
      const full = path.join(appDir, relPath);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content);
      return full;
    },
    commitAll(message) {
      git(appDir, ["add", "-A"]);
      git(appDir, ["commit", "-q", "-m", message]);
      return git(appDir, ["rev-parse", "HEAD"]).trim();
    },
    cleanup() { fs.rmSync(appDir, { recursive: true, force: true }); },
  };
}

// Starts a real server for the given app fixture on an OS-assigned port. Returns {baseUrl,
// close()}. MDE_STARTUP_COUNTER_FILE is redirected into the fixture's own directory so parallel
// test runs never contend over the repo's real .server-version file.
export async function startTestServer(appDir, envOverrides = {}) {
  const previousCounterFile = process.env.MDE_STARTUP_COUNTER_FILE;
  process.env.MDE_STARTUP_COUNTER_FILE = path.join(appDir, ".server-version");
  // Forced to "json" unless a test explicitly overrides it — these tests must be self-contained
  // regardless of ambient environment (e.g. an --env-file-if-exists=app/specs/.env flag the test
  // runner happens to be invoked with, which sets MDE_PERSISTENCE=postgres for the real sample
  // app and would otherwise make every e2e test here silently try to hit a real database).
  const overrides = { MDE_PERSISTENCE: "json", ...envOverrides };
  const previousOverrides = {};
  for (const [k, v] of Object.entries(overrides)) { previousOverrides[k] = process.env[k]; process.env[k] = v; }
  try {
    const manifest = path.join(appDir, "mde.json");
    const bundle = await getOrBuildBundle(manifest, {}, REPO_ROOT);
    const ctx = bundle.ctx;
    const server = http.createServer(bundle.handleRequest);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    return {
      baseUrl: `http://127.0.0.1:${port}`,
      ctx, bundle,
      // Closes both the HTTP server AND the LiveReloadService's fs.watch handle — without the
      // latter, each server started in this process leaks one permanent recursive filesystem
      // watcher that keeps the process's event loop alive forever, which is what turned a normal
      // few-second e2e run into a multi-hour hang the one time all 6 servers piled up in one run.
      // closeAllConnections(): server.close() alone waits for every open connection to end, and a
      // browser page's long-lived /api/events (live reload) stream can linger past page.close(),
      // which made teardown intermittently hang until the 30s test timeout.
      close: async () => { await reloadBundle(manifest); await new Promise(resolve => { server.close(resolve); server.closeAllConnections?.(); }); },
    };
  } finally {
    process.env.MDE_STARTUP_COUNTER_FILE = previousCounterFile;
    for (const [k, v] of Object.entries(previousOverrides)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}
