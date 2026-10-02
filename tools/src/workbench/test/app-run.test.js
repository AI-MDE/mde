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
