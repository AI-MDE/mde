// src/cli/app-scaffold.mjs — the shared "create a new MDEX application" logic behind
// both `mde init` (terminal) and the Workbench's browser setup wizard (routes/wizard.ts,
// served when mde workbench is pointed at a folder with no workbench.json). Tested from here (not
// framework/scripts/) since it's exercised together with the real catalogs under
// mde/method/defaults/ and needs a throwaway git-capable folder, same fixture conventions
// as this test suite's other git-backed tests.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import {
  createApp, listStackPresets, listStrategyPresets, listArchitecturePresets, detectGit, suggestedGoals, goalResult,
} from "../../cli/app-scaffold.mjs";
import { methodVersion, readBaseline } from "../../cli/method-baseline.mjs";
import { knowledgeRoot } from "../../paths.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(here, "..", "..", "..", "..", "..");
const FRAMEWORK_DIR = path.join(REPO_ROOT, "mde", "tools");

// The OS temp dir, NOT mde/tools/src/workbench/test/.tmp/ (used elsewhere in this suite) — these
// tests need genuine isolation from any outer git repository (detectGit()/git init/commit
// behavior would otherwise see mdex's OWN repo, since test/.tmp/ lives inside this checkout).
function makeScratchDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test("listStackPresets / listStrategyPresets / listArchitecturePresets read the real catalogs", () => {
  const stacks = listStackPresets(FRAMEWORK_DIR);
  assert.ok(stacks.some((s) => s.id === "nest-carbon"));
  assert.ok(!stacks.some((s) => s.id === "prototype"), "a prototype is a mode of the Streamlined Strategy, not a stack");
  assert.deepEqual(stacks.find((s) => s.id === "mde-runtime")?.targets, ["business-requirements", "ui-design", "prototype"], "the technology a prototype runs on by default: no backend to build");
  assert.ok(stacks.every((s) => typeof s.description === "string"));

  const strategies = listStrategyPresets(FRAMEWORK_DIR);
  assert.deepEqual(strategies.map((s) => s.id), ["prototype", "guided"], "each Strategy file, in its order");
  assert.ok(strategies.every((s) => isAbsolutePathToRealFile(s.file)));

  const architectures = listArchitecturePresets(FRAMEWORK_DIR);
  assert.ok(architectures.some((a) => a.id === "mdex-application" && a.default === true));
  assert.ok(Array.isArray(architectures[0].layers) && architectures[0].layers.length > 0);
});

function isAbsolutePathToRealFile(p) { return path.isAbsolute(p) && fs.existsSync(p) && fs.statSync(p).isFile(); }

test("goalResult: no Goal written is a requirements Goal; a suggestion carries its result; a custom Goal has none", () => {
  assert.equal(goalResult("Acme", ""), "requirements");
  assert.equal(goalResult("Acme", "Design a new application from its approved requirements."), "design");
  assert.equal(goalResult("Acme", "Make me something nice"), null);
  assert.equal(goalResult("Acme", "Make me something nice", "build"), "build");
});

test("suggestedGoals fills the application name into each template", () => {
  const goals = suggestedGoals("Acme");
  assert.ok(goals.every((g) => g.includes("Acme")));
  assert.equal(new Set(goals).size, goals.length, "no duplicate suggestions");
});

test("detectGit: reports no repo for a fresh, non-git folder", () => {
  const dir = makeScratchDir("detect-none-");
  const result = detectGit(dir);
  assert.equal(result.gitAvailable, true);
  assert.equal(result.insideRepo, false);
  assert.equal(result.currentBranch, null);
});

test("detectGit: reports the current branch inside a real repo", () => {
  const dir = makeScratchDir("detect-repo-");
  execFileSync("git", ["init", "-q", "-b", "feature-x"], { cwd: dir });
  execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: dir });
  const result = detectGit(dir);
  assert.equal(result.insideRepo, true);
  assert.equal(result.currentBranch, "feature-x");
});

test("createApp: refuses when mde.json already exists, without touching anything else", () => {
  const dir = makeScratchDir("existing-");
  fs.writeFileSync(path.join(dir, "mde.json"), "{}");
  const before = fs.readFileSync(path.join(dir, "mde.json"), "utf8");
  const result = createApp({ project: dir, frameworkDir: FRAMEWORK_DIR, name: "Should Not Apply" });
  assert.equal(result.ok, false);
  assert.match(result.error, /already exists/);
  assert.equal(fs.readFileSync(path.join(dir, "mde.json"), "utf8"), before);
});

test("createApp: input files are copied into specs/requirements/inputs/ and listed in the domain spec", () => {
  const dir = makeScratchDir("inputs-");
  const result = createApp({
    project: dir, frameworkDir: FRAMEWORK_DIR, name: "Inputs App", gitOptions: { mode: "none" },
    inputs: [
      { name: "brief.md", content: "# Brief\n" },
      { name: "../escape.txt", content: Buffer.from("kept inside") },
      { name: "brief.md", content: "second" },
    ],
  });
  assert.equal(result.ok, true);
  const inputs = path.join(dir, "specs", "requirements", "inputs");
  assert.deepEqual(fs.readdirSync(inputs).sort(), ["brief-2.md", "brief.md", "escape.txt"], "a path is reduced to its name; a repeated name is numbered");
  assert.equal(fs.readFileSync(path.join(inputs, "escape.txt"), "utf8"), "kept inside");
  assert.ok(!fs.existsSync(path.join(dir, "specs", "requirements", "escape.txt")));
  const domain = fs.readFileSync(path.join(dir, "specs", "requirements", "domain.md"), "utf8");
  assert.match(domain, /## Inputs\n\n[^\n]*Read them before writing the requirements[^\n]*\n\n- \[brief\.md\]\(inputs\/brief\.md\)\n- \[escape\.txt\]\(inputs\/escape\.txt\)\n- \[brief-2\.md\]\(inputs\/brief-2\.md\)/);
});

test("createApp: a minimal call (no stack/strategy/architecture/requirements/goal) writes the base file set with sane defaults", () => {
  const dir = makeScratchDir("minimal-");
  const result = createApp({ project: dir, frameworkDir: FRAMEWORK_DIR, gitOptions: { mode: "none" } });
  assert.equal(result.ok, true);
  assert.equal(result.name, path.basename(dir), "defaults the name to the folder's own name");
  for (const relPath of ["mde.json", "bootstrap.md", "AGENTS.md", "CLAUDE.md", ".gitignore", "work/goal.md", "work/current/README.md", "work/current/status.md", "work/current/questions.md", "work/current/findings.md", "specs/README.md", "evidence/README.md"]) {
    assert.ok(fs.existsSync(path.join(dir, relPath)), `expected ${relPath} to exist`);
  }
  assert.ok(!fs.existsSync(path.join(dir, ".claude", "commands")), "no slash commands: the commands are text");
  assert.match(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8"), /`mde proceed`, `mde verify`, `mde audit`, `mde review`, `mde release`/);
  for (const sub of ["work/current/notes", "work/current/reviews", "work/current/logs"]) {
    assert.ok(!fs.existsSync(path.join(dir, sub)), `${sub}/ is not part of Work (Current Work's Location lists what is)`);
  }
  assert.ok(!fs.existsSync(path.join(dir, "work", "strategy.md")), "no strategy selected -> no work/strategy.md");
  assert.ok(!fs.existsSync(path.join(dir, "work", "current.md")), "the Strategy reference lives in work/current/README.md, not work/current.md");
  assert.ok(fs.existsSync(path.join(dir, "specs", "requirements", "domain.md")));
  assert.ok(!fs.existsSync(path.join(dir, "mdex.md")));
  assert.ok(!fs.existsSync(path.join(dir, "work/current/objective.md")));
  assert.ok(!fs.existsSync(path.join(dir, ".git")), 'gitOptions.mode "none" -> no repository');

  assert.ok(!fs.existsSync(path.join(dir, "app", "workbench.json")), "no workbench.json is written; the Workbench derives its defaults from mde.json");
  assert.ok(fs.statSync(path.join(dir, "app")).isDirectory(), "the manifest's App area exists");
  assert.ok(!fs.existsSync(path.join(dir, "specs", "architecture", "overview.md")), "no architecture/stack selected -> no architecture overview");
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "mde.json"), "utf8"));
  assert.deepEqual(Object.keys(manifest).sort(), ["app", "evidence", "mde", "method", "specs", "type", "work"]);
  const packageJson = JSON.parse(fs.readFileSync(path.join(FRAMEWORK_DIR, "package.json"), "utf8"));
  assert.deepEqual(manifest.mde, { createdWith: packageJson.version }, "mde.json records the tools version; the Method version lives in method/VERSION.md");
  assert.equal(methodVersion(path.join(dir, "method")), methodVersion(path.join(knowledgeRoot, "method")), "the app's Method carries the installed Method's version");
  assert.equal(readBaseline(path.join(dir, "method")).version, methodVersion(path.join(dir, "method")), "the baseline records the Method version");
  assert.ok(fs.existsSync(path.resolve(dir, manifest.method, "bootstrap.md")));
  assert.equal(manifest.method, "./method", "the app owns its own copy of the Method");
  // specs/README.md's model reference resolves (relative to that README) to the app's own metamodel.
  const modelRef = /^model:\s*(.+)$/m.exec(fs.readFileSync(path.join(dir, "specs", "README.md"), "utf8"))?.[1].trim();
  assert.ok(modelRef, "specs/README.md declares a model");
  assert.ok(fs.existsSync(path.resolve(dir, "specs", modelRef, "index.md")), `model ${modelRef} resolves to a metamodel directory`);
});

test("createApp: a full call (requirements, goal, strategy, architecture, stack, git init+commit) wires everything through", () => {
  const dir = makeScratchDir("full-");
  const strategy = listStrategyPresets(FRAMEWORK_DIR).find((s) => s.id === "guided");
  const architecture = listArchitecturePresets(FRAMEWORK_DIR).find((a) => a.id === "multi-layered");
  const stack = listStackPresets(FRAMEWORK_DIR).find((s) => s.id === "nest-carbon");
  const result = createApp({
    project: dir, frameworkDir: FRAMEWORK_DIR, name: "Full App",
    requirements: "Manage employees and their skills.",
    goal: "Build the initial Full App application.",
    strategy, architecture, stack,
    gitOptions: { mode: "init", branch: "main", commit: true },
  });
  assert.equal(result.ok, true);
  assert.equal(result.freshRepo, true);
  assert.equal(result.branchCreated, "main");
  assert.equal(result.committed, true);

  assert.match(fs.readFileSync(path.join(dir,"specs/architecture/overview.md"),"utf8"), /nest-carbon/);
  assert.match(fs.readFileSync(path.join(dir,"specs/architecture/overview.md"),"utf8"), /multi-layered/);

  const goalMd = fs.readFileSync(path.join(dir, "work", "goal.md"), "utf8");
  assert.match(goalMd, /Build the initial Full App application\./);
  assert.doesNotMatch(goalMd, /Manage employees and their skills\./);

  const domainMd = fs.readFileSync(path.join(dir, "specs", "requirements", "domain.md"), "utf8");
  assert.match(domainMd, /Manage employees and their skills\./);

  const strategyMd = fs.readFileSync(path.join(dir, "work", "current", "README.md"), "utf8");
  assert.match(strategyMd, /\[Guided Strategy\]\(.+strategy\/guided\.md\)/, "links the chosen Strategy file");
  // The link must actually resolve from where it is written (work/current/ -> ../../method/...).
  const linkTarget = /\]\((.+strategy\/guided\.md)\)/.exec(strategyMd)[1];
  assert.ok(fs.existsSync(path.resolve(dir, "work", "current", linkTarget)), `Strategy link ${linkTarget} resolves`);
  assert.ok(!fs.existsSync(path.join(dir,"work/strategy.md")));

  assert.ok(fs.statSync(path.join(dir, ".git")).isDirectory());
  const branch = execFileSync("git", ["branch", "--show-current"], { cwd: dir, encoding: "utf8" }).trim();
  assert.equal(branch, "main");
  const log = execFileSync("git", ["log", "--oneline"], { cwd: dir, encoding: "utf8" }).trim().split("\n");
  assert.equal(log.length, 1, "exactly one baseline commit");
  const status = execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }).trim();
  assert.equal(status, "", "everything created was committed, nothing left uncommitted");
});

test("createApp: Prototype selects its own Strategy and omits Targets and Evidence", () => {
  const dir = makeScratchDir("prototype-");
  const strategy = listStrategyPresets(FRAMEWORK_DIR).find((s) => s.id === "prototype");
  const stack = listStackPresets(FRAMEWORK_DIR).find((s) => s.id === "nest-carbon");
  const result = createApp({
    project: dir, frameworkDir: FRAMEWORK_DIR,
    goal: "Prototype the application.", strategy, stack,
    gitOptions: { mode: "none" },
  });
  assert.equal(result.ok, true);
  const current = fs.readFileSync(path.join(dir, "work/current/README.md"), "utf8");
  assert.match(current, /\[Streamlined Strategy\]\(.+strategy\/prototype\.md\)/);
  assert.ok(!fs.existsSync(path.join(dir, "evidence/README.md")));
  const architecture = fs.readFileSync(path.join(dir, "specs/architecture/overview.md"), "utf8");
  assert.doesNotMatch(architecture, /Targets in scope/);
});

test("createApp: git mode 'init' never double-inits or commits into a repo that already exists", () => {
  const dir = makeScratchDir("already-repo-");
  execFileSync("git", ["init", "-q", "-b", "existing-branch"], { cwd: dir });
  execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: dir });
  fs.writeFileSync(path.join(dir, "pre-existing.txt"), "hello\n");
  execFileSync("git", ["add", "-A"], { cwd: dir });
  execFileSync("git", ["commit", "-q", "-m", "pre-existing commit"], { cwd: dir });

  const result = createApp({ project: dir, frameworkDir: FRAMEWORK_DIR, gitOptions: { mode: "init", branch: "main", commit: true } });
  assert.equal(result.ok, true);
  assert.equal(result.freshRepo, false, "must not report a fresh repo when one already existed");
  const branch = execFileSync("git", ["branch", "--show-current"], { cwd: dir, encoding: "utf8" }).trim();
  assert.equal(branch, "existing-branch", "must not have re-initialized onto a different default branch");
  const log = execFileSync("git", ["log", "--oneline"], { cwd: dir, encoding: "utf8" }).trim().split("\n");
  assert.equal(log.length, 2, "the pre-existing commit plus exactly one new baseline commit");
});

test("createApp: git mode 'existing' with a branch name creates and checks out a new branch from the current one", () => {
  const dir = makeScratchDir("existing-branch-");
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: dir });
  fs.writeFileSync(path.join(dir, "seed.txt"), "hello\n");
  execFileSync("git", ["add", "-A"], { cwd: dir });
  execFileSync("git", ["commit", "-q", "-m", "seed"], { cwd: dir });

  const result = createApp({ project: dir, frameworkDir: FRAMEWORK_DIR, gitOptions: { mode: "existing", branch: "setup-work", commit: true } });
  assert.equal(result.ok, true);
  assert.equal(result.branchCreated, "setup-work");
  const branch = execFileSync("git", ["branch", "--show-current"], { cwd: dir, encoding: "utf8" }).trim();
  assert.equal(branch, "setup-work");
});

test("createApp: gitOptions.commit false leaves everything created but uncommitted", () => {
  const dir = makeScratchDir("no-commit-");
  const result = createApp({ project: dir, frameworkDir: FRAMEWORK_DIR, gitOptions: { mode: "init", branch: "main", commit: false } });
  assert.equal(result.ok, true);
  assert.equal(result.committed, false);
  assert.throws(() => execFileSync("git", ["log"], { cwd: dir, stdio: "pipe" }), /does not have any commits yet/i);
  const status = execFileSync("git", ["status", "--porcelain"], { cwd: dir, encoding: "utf8" }).trim();
  assert.ok(status.length > 0, "created files remain uncommitted");
});

test("a project created inside another repository gets its own, not the enclosing one's history", () => {
  const parent = makeScratchDir("enclosing-");
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: parent });
  execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: parent });
  execFileSync("git", ["config", "user.name", "Test"], { cwd: parent });
  const project = path.join(parent, "serviceProvider");
  fs.mkdirSync(project);
  const detected = detectGit(project);
  assert.equal(detected.insideRepo, false, "not its own repository");
  assert.equal(path.resolve(detected.enclosingRepo).toLowerCase(), path.resolve(parent).toLowerCase());

  createApp({ project, frameworkDir: FRAMEWORK_DIR, gitOptions: { mode: "init", branch: "main", commit: false } });
  assert.ok(fs.existsSync(path.join(project, ".git")), "git init ran in the project, though it sits inside another repository");
  assert.equal(detectGit(project).insideRepo, true);
});

// Every port is set in the project's .env: init writes the committed list (.env.example) and this
// machine's copy (.env, ignored by git), keeping either when it already exists.
test("createApp: writes .env.example and .env with the project's ports, and git ignores .env", () => {
  const dir = makeScratchDir("mde-env-");
  createApp({ project: dir, frameworkDir: FRAMEWORK_DIR, gitOptions: { mode: "none" } });
  const example = fs.readFileSync(path.join(dir, ".env.example"), "utf8");
  for (const line of ["MDE_WORKBENCH_PORT=3091", "WEB_PORT=5173", "API_PORT=3000"]) assert.ok(example.includes(line), line);
  assert.equal(fs.readFileSync(path.join(dir, ".env"), "utf8"), example);
  assert.match(fs.readFileSync(path.join(dir, ".gitignore"), "utf8"), /^\.env$/m);

  const kept = makeScratchDir("mde-env-kept-");
  fs.writeFileSync(path.join(kept, ".env"), "WEB_PORT=4000\n");
  fs.writeFileSync(path.join(kept, ".gitignore"), "node_modules/\n");
  createApp({ project: kept, frameworkDir: FRAMEWORK_DIR, gitOptions: { mode: "none" } });
  assert.equal(fs.readFileSync(path.join(kept, ".env"), "utf8"), "WEB_PORT=4000\n", "an existing .env is kept");
  assert.match(fs.readFileSync(path.join(kept, ".gitignore"), "utf8"), /node_modules\/[\s\S]*^\.env$/m, "an existing .gitignore gains .env");
});

test("on the MDE runtime, init writes the framework's starter: the App Runner's commands, the application's class, the pages' shell, a first test", () => {
  const project = path.join(makeScratchDir("mde-starter-"), "Leave Desk");
  const result = createApp({ project, frameworkDir: FRAMEWORK_DIR, stack: { id: "mde-runtime" }, strategy: { id: "prototype" }, gitOptions: { mode: "none" } });
  assert.equal(result.ok, true);
  const pkg = JSON.parse(fs.readFileSync(path.join(project, "package.json"), "utf8"));
  for (const command of ["start", "stop", "status", "restart", "build", "verify"]) assert.equal(pkg.scripts[command], `mdex-app ${command}`);
  assert.match(pkg.dependencies["@omnibuilder/runtime"], /^(file:|\^)/, "the framework, by path from its repository or by version");
  assert.match(fs.readFileSync(path.join(project, "app", "backend", "app.ts"), "utf8"), /export class LeaveDesk extends Application/);
  for (const file of ["app/frontend/index.html", "app/frontend/src/api.ts", "app/tests/health.test.ts", "tsconfig.json"]) assert.ok(fs.existsSync(path.join(project, file)), file);
  assert.match(fs.readFileSync(path.join(project, ".env.example"), "utf8"), /^MDE_RUNTIME_PORT=3092$/m);
  assert.equal(fs.existsSync(path.join(project, ".env")), false, "no .env: mde prepare writes it, from .env.example and the design");
  assert.match(fs.readFileSync(path.join(project, ".gitignore"), "utf8"), /^app\/logs\/$/m);
});

test("on another stack, init writes no runtime starter", () => {
  const project = makeScratchDir("mde-nostarter-");
  createApp({ project, frameworkDir: FRAMEWORK_DIR, stack: { id: "nest-carbon" }, gitOptions: { mode: "none" } });
  assert.equal(fs.existsSync(path.join(project, "package.json")), false);
});

// `mde init` never makes the current folder an application by default: a folder named, a --name, or asked for.
test("init's target: the folder named; for --name only, a folder of that name here; with neither, non-interactive refuses", async () => {
  const { initTarget } = await import("../../cli/index.mjs");
  const named = await initTarget({ project: "some/where", name: null, nonInteractive: true });
  assert.equal(named.project, path.resolve("some/where"));
  const byName = await initTarget({ project: null, name: "Order Desk", nonInteractive: true });
  assert.equal(byName.project, path.resolve(process.cwd(), "Order Desk"));
  assert.equal(byName.name, "Order Desk");
  const neither = await initTarget({ project: null, name: null, nonInteractive: true });
  assert.match(neither.error, /mde init <folder>/);
  assert.equal(neither.project, undefined, "never the current folder");
});
