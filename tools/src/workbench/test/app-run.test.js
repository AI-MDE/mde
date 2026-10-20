import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AppRunService } from "../src/services/AppRunService.ts";

// A scratch project whose mde: scripts are tiny node one-liners.
function project(scripts, evidence) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-app-run-"));
  fs.writeFileSync(path.join(dir, "mde.json"), JSON.stringify({ type: "mde", specs: "./specs", app: "./app", work: "./work", method: "./method", evidence: "./evidence" }));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "scratch", private: true, scripts }));
  if (evidence) { fs.mkdirSync(path.join(dir, "evidence")); fs.writeFileSync(path.join(dir, "evidence", "README.md"), evidence); }
  return dir;
}

async function until(predicate, timeoutMs = 20_000) {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 50));
  }
}

const runOf = (service, action) => service.status().actions.find((a) => a.action === action).run;

test("status lists the actions, which scripts exist, and the last Evidence Package", () => {
  const dir = project({ "mde:build": "node -e \"\"" }, "---\ntype: evidence-package\ncommit: abc1234\nproduced-at: 2026-10-02T17:43:02.748Z\n---\n\n# Evidence\n\n**Passed.** All checks pass.\n\n| Check | Status | Result | Details |\n|---|---|---|---|\n| Build | ✅ Passed | exit 0, 3.0s | [log](tests/logs/build.log) |\n| Tests | ❌ Failed | exit 1, 2.0s | [log](tests/logs/test.log) |\n");
  const status = new AppRunService({ appConfigDir: dir }).status();
  assert.equal(status.scriptsDir, ".");
  assert.deepEqual(status.actions.map((a) => [a.action, a.script, a.available, a.run]), [
    ["build", "mde:build", true, null], ["test", "mde:test", false, null], ["start", "mde:start", false, null],
  ]);
  assert.deepEqual(status.evidence, {
    path: "evidence/README.md", verdict: "Passed.", commit: "abc1234", producedAt: "2026-10-02T17:43:02.748Z",
    build: { status: "✅ Passed", result: "exit 0, 3.0s" }, tests: { status: "❌ Failed", result: "exit 1, 2.0s" },
  });
});

test("a run keeps its output and result; a failing script is failed", async () => {
  const dir = project({ "mde:build": "node -e \"console.log('\\x1b[32mbuilt ok\\x1b[39m')\"", "mde:test": "node -e \"console.error('boom');process.exit(3)\"" });
  const service = new AppRunService({ appConfigDir: dir });
  service.run("build");
  assert.throws(() => service.run("test"), /mde:build is running/, "build and test never run together");
  await until(() => runOf(service, "build").status !== "running");
  assert.equal(runOf(service, "build").status, "passed");
  assert.match(service.output("build").output, /built ok\n/, "without terminal color codes");
  assert.doesNotMatch(service.output("build").output, /\x1b/);

  service.run("test");
  await until(() => runOf(service, "test").status !== "running");
  assert.equal(runOf(service, "test").status, "failed");
  assert.equal(runOf(service, "test").exitCode, 3);
  assert.match(service.output("test").output, /boom/);
});

test("start runs until stopped; a missing script or unknown action is refused", async () => {
  const dir = project({ "mde:start": "node -e \"console.log('listening');setInterval(()=>{},1000)\"" });
  const service = new AppRunService({ appConfigDir: dir });
  assert.throws(() => service.run("build"), (e) => e.status === 404);
  assert.throws(() => service.run("deploy"), (e) => e.status === 400);

  service.run("start");
  await until(() => /listening/.test(service.output("start").output));
  assert.equal(runOf(service, "start").status, "running");
  assert.throws(() => service.run("start"), (e) => e.status === 409);
  service.stop("start");
  await until(() => runOf(service, "start").status !== "running");
  assert.equal(runOf(service, "start").status, "stopped");
});

test("without mde: scripts there is nothing to run", () => {
  const dir = project({ build: "node -e \"\"" });
  const status = new AppRunService({ appConfigDir: dir }).status();
  assert.equal(status.scriptsDir, null);
  assert.ok(status.actions.every((a) => !a.available));
  assert.equal(status.evidence, null);
});

test("Launch opens the address the running start printed (a dev server's Local: line first), or the declared one", async () => {
  const dir = project({ "mde:start": "node -e \"console.log('API on http://localhost:3000');console.log('  ➜  Local:   http://localhost:5173/');setInterval(()=>{},1000)\"" });
  const service = new AppRunService({ appConfigDir: dir });
  assert.equal(service.status().launchUrl, null, "nothing to open before it starts");
  service.run("start");
  try {
    await until(() => /5173/.test(service.output("start").output));
    assert.equal(service.status().launchUrl, "http://localhost:5173/");
  } finally {
    service.stop("start");
    await until(() => runOf(service, "start").status !== "running");
  }
  assert.equal(service.status().launchUrl, null, "nothing to open once stopped");

  const declared = project({ "mde:start": "node -e \"\"" });
  const pkg = JSON.parse(fs.readFileSync(path.join(declared, "package.json"), "utf8"));
  fs.writeFileSync(path.join(declared, "package.json"), JSON.stringify({ ...pkg, mde: { url: "http://localhost:8080/app" } }));
  assert.equal(new AppRunService({ appConfigDir: declared }).status().launchUrl, "http://localhost:8080/app");
});

test("status shows the development sign-in accounts from the App area's data/accounts.md", () => {
  const dir = project({ "mde:start": "node -e \"\"" });
  assert.equal(new AppRunService({ appConfigDir: dir }).status().accounts, null, "none without the file");
  fs.mkdirSync(path.join(dir, "app", "data"), { recursive: true });
  fs.writeFileSync(path.join(dir, "app", "data", "accounts.md"), "# Accounts\r\n\r\n| Email | Password | Role |\r\n|---|---|---|\r\n| `a@x.example` | `Demo1234!` | HR Manager |\r\n");
  assert.deepEqual(new AppRunService({ appConfigDir: dir }).status().accounts, {
    path: "app/data/accounts.md", columns: ["Email", "Password", "Role"], rows: [["a@x.example", "Demo1234!", "HR Manager"]],
  });
});

// The Workbench serves several projects, so a prototype frontend started from the App view names
// its project on each call; where the runtime is, is the project's .env, never the Workbench's
// address (an mde:start that started a runtime there would take the Workbench's port).
test("the scripts are told their project, and the runtime's address only as the project's .env gives it (with VITE_ copies)", async () => {
  const script = { "mde:build": "node -e \"console.log('url=' + process.env.MDE_RUNTIME_URL + ' vite=' + process.env.VITE_MDE_RUNTIME_URL + ' port=' + process.env.MDE_RUNTIME_PORT + ' project=' + process.env.MDE_PROJECT + ' vproject=' + process.env.VITE_MDE_PROJECT)\"" };
  const saved = process.env.MDE_RUNTIME_URL;
  delete process.env.MDE_RUNTIME_URL;
  try {
    const dir = project(script);
    fs.writeFileSync(path.join(dir, ".env"), "MDE_RUNTIME_PORT=3093\n");
    const service = new AppRunService({ appConfigDir: dir });
    service.run("build");
    await until(() => runOf(service, "build").status !== "running");
    const out = service.output("build").output;
    assert.match(out, /url=undefined vite=undefined port=3093 /, "the Workbench gives no address of its own");
    assert.ok(out.includes(`project=${dir} vproject=${dir}`), out);
    const given = project(script);
    fs.writeFileSync(path.join(given, ".env"), "MDE_RUNTIME_URL=http://127.0.0.1:3093\n");
    const other = new AppRunService({ appConfigDir: given });
    other.run("build");
    await until(() => runOf(other, "build").status !== "running");
    assert.match(other.output("build").output, /url=http:\/\/127\.0\.0\.1:3093 vite=http:\/\/127\.0\.0\.1:3093 /);
  } finally { if (saved !== undefined) process.env.MDE_RUNTIME_URL = saved; }
});

// Ports are set once, in the project's .env: the scripts see it, and Launch's declared address
// may name its port from it (or the .env's WEB_PORT alone gives the address).
test("the project's .env reaches the scripts and sets the Launch address's port", async () => {
  const dir = project({ "mde:build": "node -e \"console.log('web=' + process.env.WEB_PORT)\"" });
  fs.writeFileSync(path.join(dir, ".env"), "WEB_PORT=4123\nAPI_PORT=4124\n");
  const service = new AppRunService({ appConfigDir: dir });
  assert.equal(service.status().launchUrl, "http://localhost:4123", "WEB_PORT alone gives the address");
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ ...pkg, mde: { url: "http://localhost:${WEB_PORT}/app" } }));
  assert.equal(service.status().launchUrl, "http://localhost:4123/app", "the declared address's ${WEB_PORT} comes from .env");
  service.run("build");
  await until(() => runOf(service, "build").status !== "running");
  assert.match(service.output("build").output, /web=4123/);
});
