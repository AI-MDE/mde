#!/usr/bin/env node
// run-loop.mjs — the goal loop, restructured to the locked sequence (see the memory
// note goal-runner-sequence, and the prose prompts under ./prompts/). One plan per pass;
// the runner NAVIGATES BY FILES (plan status.md + goal.md ## Recommended next) and only
// spends agent calls on the actual plan work (start → evaluate → go).
//
//   A. RESOLVE  — read active plan + lifecycle (no agent)
//   B. DECIDE   — read goal.md ## Recommended next → scope (no agent; agent FALLBACK if unclear)
//   C. START    — mde start <scope>   (create the plan, do NOT build)
//   D. CONTINUE — D1 mde evaluate (owns verify/audit/fix) · D2 mde go
//   E. REPORT   — recommendation written → next pass reads it
//   3 triggers: START (precheck), LOOP (per-plan evaluate gate), END (mde review app vs goal.md)
//
// Prompts live as PROSE in ./prompts/*.md — the code never embeds prompt strings; it loads
// the file and fills {{placeholders}}. Change what the AI is told by editing the .md.
//
// Usage:
//   node run-loop.mjs --cwd <project> [--agent claude|codex] [--model <m>] [--max-passes N]
//   node run-loop.mjs --cwd <project> --simulate [--scenario <file>]   ← no real agent
//
// --simulate: the SIMULATOR stands in for the AI. Per call it (1) records the prompt to
//   plans/.sim/<n>-<phase>.prompt.txt, (2) applies a file effect — creates/updates a fake
//   plan status.md and updates goal.md ## Recommended next — and (3) returns a verdict.
//   This walks the whole BA→design→build→done sequence deterministically, no agent, fast.

import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, statSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LIMIT_RE, resolveBinary, buildInvocation as buildInv,
  streamAgent as streamAgentShared, parseVerdict as parseVerdictShared, agentEnv,
} from './agent-runner.mjs';

// ---- args ------------------------------------------------------------------
const args = process.argv.slice(2);
const getOpt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const projectRoot = path.resolve(getOpt('--cwd') || process.cwd());
// Default to the agent already running us rather than to claude unconditionally — a loop
// started from inside Codex otherwise spawns a claude CLI (see run-macro.mjs, same fix).
// An explicit --agent always wins; the sniff only replaces the hardcoded fallback.
const agent = (getOpt('--agent') || (
  (process.env.CLAUDECODE || process.env.CLAUDE_CODE_ENTRYPOINT) ? 'claude'
    : Object.keys(process.env).some((k) => /^CODEX(_|$)/.test(k)) ? 'codex'
      : 'claude'
)).toLowerCase();
const model = getOpt('--model') || null;
const maxPasses = Number(getOpt('--max-passes') || 20);
const simulate = args.includes('--simulate');
const scenarioFile = getOpt('--scenario');
// The WB passes --setup-ready when it has already gated setup + goal approval (the
// setup-questions APPROVED: yes flow) before launch. When present, trust it — do not
// re-demand a `criteria` field in goal.md (which the approval flow does not write).
const setupReady = args.includes('--setup-ready');
const runnerDir = path.dirname(fileURLToPath(import.meta.url));
const promptsDir = path.join(runnerDir, 'prompts');

const C = process.stdout.isTTY && !args.includes('--no-color')
  ? { loop: '\x1b[1;36m', dim: '\x1b[2m', reset: '\x1b[0m' } : { loop: '', dim: '', reset: '' };
const loop = (m) => console.log(`${C.loop}LOOP${C.reset} ▸ ${m}`);
const rel = (p) => path.relative(projectRoot, p).replace(/\\/g, '/') || p;

// Print the prompt for a phase so a live run shows WHAT the loop is asking. Emit it as
// `  prompt │ <line>` — the SAME convention the workbench monitor's transcript parser reads
// (guide.py: `^\s*prompt\s*[│|]\s?(.*)`), so the prompt shows in BOTH the console and the WB
// run monitor. (An earlier boxed format printed only to the console and the monitor could not
// parse it — hence "don't see prompts".) `--show-full-prompts` prints the whole prose.
const showFullPrompts = args.includes('--show-full-prompts');
function echoPrompt(phase, text) {
  const lines = (text || '').replace(/\r\n/g, '\n').split('\n');
  const body = showFullPrompts ? lines : lines.slice(0, 12);
  for (const ln of body) console.log(`  ${C.dim}prompt │${C.reset} ${ln}`);
  if (!showFullPrompts && lines.length > body.length)
    console.log(`  ${C.dim}prompt │${C.reset} … (${lines.length - body.length} more lines — --show-full-prompts)`);
}

// ---- files the loop navigates by -------------------------------------------
const goalPath = () => path.join(projectRoot, 'plans', 'goal.md');
const readText = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
const writeText = (p, t) => { mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, t); };

// goal.md fields (objective/criteria) + the ## Recommended next scope.
function readGoal() {
  const raw = readText(goalPath()).replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const field = (k) => clean(raw.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))?.[1]);
  return {
    objective: field('objective'),
    criteria: field('criteria'),
    recommendation: firstRealLine(sectionBody(raw, 'Recommended next')),
    raw,
  };
}
function clean(s) {
  s = (s || '').trim();
  if (!s || /^\(/.test(s) || /^unset\b/i.test(s)) return '';
  return s;
}
// Line-based section extraction — robust where non-greedy regex fails. Returns the body
// lines under `## <heading>` up to the next `## ` heading (or end).
function sectionBody(text, heading) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const re = new RegExp(`^##\\s+${heading}\\b`, 'i');
  let i = lines.findIndex((l) => re.test(l));
  if (i < 0) return '';
  const out = [];
  for (i = i + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}
// Replace (or create) a `## <heading>` section's body with `newBody`.
function setSectionBody(text, heading, newBody) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const re = new RegExp(`^##\\s+${heading}\\b`, 'i');
  const h = lines.findIndex((l) => re.test(l));
  if (h < 0) {
    const sep = text.endsWith('\n') ? '' : '\n';
    return text + `${sep}\n## ${heading}\n\n${newBody}\n`;
  }
  let end = h + 1;
  while (end < lines.length && !/^##\s/.test(lines[end])) end++;
  const before = lines.slice(0, h + 1);
  const after = lines.slice(end);
  return [...before, '', newBody, '', ...after].join('\n');
}

function firstRealLine(body) {
  for (const l of (body || '').split('\n')) {
    const s = l.trim();
    if (!s || s.startsWith('<!--') || s.startsWith('>')) continue;
    if (/^\(/.test(s) || /^(The most recent|Selected when|Advice, not)/i.test(s)) return '';
    return s;
  }
  return '';
}
// A recommendation that says the goal is met (vs names a next plan).
const saysGoalMet = (r) => /goal (is )?met|nothing (left|more)|complete[.\s]*$|criteria (are )?met/i.test(r || '');

// ---- active plan + lifecycle -----------------------------------------------
const isPlanId = (id) => /^\d{3}-[\w-]+$/.test(id || '');
function activePlan() {
  const f = path.join(projectRoot, 'plans', 'active-plan.md');
  const id = readText(f).match(/^\s*(?:active-plan|active|plan)\s*:\s*(\S+)/im)?.[1];
  if (isPlanId(id)) return id;
  // fallback: the highest-numbered plan dir that isn't finished
  const dirs = ls(path.join(projectRoot, 'plans')).filter((d) => isPlanId(d))
    .sort((a, b) => Number(b.slice(0, 3)) - Number(a.slice(0, 3)));
  for (const d of dirs) { if (!FINISHED.includes(planLifecycle(d))) return d; }
  return null;
}
function planLifecycle(id) {
  return readText(path.join(projectRoot, 'plans', id, 'status.md'))
    .match(/lifecycle:\s*([a-z-]+)/i)?.[1]?.toLowerCase() || '';
}
const ls = (d) => { try { return readdirSync(d); } catch { return []; } };
const FINISHED = ['executed', 'released'];
const UNFINISHED = ['draft', 'evaluated', 'partially-executed', 'blocked'];
function hasAnyPlan() { return ls(path.join(projectRoot, 'plans')).some((d) => isPlanId(d)); }
function hasSpecs() { return ls(path.join(projectRoot, 'specs', 'business')).length > 0; }

// ---- run status (Now: for the WB) ------------------------------------------
let _runState = { mode: simulate ? 'simulate' : 'auto-pilot', pass: 0, plan: null, phase: null };
function writeStatus(state, extra = {}) {
  try {
    writeText(path.join(projectRoot, 'plans', 'goal-run-status.json'),
      JSON.stringify({ ..._runState, ...extra, state, updatedAt: new Date().toISOString() }, null, 2) + '\n');
  } catch { /* best-effort */ }
}

// ---- prompt loading (prose files, no strings in code) ----------------------
function prompt(name, vars = {}) {
  let text = readText(path.join(promptsDir, `${name}.md`));
  if (!text) text = `(missing prompt: ${name})`;
  for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{{${k}}}`, String(v));
  const g = readGoal();
  return [
    text.trim(),
    '\n----- GOAL -----',
    `objective: ${g.objective || '(unset)'}`,
    `criteria:  ${g.criteria || '(unset)'}`,
    '----- END -----',
  ].join('\n');
}

// ---- the agent seam (real OR simulator) ------------------------------------
const KNOWN = ['ok', 'blocked', 'evaluated', 'failed', 'done', 'goal-met', 'passed'];
const agentBin = simulate ? null : resolveBinary(agent);
if (!simulate && !agentBin) { console.error(`[loop] ${agent} CLI not found`); process.exit(3); }

// Simulator guard: --simulate writes FAKE plans (+ .sim/ prompt litter) into plans/. Refuse to
// run it in a project that already holds REAL plans (a NNN-slug dir without the `.sim-plan`
// marker), so a dry-run can never mix fake artifacts into real work. A project with only prior
// sim plans is fine (idempotent dry-runs).
if (simulate) {
  const realPlans = ls(path.join(projectRoot, 'plans'))
    .filter((d) => isPlanId(d) && !existsSync(path.join(projectRoot, 'plans', d, '.sim-plan')));
  if (realPlans.length) {
    console.error(
      `[loop] refusing to --simulate in a project with real plans (${realPlans.join(', ')}).\n` +
      `       The simulator writes fake plans; run it in a scratch/empty project, or remove the\n` +
      `       real plans first. (Only plans this simulator created — marked .sim-plan — are ignored.)`);
    process.exit(3);
  }
}

let _lastAgentOut = '';   // the full reply text of the last real agent call (for salvage)

// Salvage a plan-scope line from a DECIDE reply when the agent named the plan but did not
// write it into goal.md ## Recommended next (a common miss — it answers in prose instead of
// editing the file). Take the last substantive, non-VERDICT, non-boilerplate line.
function scopeFromReply(out) {
  const lines = (out || '').replace(/\r\n/g, '\n').split('\n')
    .map((l) => l.replace(/^\s*agent\s*│\s?/i, '')   // strip the stream prefix
                 .replace(/^\s*[>+\-*]\s?/, '')       // then a diff/bullet prefix
                 .trim())
    .filter((l) => l && !/^VERDICT:/i.test(l) && !/^-{3,}|^={3,}|tokens? used|^\d[\d,]*$/i.test(l));
  // Prefer a line that reads like a plan scope (mentions analysis/design/build/plan/slice).
  const hit = [...lines].reverse().find((l) => /(business analysis|application design|capabilit|slice|build|plan|test|hardening)/i.test(l) && l.length > 8);
  return (hit || lines[lines.length - 1] || '').slice(0, 300);
}

// ---- usage ledger ----------------------------------------------------------
// One JSONL line per agent call: plans/goal-run-usage.jsonl.
//
// Comparing "ceremony vs execute" was being done with numbers read off a terminal at the end
// of a session, and those are not comparable: they mix FRESH input with CACHE READS (a cached
// token is not a fresh token, and the ratio differs wildly between a preloaded run and a
// cold-start one), they are per-session rather than per-phase, and the two agents report
// differently. A per-call record makes the question answerable — which phase cost what, how
// much was cache, and what it actually cost in dollars.
//
// Codex does not emit usage in its stream; those rows carry nulls rather than being omitted, so
// "we did not measure" stays distinguishable from "it was free".
function recordUsage(phase, u, wallMs) {
  const row = {
    at: new Date().toISOString(), agent, phase,
    plan: _runState.plan || null, pass: _runState.pass || null,
    input: u?.input ?? null, output: u?.output ?? null,
    cacheRead: u?.cacheRead ?? null, cacheWrite: u?.cacheWrite ?? null,
    costUsd: u?.costUsd ?? null,
    wallMs, agentMs: u?.durationMs ?? null,
  };
  try {
    appendFileSync(path.join(projectRoot, 'plans', 'goal-run-usage.jsonl'),
      JSON.stringify(row) + '\n');
  } catch { /* a ledger write must never break the run */ }
}
const n = (v) => (v == null ? '?' : v.toLocaleString());
function usageBrief(u) {
  if (!u) return '';
  const cost = u.costUsd != null ? `, $${u.costUsd.toFixed(4)}` : '';
  return ` · in ${n(u.input)} out ${n(u.output)} cached ${n(u.cacheRead)}${cost}`;
}

async function agentCall(phase, promptText, opts = {}) {
  if (simulate) return simCall(phase, promptText);
  const full = `${promptText}\n\n----- HOW TO REPLY -----\n`
    + `Do the work described above by running the MDE command(s) it names (read the command `
    + `profile under .mde/method/commands/, edit files, run scripts). Then end with EXACTLY `
    + `one line:\nVERDICT: <token>`;
  const inv = buildInv(agent, agentBin, full, model ? { ...opts, model } : opts);
  loop(`${phase} → ${agent}`);
  // Show the PROMPT being sent (the prose for this phase), so the display makes visible what
  // the loop is asking the agent to do — same readability the simulator writes to plans/.sim/.
  echoPrompt(phase, promptText);
  const started = Date.now();
  const { out, usage } = await streamAgentShared(inv, { cwd: projectRoot, env: agentEnv(), C, prefix: 'agent' });
  recordUsage(phase, usage, Date.now() - started);
  loop(`${phase} done (${((Date.now() - started) / 1000).toFixed(0)}s${usageBrief(usage)})`);
  if (LIMIT_RE.test(out)) { console.error('[limit] usage limit — pausing.'); process.exit(4); }
  _lastAgentOut = out;
  return parseVerdictShared(out, KNOWN) || 'blocked';
}

// ---- simulator: record the prompt + fake the file effects ------------------
let _simStep = 0;
const _scenario = simulate && scenarioFile ? loadScenario(scenarioFile) : null;
function loadScenario(f) {
  try { return JSON.parse(readText(path.resolve(f))); } catch { return null; }
}
function simCall(phase, promptText) {
  _simStep++;
  // 1. record the prompt so it is READABLE (the whole point).
  writeText(path.join(projectRoot, 'plans', '.sim', `${String(_simStep).padStart(2, '0')}-${phase}.prompt.txt`), promptText);
  loop(`  [sim] ${phase} — prompt recorded to plans/.sim/`);
  // 2. scripted effect + verdict (scenario overrides the defaults).
  const step = _scenario?.steps?.[_simStep - 1];
  const eff = step?.effect || {};
  if (phase === 'start') {
    const slug = eff.slug || simSlug();
    const id = simNextPlanId(slug);
    simWritePlan(id, eff.scope || _pendingScope || 'simulated plan', 'draft');
    simSetActive(id);
    _simPlan = id;
    return step?.verdict || 'ok';
  }
  if (phase === 'evaluate') { simSetLifecycle(_simPlan, 'evaluated'); return step?.verdict || 'evaluated'; }
  if (phase === 'go') {
    simSetLifecycle(_simPlan, 'executed');
    writeRecommendation(step?.recommendation ?? simDefaultNextRecommendation(), "[sim] ");
    return step?.verdict || 'done';
  }
  if (phase === 'decide') { writeRecommendation(step?.recommendation ?? simDefaultNextRecommendation(), "[sim] "); return step?.verdict || 'ok'; }
  if (phase === 'resume') { simSetLifecycle(_simPlan || activePlan(), 'executed'); return step?.verdict || 'ok'; }
  if (phase === 'review') { return step?.verdict || 'passed'; }
  return 'ok';
}
let _simPlan = null;
let _pendingScope = null;
const simSlug = () => (!hasSpecs() ? 'conduct-business-analysis'
  : !existsSync(path.join(projectRoot, 'specs', 'design')) ? 'produce-application-design'
  : `build-slice-${Date.now() % 1000}`);
function simNextPlanId(slug) {
  const nums = ls(path.join(projectRoot, 'plans')).filter(isPlanId).map((d) => Number(d.slice(0, 3)));
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  return `${String(n).padStart(3, '0')}-${slug}`;
}
function simWritePlan(id, scope, lifecycle) {
  const dir = path.join(projectRoot, 'plans', id);
  // Mark this as a SIMULATOR-created plan so the startup guard can tell fake plans from real
  // ones (a real `mde start` never writes this file). Lets a dry-run re-run over its own prior
  // sim plans, while refusing to run against a project that holds real work.
  writeText(path.join(dir, '.sim-plan'), 'created by --simulate; not real work\n');
  writeText(path.join(dir, 'scope.md'), `---\nplan: ${id}\n---\n\n# Plan Scope\n\n${scope}\n`);
  writeText(path.join(dir, 'status.md'), `---\nplan: ${id}\n---\n\n# Status\n\nlifecycle:      ${lifecycle}\nrecommended-next: not set until go\n`);
  // a fake spec so hasSpecs() advances the BA→design→build sequence in sim.
  if (/business-analysis/.test(id)) writeText(path.join(projectRoot, 'specs', 'business', 'business-overview.md'), '# Business Overview (sim)\n');
  if (/application-design/.test(id)) writeText(path.join(projectRoot, 'specs', 'design', 'architecture.md'), '# Architecture (sim)\n');
  loop(`  [sim] created fake plan ${id} (lifecycle: ${lifecycle})`);
}
function simSetLifecycle(id, lc) {
  if (!id) return;
  const f = path.join(projectRoot, 'plans', id, 'status.md');
  writeText(f, readText(f).replace(/lifecycle:\s*[a-z-]+/i, `lifecycle:      ${lc}`));
  loop(`  [sim] ${id} → ${lc}`);
}
function simSetActive(id) { writeText(path.join(projectRoot, 'plans', 'active-plan.md'), `active-plan: ${id}\n`); }
function writeRecommendation(rec, tag = '') {
  const f = goalPath();
  writeText(f, setSectionBody(readText(f), 'Recommended next', rec));
  loop(`  ${tag}goal.md ## Recommended next → "${rec}"`);
}
function simDefaultNextRecommendation() {
  if (!hasSpecs()) return 'Conduct business analysis for the application.';
  if (!existsSync(path.join(projectRoot, 'specs', 'design'))) return 'Produce the application design.';
  const built = ls(path.join(projectRoot, 'plans')).filter((d) => /build-slice/.test(d)).length;
  if (built < 2) return `Build capability slice ${built + 1}.`;
  return 'Goal is met — the application is complete.';
}

// ---- TRIGGER 1: START precheck ---------------------------------------------
function startPrecheck() {
  if (!existsSync(goalPath())) { loop('no plans/goal.md — nothing to run.'); return false; }
  const g = readGoal();
  if (!g.objective) { loop('goal objective is unset — set your goal first.'); return false; }
  // Approval: trust --setup-ready (the WB already gated setup + APPROVED: yes) OR a criteria
  // field written into goal.md. Only block when NEITHER is present (and not a dry-run) — a CLI
  // launch without the WB gate still requires the goal to be explicitly approved.
  if (!setupReady && !g.criteria && !simulate) {
    loop('goal not approved — approve it in the Workbench (or set `criteria:` in plans/goal.md), then re-run.');
    return false;
  }
  return true;
}

// ---- dependency gate (per plan, before the build pass) ----------------------
// Runs check-plan-deps.mjs for the plan about to be worked: the targets it declares
// (`## Loaded Targets`) must have their `requires:`/`inputs:` met, the runtimes the
// RECORDED STACK implies must be on PATH, and declared packages must be installed.
// Blocking findings stop the loop with the fix list; advisory ones are printed only.
// Never blocks in --simulate (no real environment to probe) and never blocks on its
// own failure — a broken gate must not wedge the loop.
function depGate(planSlug) {
  if (simulate) return true;
  const script = path.join(projectRoot, '.mde', 'goal-loop', 'check-plan-deps.mjs');
  if (!existsSync(script)) return true;                 // older method package — no gate
  let out = '';
  let code = 0;
  try {
    out = execFileSync(process.execPath, [script, projectRoot, '--json'],
      { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    out = String(e.stdout || '');
    code = e.status ?? 1;
    if (!out.trim()) { loop(`dep-gate: could not run (${String(e.message).split('\n')[0]}) — continuing`); return true; }
  }
  let r;
  try { r = JSON.parse(out); } catch { loop('dep-gate: unreadable output — continuing'); return true; }
  for (const w of r.warns || []) loop(`dep-gate warn · ${w.area}/${w.item}: ${w.detail}`);
  if (!(r.blocks || []).length) {
    loop(`dep-gate: ok (${(r.targets || []).length} target(s) checked)`);
    return true;
  }
  loop(`dep-gate: ${r.blocks.length} unmet dependency(ies) for ${planSlug} — not starting the build:`);
  for (const b of r.blocks) loop(`  ✗ ${b.area}/${b.item}: ${b.detail}`);
  for (const b of r.blocks) loop(`    fix: ${b.fix}`);
  return false;
}

// ---- the loop --------------------------------------------------------------
async function run() {
  console.log(`goal-loop · ${simulate ? 'SIMULATE' : `LIVE (${agent})`} · ${rel(projectRoot)}`);
  if (!startPrecheck()) { writeStatus('idle'); return 0; }

  for (let pass = 1; pass <= maxPasses; pass++) {
    // Graceful pause check FIRST — before the pass banner, so a paused loop does not print
    // "══ pass N ══" and look like it is still running. WB writes plans/goal-run.pause; the
    // loop exits cleanly and only resumes once that file is removed and it is re-run.
    if (existsSync(path.join(projectRoot, 'plans', 'goal-run.pause'))) {
      loop('paused — remove plans/goal-run.pause and re-run to continue.');
      writeStatus('paused', { reason: 'paused by user' });
      return 0;
    }

    console.log('');
    loop(`══ pass ${pass}/${maxPasses} ══`);
    _runState = { mode: _runState.mode, pass, plan: null, phase: null };

    // A. RESOLVE
    const active = activePlan();
    const lc = active ? planLifecycle(active) : '';
    _runState.plan = active;

    // D (continue) — an unfinished active plan takes priority over deciding a new one.
    if (active && UNFINISHED.includes(lc)) {
      if (!depGate(active)) return pauseLoop(`plan ${active} has unmet dependencies`);
      const done = await continuePlan(active, lc);
      if (done === 'blocked') return pauseLoop(`plan ${active} needs user input`);
      continue;
    }

    // B. DECIDE — read the recommendation; agent fallback only if unclear.
    const g = readGoal();
    let scope = g.recommendation;
    if (saysGoalMet(scope)) { if (await endCheck()) return 0; else continue; }
    if (!scope) {
      if (!hasAnyPlan() && !hasSpecs()) {
        scope = 'Conduct business analysis for the application from its source inputs.';
        loop(`decide: fresh project → first plan is business analysis (no agent).`);
      } else {
        loop('decide: recommendation unclear — asking the agent for the next single plan.');
        _runState.phase = 'decide'; writeStatus('running');
        const v = await agentCall('decide', prompt('decide'));
        if (v === 'goal-met') { if (await endCheck()) return 0; else continue; }
        if (v === 'blocked') return pauseLoop('planning needs a user input');
        scope = readGoal().recommendation;
        // Salvage: the agent said `ok` (it decided) but did not write the recommendation into
        // goal.md — recover the scope from its reply and persist it, rather than losing a good
        // decision to a file-write miss.
        if (!scope) {
          const salvaged = scopeFromReply(_lastAgentOut);
          if (salvaged) {
            loop(`decide: recommendation not in goal.md — salvaged from reply: "${salvaged}"`);
            writeRecommendation(salvaged);   // writes goal.md ## Recommended next
            scope = salvaged;
          }
        }
        if (!scope) { loop('decide produced no recommendation — pausing.'); return pauseLoop('no next plan decided'); }
      }
    }

    // C. START — create the plan (never build).
    _pendingScope = scope;
    _runState.phase = 'start'; writeStatus('running');
    const started = await agentCall('start', prompt('start', { scope }));
    if (started === 'blocked') return pauseLoop('start needs a user input');

    // D. CONTINUE the plan we just started.
    const newActive = activePlan();
    if (newActive) {
      // Dependency gate — between START (the plan now declares its Loaded Targets) and
      // CONTINUE (which spends the expensive build pass). A precondition that is knowable
      // now should stop the loop now: a plan whose runtime/database/packages are missing
      // fails deep inside evaluate, after a full pass, with a blocker the user could have
      // fixed in seconds. Advisory findings are printed and do not stop the loop.
      if (!depGate(newActive)) return pauseLoop(`plan ${newActive} has unmet dependencies`);
      const d = await continuePlan(newActive, planLifecycle(newActive));
      if (d === 'blocked') return pauseLoop(`plan ${newActive} needs user input`);
    }
  }
  loop(`hit max-passes (${maxPasses}) — stopping.`);
  writeStatus('idle', { reason: 'max passes' });
  return 5;
}

// D. CONTINUE — drive an unfinished plan: D1 evaluate → D2 go.
async function continuePlan(id, lc) {
  _runState.plan = id;
  // Recover a stuck/partial plan via resume; otherwise the normal evaluate→go.
  if (lc === 'partially-executed' || lc === 'blocked') {
    _runState.phase = 'resume'; writeStatus('running');
    const v = await agentCall('resume', prompt('resume', { plan: id, lifecycle: lc }));
    return v === 'blocked' ? 'blocked' : 'ok';
  }
  if (lc === 'draft') {
    _runState.phase = 'evaluate'; writeStatus('running');
    const v = await agentCall('evaluate', prompt('evaluate'));   // D1 (owns verify/audit/fix)
    if (v === 'blocked' || v === 'failed') return 'blocked';
  }
  if (planLifecycle(id) === 'evaluated') {
    _runState.phase = 'go'; writeStatus('running');
    const v = await agentCall('go', prompt('go'));               // D2
    if (v === 'blocked') return 'blocked';
  }
  return 'ok';
}

// TRIGGER 3: END check — review the app against THIS goal.
async function endCheck() {
  loop('end-check: goal appears met — reviewing the app against goal.md.');
  _runState.phase = 'review'; writeStatus('running');
  const v = await agentCall('review', prompt('review'));
  if (v === 'passed') {
    loop('END: goal met and app review passed — awaiting human close.');
    writeStatus('done', { reason: 'goal met — review passed' });
    return true;
  }
  loop('end-check: review found open items — they become the next work.');
  return false;   // open items → back into the loop (recommendation was written by review)
}

function pauseLoop(why) {
  console.log(`\n[paused] ${why}`);
  writeStatus('blocked', { reason: why });
  return 0;
}

run().then((c) => process.exit(c ?? 0)).catch((e) => { console.error(e); process.exit(2); });
