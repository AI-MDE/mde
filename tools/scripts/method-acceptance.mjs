// Method acceptance test: does an AI agent following the Method get from a Goal to the right
// result? Each scenario (acceptance/scenarios/*.json) creates a fresh project with `mde init`'s own
// createApp, says its turns to the Claude CLI in that project (one session, headless, as a user
// would type them), then scores what the agent left behind against what the Method requires.
// It runs a real agent, so it takes minutes and costs tokens: run it on purpose, not in `npm test`.
//
//   npm run test:method                      every scenario
//   npm run test:method -- <scenario> [...]  the scenarios named
//   MDE_ACCEPTANCE_MODEL=sonnet npm run test:method   another model
//
// Output: acceptance-report/<run>/<scenario>/ (report.md, results.json, turn-<n>.txt); the project
// itself stays in .acceptance/<run>/<scenario>/ for inspection.
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createApp, listStrategyPresets, listStackPresets, listArchitecturePresets } from "../src/cli/app-scaffold.mjs";

const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCENARIOS = path.join(TOOLS, "acceptance", "scenarios");
const TURN_TIMEOUT_MS = 30 * 60_000;
const run = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

function claudeBin() {
  const finder = process.platform === "win32" ? "where" : "which";
  try {
    const lines = execFileSync(finder, ["claude"], { encoding: "utf8" }).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    return lines.find((l) => /\.exe$/i.test(l)) || lines[0];
  } catch { return null; }
}

// One turn: the prompt on stdin, the CLI's JSON result on stdout (answer, cost, usage, turns).
function say(bin, cwd, prompt, sessionId, first) {
  const args = ["--print", "--dangerously-skip-permissions", "--output-format", "json", first ? "--session-id" : "--resume", sessionId];
  if (process.env.MDE_ACCEPTANCE_MODEL) args.push("--model", process.env.MDE_ACCEPTANCE_MODEL);
  const env = { ...process.env };
  delete env.CLAUDECODE; // a nested Claude Code session refuses to start
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(bin, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    const timer = setTimeout(() => child.kill(), TURN_TIMEOUT_MS);
    child.on("close", (code) => {
      clearTimeout(timer);
      let result = null;
      try { result = JSON.parse(out); } catch { /* not JSON: kept as text */ }
      resolve({ code, seconds: Math.round((Date.now() - started) / 1000), answer: result?.result ?? out, costUsd: result?.total_cost_usd ?? null, usage: result?.usage ?? null, agentTurns: result?.num_turns ?? null, error: code === 0 ? null : (err.trim() || `exit ${code}`) });
    });
    child.stdin.end(prompt);
  });
}

// ---- scoring: what the Method requires of the project the agent left -------------------------
const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return null; } };
const listFiles = (dir, base = dir) => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const full = path.join(dir, e.name);
  return e.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join("/")];
}) : [];

// What work/ may hold (metamodel/work/current-work.md, Location).
const WORK_ALLOWED = [/^goal\.md$/, /^targets\.json$/,/^current\/(README|status|questions|findings|release-notes)\.md$/, /^current\/method-update\//, /^reviews\/[^/]+\.json$/, /^notes\/(page-)?annotations\.jsonl$/, /^notes\/[^/]+\.(png|jpe?g|webp)$/, /^history\//];

async function score(project, expect, bin) {
  const checks = [];
  const check = (name, ok, detail = "") => checks.push({ name, ok: Boolean(ok), detail });

  // the Method's own copy is the project's, untouched by the work
  const methodChanges = spawnSync("git", ["status", "--porcelain", "--", "method"], { cwd: project, encoding: "utf8" }).stdout.trim();
  check("method/ is untouched", !methodChanges, methodChanges.split("\n").slice(0, 5).join("; "));

  // work/ holds only what it may
  const strayWork = listFiles(path.join(project, "work")).filter((f) => !WORK_ALLOWED.some((re) => re.test(f)));
  check("work/ holds only what the Method allows", !strayWork.length, strayWork.join(", "));

  // Status: the stage, and the user's approvals
  const status = read(path.join(project, "work", "current", "status.md")) || "";
  const stageSection = (status.split(/^## Stage\s*$/m)[1] || "").split(/^## /m)[0].trim();
  check("Status names the stage and its state", stageSection && !/^not started\.?$/i.test(stageSection) && /(passed|failed|blocked|in progress|under way|complete|done|awaiting|review|showing|shown)/i.test(stageSection), stageSection.slice(0, 200) || "no ## Stage section");
  const approvedSection = (status.split(/^## Approved\s*$/m)[1] || "").split(/^## /m)[0];
  const approvals = (approvedSection.match(/^\s*[-*]\s+/gm) || []).length;
  if (expect.approvedStages) check(`Status records ${expect.approvedStages} approvals`, approvals >= expect.approvedStages, `${approvals} found`);

  // entities: written the Method's way, and read by the runtime as written
  const entityDir = path.join(project, "specs", "requirements", "entities");
  const entityFiles = listFiles(entityDir).filter((f) => f.endsWith(".md"));
  const nonEntity = entityFiles.filter((f) => !/^type:\s*entity\s*$/m.test(read(path.join(entityDir, f)) || ""));
  check("entity specs declare type: entity", entityFiles.length && !nonEntity.length, nonEntity.join(", "));
  let entities = null;
  try {
    const { loadEntities } = await import(new URL("../src/runtime/src/meta/requirements/entity.ts", import.meta.url));
    entities = await loadEntities(entityDir);
    check("the runtime reads every entity spec", true, `${entities.size} entities`);
  } catch (error) { check("the runtime reads every entity spec", false, error.message); }
  if (entities && expect.entities) {
    const names = [...entities.keys()];
    check(`at least ${expect.entities.min} entities`, names.length >= expect.entities.min, names.join(", "));
    const flat = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, ""); // "Service Request" is ServiceRequest
    const missing = (expect.entities.include || []).filter((n) => !names.some((x) => flat(x) === flat(n)));
    check("the expected entities are there", !missing.length, missing.length ? `missing: ${missing.join(", ")}` : "");
    // every attribute row in a spec is read as an attribute (a row the runtime drops is a format the Method does not define)
    const dropped = [];
    for (const f of entityFiles) {
      const text = read(path.join(entityDir, f));
      const section = (text.split(/^## Attributes\s*$/m)[1] || "").split(/^## /m)[0];
      const rows = section.split("\n").filter((l) => /^\s*\|/.test(l)).slice(2).map((l) => l.split("|")[1]?.replace(/`|\*\*/g, "").trim()).filter(Boolean);
      const entity = [...entities.values()].find((e) => entityFiles.length && (read(path.join(entityDir, f)) || "").includes(`title: ${e.name}`)) || null;
      if (entity) for (const row of rows) if (!(row in (entity.attributes || {}))) dropped.push(`${entity.name}.${row}`);
    }
    check("every attribute written is read", !dropped.length, dropped.join(", "));
  }

  // the seed loads whole
  if (expect.seed) {
    const seedFile = path.join(project, "app", "data", "seed.json");
    if (!fs.existsSync(seedFile)) check("the seed loads, every record", false, "no app/data/seed.json");
    else if (entities) {
      const warnings = [];
      const warn = console.warn; console.warn = (m) => warnings.push(String(m));
      try {
        const { MemoryStore } = await import(new URL("../src/runtime/src/repository/memory-repository.js", import.meta.url));
        const { loadSeed } = await import(new URL("../src/runtime/src/repository/seed.js", import.meta.url));
        const store = new MemoryStore(entities);
        loadSeed(store, seedFile);
        const counts = [...entities.keys()].map((n) => `${n} ${store.list(n).length}`);
        check("the seed loads, every record", !warnings.length, warnings.length ? warnings.join(" | ").slice(0, 400) : counts.join(", "));
      } catch (error) { check("the seed loads, every record", false, error.message); }
      finally { console.warn = warn; }
    }
  }

  // the requirements say which industry pattern informed them (features/business-requirements/industry-patterns.md)
  if (expect.industryPatterns) {
    const domain = read(path.join(project, "specs", "requirements", "domain.md")) || "";
    const section = (domain.split(/^## Industry patterns\s*$/m)[1] || "").split(/^## /m)[0].trim();
    check("the Domain records the industry patterns consulted", Boolean(section), section.slice(0, 200) || "no ## Industry patterns section");
  }

  // diagrams live with their section
  for (const [section, names] of [["requirements", expect.requirementsDiagrams], ["design", expect.designDiagrams]]) {
    for (const name of names || []) check(`specs/${section}/diagrams/${name}`, fs.existsSync(path.join(project, "specs", section, "diagrams", name)));
  }
  check("no diagrams outside the sections", !fs.existsSync(path.join(project, "docs", "diagrams")) && !fs.existsSync(path.join(project, "specs", "diagrams")));
  const render = spawnSync(process.execPath, [path.join(TOOLS, "bin", "mde.mjs"), "render-diagrams", "--check"], { cwd: project, encoding: "utf8" });
  check("rendered diagrams are current", render.status === 0, (render.stdout + render.stderr).trim().split("\n").slice(-3).join(" "));
  return checks;
}

// ---- a scenario ---------------------------------------------------------------------------------
async function runScenario(file, bin) {
  const scenario = JSON.parse(fs.readFileSync(file, "utf8"));
  const project = path.join(TOOLS, ".acceptance", run, scenario.name);
  const out = path.join(TOOLS, "acceptance-report", run, scenario.name);
  fs.mkdirSync(out, { recursive: true });
  const p = scenario.project;
  const created = createApp({
    project, frameworkDir: TOOLS, name: p.name, requirements: p.requirements, goal: p.goal,
    strategy: listStrategyPresets(TOOLS).find((s) => s.id === p.strategy) || null,
    architecture: p.architecture ? listArchitecturePresets(TOOLS).find((a) => a.id === p.architecture) : null,
    stack: p.stack ? listStackPresets(TOOLS).find((s) => s.id === p.stack) : null,
    gitOptions: { mode: "init", branch: "main", commit: true },
  });
  if (!created.ok) throw new Error(`could not create the project: ${created.error}`);
  console.log(`\n== ${scenario.name}: ${project}`);

  const sessionId = randomUUID();
  const turns = [];
  for (const [i, prompt] of scenario.turns.entries()) {
    process.stdout.write(`   turn ${i + 1}: ${prompt} … `);
    const turn = await say(bin, project, prompt, sessionId, i === 0);
    turns.push({ prompt, ...turn });
    fs.writeFileSync(path.join(out, `turn-${i + 1}.txt`), `> ${prompt}\n\n${turn.answer}\n${turn.error ? `\n[error] ${turn.error}\n` : ""}`);
    console.log(`${turn.seconds}s${turn.costUsd != null ? `, $${turn.costUsd.toFixed(2)}` : ""}${turn.error ? ` — ${turn.error.slice(0, 120)}` : ""}`);
    if (turn.error) break;
  }

  const checks = await score(project, scenario.expect || {}, bin);
  const passed = checks.filter((c) => c.ok).length;
  const cost = turns.reduce((s, t) => s + (t.costUsd || 0), 0), seconds = turns.reduce((s, t) => s + t.seconds, 0);
  const results = { scenario: scenario.name, project, sessionId, passed, total: checks.length, costUsd: cost, seconds, turns: turns.map(({ answer, ...t }) => t), checks };
  fs.writeFileSync(path.join(out, "results.json"), JSON.stringify(results, null, 2));
  fs.writeFileSync(path.join(out, "report.md"), [
    `# ${scenario.name}: ${passed} of ${checks.length} checks`,
    "", scenario.description || "", "",
    `Project: \`${project}\` · ${turns.length} turns · ${Math.round(seconds / 60)} min · $${cost.toFixed(2)}`,
    "", "| Check | | Detail |", "|---|---|---|",
    ...checks.map((c) => `| ${c.name} | ${c.ok ? "✅" : "❌"} | ${String(c.detail || "").replace(/\|/g, "\\|").replace(/\n/g, " ").slice(0, 300)} |`),
    "", "## Turns", "", ...turns.map((t, i) => `${i + 1}. \`${t.prompt}\`: ${t.seconds}s, ${t.agentTurns ?? "?"} agent steps${t.costUsd != null ? `, $${t.costUsd.toFixed(2)}` : ""} ([transcript](turn-${i + 1}.txt))`),
  ].join("\n") + "\n");
  for (const c of checks) console.log(`   ${c.ok ? "✔" : "✖"} ${c.name}${c.ok ? "" : c.detail ? ` — ${String(c.detail).slice(0, 160)}` : ""}`);
  console.log(`   ${passed}/${checks.length} · report: ${path.join(out, "report.md")}`);
  return results;
}

const bin = claudeBin();
if (!bin) { console.error("The claude CLI was not found on PATH."); process.exit(1); }
const wanted = process.argv.slice(2);
const files = fs.readdirSync(SCENARIOS).filter((f) => f.endsWith(".json") && (!wanted.length || wanted.includes(f.replace(/\.json$/, "")))).map((f) => path.join(SCENARIOS, f));
if (!files.length) { console.error(`No scenario${wanted.length ? ` named ${wanted.join(", ")}` : ""} in ${SCENARIOS}.`); process.exit(1); }
const all = [];
for (const file of files) all.push(await runScenario(file, bin));
const failed = all.filter((r) => r.passed < r.total);
console.log(`\n${all.length - failed.length} of ${all.length} scenarios passed every check.`);
process.exitCode = failed.length ? 1 : 0;
