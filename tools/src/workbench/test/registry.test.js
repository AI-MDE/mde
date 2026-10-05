// mde/tools/src/workbench/src/server/registry.ts — the persisted multi-project registry (ported
// from workbench.old's registry.py; see that file's own header for the precedent). Each test
// runs against an isolated MDEX_REGISTRY_DIR so no test ever touches this machine's real
// ~/.mdex/registry/.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function freshRegistryDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-registry-test-"));
  process.env.MDEX_REGISTRY_DIR = dir;
  return dir;
}

// registry.ts reads process.env.MDEX_REGISTRY_DIR fresh on every call (no cached module-level
// path), so a dynamic import per test with a reset env var is enough isolation — no need to
// reset the module registry itself between tests.
async function freshRegistry() {
  freshRegistryDir();
  return import(`../src/server/registry.ts?t=${Date.now()}-${Math.random()}`);
}

function makeFakeApp(dir, name) {
  const projectDir = path.join(dir, name);
  fs.mkdirSync(projectDir, { recursive: true });
  const appJson = path.join(projectDir, "mde.json");
  fs.writeFileSync(appJson, "{}");
  return appJson;
}

test("listRegisteredProjects: empty registry directory (or missing entirely) returns []", async () => {
  const { listRegisteredProjects } = await freshRegistry();
  assert.deepEqual(listRegisteredProjects(), []);
});

test("registerProject: assigns a slug id from the folder name and is listed afterward", async () => {
  const { registerProject, listRegisteredProjects } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  const appJson = makeFakeApp(scratch, "My Cool App");
  const registered = registerProject(appJson);
  assert.equal(registered.id, "my-cool-app");
  assert.equal(registered.name, "My Cool App");
  assert.equal(path.resolve(registered.path), path.resolve(appJson));
  assert.ok(registered.lastSeen);
  const listed = listRegisteredProjects();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].id, "my-cool-app");
});

test("registerProject: re-registering the SAME path refreshes lastSeen without creating a duplicate id", async () => {
  const { registerProject, listRegisteredProjects } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  const appJson = makeFakeApp(scratch, "SameApp");
  const first = registerProject(appJson);
  await new Promise((r) => setTimeout(r, 5));
  const second = registerProject(appJson);
  assert.equal(second.id, first.id);
  assert.notEqual(second.lastSeen, first.lastSeen);
  assert.equal(listRegisteredProjects().length, 1);
});

test("registerProject: two DIFFERENT paths whose folders share a name get disambiguated ids", async () => {
  const { registerProject, listRegisteredProjects } = await freshRegistry();
  const scratchA = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-a-"));
  const scratchB = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-b-"));
  const appA = makeFakeApp(scratchA, "demo");
  const appB = makeFakeApp(scratchB, "demo");
  const regA = registerProject(appA);
  const regB = registerProject(appB);
  assert.notEqual(regA.id, regB.id);
  assert.equal(regA.id, "demo");
  assert.equal(regB.id, "demo-2");
  assert.equal(listRegisteredProjects().length, 2);
});

test("resolveRegisteredProject: resolves by known id", async () => {
  const { registerProject, resolveRegisteredProject } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  const appJson = makeFakeApp(scratch, "ById");
  registerProject(appJson);
  const resolved = resolveRegisteredProject("byid");
  assert.ok(resolved);
  assert.equal(path.resolve(resolved.path), path.resolve(appJson));
});

test("resolveRegisteredProject: an unknown id returns null (does not fall through to path resolution)", async () => {
  const { resolveRegisteredProject } = await freshRegistry();
  assert.equal(resolveRegisteredProject("not-a-real-id-and-not-a-path"), null);
});

test("resolveRegisteredProject: a raw, not-yet-registered mde.json PATH auto-registers and resolves", async () => {
  const { resolveRegisteredProject, listRegisteredProjects } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  const appJson = makeFakeApp(scratch, "AutoReg");
  assert.equal(listRegisteredProjects().length, 0);
  const resolved = resolveRegisteredProject(appJson);
  assert.ok(resolved);
  assert.equal(resolved.id, "autoreg");
  assert.equal(listRegisteredProjects().length, 1);
});

test("resolveRegisteredProject: a raw project FOLDER (not the mde.json file itself) also resolves", async () => {
  const { resolveRegisteredProject } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  const appJson = makeFakeApp(scratch, "FolderToken");
  const projectDir = path.dirname(appJson);
  const resolved = resolveRegisteredProject(projectDir);
  assert.ok(resolved);
  assert.equal(path.resolve(resolved.path), path.resolve(appJson));
});

test("resolveRegisteredProject: a path with no mde.json at all returns null rather than registering a broken entry", async () => {
  const { resolveRegisteredProject, listRegisteredProjects } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-empty-"));
  assert.equal(resolveRegisteredProject(scratch), null);
  assert.equal(listRegisteredProjects().length, 0);
});

test("pruneMissingProjects: drops entries whose mde.json no longer exists on disk, keeps the rest", async () => {
  const { registerProject, pruneMissingProjects, listRegisteredProjects } = await freshRegistry();
  const scratchKeep = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-keep-"));
  const scratchGone = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-gone-"));
  const appKeep = makeFakeApp(scratchKeep, "Keep");
  const appGone = makeFakeApp(scratchGone, "Gone");
  registerProject(appKeep);
  registerProject(appGone);
  fs.rmSync(scratchGone, { recursive: true, force: true });
  const survivors = pruneMissingProjects();
  assert.equal(survivors.length, 1);
  assert.equal(survivors[0].id, "keep");
  assert.equal(listRegisteredProjects().length, 1);
});

test("listRegisteredProjects: sorted most-recently-seen first", async () => {
  const { registerProject, listRegisteredProjects } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-order-"));
  const appA = makeFakeApp(scratch, "First");
  const appB = makeFakeApp(scratch, "Second");
  registerProject(appA);
  await new Promise((r) => setTimeout(r, 5));
  registerProject(appB);
  const listed = listRegisteredProjects();
  assert.equal(listed[0].id, "second");
  assert.equal(listed[1].id, "first");
});

test("resolveRegisteredProject: a missing folder inside a project is not a project of its own", async () => {
  const { resolveRegisteredProject, listRegisteredProjects } = await freshRegistry();
  const project = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-reg-parent-"));
  fs.writeFileSync(path.join(project, "mde.json"), "{}");
  fs.writeFileSync(path.join(project, "readme.md"), "# Readme\n");
  assert.equal(resolveRegisteredProject(path.join(project, "no-such-folder")), null);
  assert.deepEqual(listRegisteredProjects(), [], "nothing was registered");
  assert.ok(resolveRegisteredProject(project), "the project itself still resolves");
});

// Every request resolves its project (the client names it on each call). Resolution used to
// re-register the path each time — read every registry file, append a line — so the registry
// grew by a line per request, to megabytes read on every request (seconds to open the Workbench).
test("resolveRegisteredProject: resolving a registered path again and again writes nothing", async () => {
  const { registerProject, resolveRegisteredProject } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  const appJson = makeFakeApp(scratch, "Busy");
  const registered = registerProject(appJson);
  const file = path.join(process.env.MDEX_REGISTRY_DIR, `${registered.id}.jsonl`);
  const before = fs.readFileSync(file, "utf8");
  for (let i = 0; i < 50; i++) assert.equal(resolveRegisteredProject(path.dirname(appJson))?.id, registered.id);
  assert.equal(fs.readFileSync(file, "utf8"), before, "no line appended per resolution");
  assert.equal(before.trim().split("\n").length, 1);
});

test("registerProject: a registration file holds one line, however often the project is registered", async () => {
  const { registerProject, listRegisteredProjects } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  const appJson = makeFakeApp(scratch, "Often");
  for (let i = 0; i < 5; i++) registerProject(appJson);
  const file = path.join(process.env.MDEX_REGISTRY_DIR, "often.jsonl");
  assert.equal(fs.readFileSync(file, "utf8").trim().split("\n").length, 1);
  assert.deepEqual(fs.readdirSync(process.env.MDEX_REGISTRY_DIR), ["often.jsonl"], "no temporary files left behind");
  assert.equal(listRegisteredProjects().length, 1);
});

test("listRegisteredProjects: a registration written by another process is seen (the cache follows the folder)", async () => {
  const { registerProject, listRegisteredProjects } = await freshRegistry();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "mdex-app-"));
  registerProject(makeFakeApp(scratch, "First"));
  assert.equal(listRegisteredProjects().length, 1);
  const other = { id: "elsewhere", name: "elsewhere", path: makeFakeApp(scratch, "elsewhere"), lastSeen: new Date().toISOString() };
  fs.writeFileSync(path.join(process.env.MDEX_REGISTRY_DIR, "elsewhere.jsonl"), JSON.stringify(other) + "\n");
  assert.deepEqual(listRegisteredProjects().map((p) => p.id).sort(), ["elsewhere", "first"]);
});
