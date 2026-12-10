// The running application in the Workbench (specs/design/workbench/running-app.md): run by the App Runner when it is
// on the MDE runtime, and read as it describes itself (AppMetaService: GET only, of its own description, never started).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { AppRunService } from "../src/services/AppRunService.ts";
import { AppMetaService } from "../src/services/AppMetaService.ts";

function project(pkg, env = "") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-app-meta-"));
  fs.writeFileSync(path.join(dir, "mde.json"), JSON.stringify({ type: "mde", specs: "./specs", app: "./app" }));
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "scratch", private: true, ...pkg }));
  fs.writeFileSync(path.join(dir, ".env"), env);
  return dir;
}

test("an application whose start is mdex-app start is run by the App Runner: its scripts, and its own state", async () => {
  const dir = project({ scripts: { start: "mdex-app start", stop: "mdex-app stop", restart: "mdex-app restart", build: "mdex-app build", verify: "mdex-app verify" } }, "MDE_RUNTIME_PORT=3999\n");
  const service = new AppRunService({ appConfigDir: dir });
  const status = service.status();
  assert.equal(status.runner, true);
  assert.deepEqual(status.actions.map((a) => `${a.action}=${a.script}`), ["build=build", "test=verify", "start=start", "restart=restart", "stop=stop"]);
  assert.ok(status.actions.every((a) => a.available));
  const withApp = await service.withApp();
  assert.equal(withApp.app.status, "stopped", "nothing recorded, nothing on its port");
  assert.equal(withApp.launchUrl, null);
  assert.throws(() => service.run("deploy"), (e) => e.status === 400);
});

test("an application with mde: scripts is run by them, as before", () => {
  const service = new AppRunService({ appConfigDir: project({ scripts: { "mde:start": "node -e 0" } }) });
  assert.equal(service.status().runner, false);
  assert.deepEqual(service.status().actions.map((a) => a.action), ["build", "test", "start"]);
});

test("the Workbench reads the application's description only, as itself, and never starts it", async () => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push({ url: req.url, bypass: req.headers["x-mde-bypass-authorization"] ?? null, role: req.headers["x-role"] ?? null });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url === "/meta" ? { application: "scratch", superUserRole: "superUser", parts: [] } : { status: "healthy" }));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    const dir = project({});
    const ctx = { appConfigDir: dir, runtimeEnvironment: { MDE_RUNTIME_PORT: String(server.address().port) }, runtimeLogFile: path.join(dir, "app", "logs", "runtime.log") };
    const reader = new AppMetaService(ctx);
    for (const p of ["/health", "/meta", "/meta/ui/catalog", "/meta/data-model/schema", "/model", "/api/Employee"]) assert.ok(AppMetaService.allowed(p), p);
    for (const p of ["/auth/users", "/api/Employee/e1", "/api/__mde/session", "/meta/../auth", "/"]) assert.equal(AppMetaService.allowed(p), false, p);
    await assert.rejects(reader.read("/auth/users"), (e) => e.status === 400);
    assert.equal((await reader.read("/health")).running, true);
    await reader.read("/meta");
    await reader.read("/api/Employee");
    assert.deepEqual(seen.at(-1), { url: "/api/Employee", bypass: null, role: "superUser" }, "no token: as the super-user role /meta names");
    fs.mkdirSync(path.join(dir, "app", "logs"), { recursive: true });
    fs.writeFileSync(path.join(dir, "app", "logs", ".runtime-token"), "tok-123");
    await reader.read("/api/Employee");
    assert.equal(seen.at(-1).bypass, "tok-123", "the runtime's token: as the Workbench");
  } finally { server.close(); }
  const down = new AppMetaService({ appConfigDir: project({}), runtimeEnvironment: { MDE_RUNTIME_PORT: "1" }, runtimeLogFile: path.join(os.tmpdir(), "x", "runtime.log") });
  const answer = await down.read("/health");
  assert.equal(answer.running, false, "nothing answers: not running, and nothing started");
});
