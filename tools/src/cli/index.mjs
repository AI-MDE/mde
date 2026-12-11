#!/usr/bin/env node
// MDE product CLI: initialize an initiative or launch its Workbench.
// The installed distribution provides the MDE engine, Docs, and the canonical Method copied into new applications.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import {
  createApp, listStackPresets, listStrategyPresets, listArchitecturePresets, detectGit, suggestedGoals, suggestedGoalResults, STRATEGY_FOR_RIGOR,
} from './app-scaffold.mjs';
import { updateApp, UPDATE_AI_PROMPT } from './update-app.mjs';
import { methodVersion } from './method-baseline.mjs';
import { renderDiagrams } from './render-diagrams.mjs';
import { generateAuthorization } from './authorization.mjs';
import { runFeatureChecks, renderChecks } from './feature-checks.mjs';
import { migrateFeatures } from './migrate-features.mjs';
import { verify } from './verify.mjs';
import { runProbe, writeProbeReport } from './probe.mjs';
import { methodChanges } from './changelog.mjs';
import { BuildCost } from './build-cost.ts';
import { Preparer } from './prepare.ts';
import { AppChecker } from './check-app/AppChecker.ts';
import { PageCatalogFile } from './page-catalog.ts';

import { packageRoot, workbenchRoot, resolveMdeDirectory, knowledgeRoot, sourceMethodDir } from '../paths.mjs';
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRAMEWORK_DIR = packageRoot;          // framework/
const WORKBENCH_MAIN = path.join(workbenchRoot, 'src', 'server', fs.existsSync(path.join(workbenchRoot, 'src', 'server', 'main.js')) ? 'main.js' : 'main.ts');

function log(m) { console.log(m); }
function isFile(p) { try { return fs.statSync(p).isFile(); } catch { return false; } }

function cliVersion() {
  try { return JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8')).version || 'unknown'; }
  catch { return 'unknown'; }
}

// The real, resolved location this CLI is running from — `mde` is normally reached through a
// global npm link (a symlink/junction), so a plain `path.dirname` here would print the link's
// own path, not where the code actually lives. This is exactly the distinction that made the
// previous global `mde` install (silently pointing at a different, unrelated repo) hard to
// notice — `--version` printing it makes that mistake visible immediately.
function installPath() {
  try { return fs.realpathSync(FRAMEWORK_DIR); } catch { return FRAMEWORK_DIR; }
}

// The file actually run: the `mde` command resolved through any link (a global install's, npx's cache).
function execPath() {
  try { return fs.realpathSync(process.argv[1]); } catch { return process.argv[1]; }
}

// Both versions: the tools (this CLI and Workbench, from package.json) and the Method it installs
// and updates applications to (method/VERSION.md), which move independently.
function versionLine() {
  let method = null;
  try { method = methodVersion(path.join(resolveMdeDirectory(FRAMEWORK_DIR), 'method')); } catch { /* no Method found */ }
  return `mde ${cliVersion()}, method ${method ?? 'unknown'} (${installPath()})`;
}

// --- interactive prompting --------------------------------------------------------------------
// A single readline interface shared by every prompt in one init run, driven by our own
// queue over its 'line' event rather than repeated rl.question() calls.
//
// Two real, verified-here bugs ruled out simpler approaches:
//  1. A raw synchronous fs.readSync(0, ...) on fd 0 (an earlier version's technique, matching
//     the prior mde-cli) throws on a real Windows console handle outside a pipe/file redirect;
//     a naive try/catch silently swallowed that and returned "no answer", so the picker fell
//     back to "none selected" with no error at all — the prompt was shown, the person picked an
//     option, but init recorded nothing.
//  2. Switching to rl.question() fixes a SINGLE prompt, but calling it a SECOND time on either
//     a fresh or a reused interface hangs forever on piped/redirected stdin (confirmed on both
//     Git Bash and a real Windows PowerShell pipe): readline eagerly drains and emits every
//     buffered line as 'line' events as soon as the stream has data, not lazily one per
//     question() call — by the time the second question() runs, the underlying stream has
//     already hit EOF with nothing left for it to ever receive, so it never resolves.
// Consuming 'line' ourselves and matching answers to whichever question is pending avoids both:
// no line is ever lost between prompts, and it works the same over a pipe, a redirected file,
// or a real interactive TTY (where lines simply arrive one at a time as the person types).
// _queue buffers lines that arrive before anything is waiting for them: a piped/redirected
// (non-TTY) stdin has no backpressure, so readline drains and emits every already-buffered line
// as soon as the interface is created — e.g. two answers piped in as "0\n0\n" both fire their
// 'line' event before a second promptAsync() call ever runs to claim one. Buffering makes the
// order of "line arrives" vs. "promptAsync() asks for one" not matter, matching how a real
// interactive TTY naturally behaves (one line typed, consumed, then the next prompt shown).
let _rl = null;
let _queue = [];
let _pending = null; // the resolve() for the question currently awaiting an answer, or null
let _closed = false;
function rl() {
  if (_rl) return _rl;
  _rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  _rl.on('line', (line) => {
    if (_pending) { const resolve = _pending; _pending = null; resolve(line); }
    else _queue.push(line);
  });
  // stdin ended (piped input ran out, or a real TTY sent Ctrl-D/Ctrl-Z) — resolve whatever is
  // still waiting as an empty answer rather than hanging forever; remember it for later prompts too.
  _rl.on('close', () => { _closed = true; if (_pending) { const resolve = _pending; _pending = null; resolve(''); } });
  return _rl;
}
async function promptAsync(question) {
  const iface = rl();
  if (_queue.length) return _queue.shift().trim(); // an earlier line was already buffered for us
  if (_closed) return ''; // stdin already ended before this question was even asked
  iface.setPrompt(question);
  iface.prompt();
  const answer = await new Promise((resolve) => { _pending = (line) => resolve(line); });
  return answer.trim();
}
function closePrompts() { if (_rl) { _rl.close(); _rl = null; } }

async function pickFromCatalog(kind, dirLabel, presets, requested, nonInteractive, decideLaterLabel, suggestedId = null) {
  if (requested) {
    const found = presets.find((p) => p.id === requested);
    if (!found) {
      process.stderr.write(`ERROR: unknown --${kind} "${requested}". Available: ${presets.map((p) => p.id).join(', ') || '(none found)'}\n`);
      return { ok: false, value: null };
    }
    return { ok: true, value: found };
  }
  if (nonInteractive || !presets.length) return { ok: true, value: presets.find((p) => p.default) || null };
  process.stdout.write(`\nSelect a ${kind} (per ${dirLabel}):\n`);
  // A Strategy by its name (Streamlined, Guided; its id is prototype, guided); an architecture or a stack by its id.
  presets.forEach((p, i) => process.stdout.write(`  ${i + 1}. ${kind === 'strategy' ? p.title || p.id : p.id}${p.default ? ' (recommended)' : ''}${p.description ? ` — ${p.description}` : ''}\n`));
  process.stdout.write(`  0. ${decideLaterLabel}\n`);
  const suggestedIndex = suggestedId ? presets.findIndex((p) => p.id === suggestedId) : -1;
  const defaultChoice = suggestedIndex >= 0 ? suggestedIndex + 1 : presets.length === 1 ? 1 : (presets.findIndex((p) => p.default) + 1 || 0);
  const answer = await promptAsync(`\nSelection [${defaultChoice}]: `);
  // An empty answer confirms this catalog's default preset when one exists (a single-preset
  // catalog's only entry, or a preset explicitly marked default: true) rather than "decide
  // later" — pressing Enter on a recommended choice means "yes, that one."
  if (!answer) return { ok: true, value: defaultChoice > 0 ? presets[defaultChoice - 1] : null };
  const n = Number.parseInt(answer, 10);
  if (n === 0 || Number.isNaN(n)) return { ok: true, value: null };
  return { ok: true, value: presets[n - 1] || null };
}

// --- init ----------------------------------------------------------------------------

async function promptRequirements(nonInteractive) {
  if (nonInteractive) return '';
  process.stdout.write('\nRequirements statement (what do you want to build? one or two sentences; Enter to skip):\n> ');
  return promptAsync('');
}

async function promptGoal(name, nonInteractive) {
  if (nonInteractive) return '';
  const offered = suggestedGoalResults(name);
  const suggestions = offered.map((g) => g.text);
  process.stdout.write('\nGoal — suggested:\n');
  offered.forEach((g, i) => process.stdout.write(`  ${i + 1}. ${g.label}: ${g.text}\n`));
  process.stdout.write(`  0. Custom (type your own)\n\nSelection [1]: `);
  const answer = await promptAsync('');
  const n = Number.parseInt(answer, 10);
  if (!answer) return suggestions[0];
  if (n === 0) return promptAsync('Goal: ');
  return suggestions[n - 1] || suggestions[0];
}

// Git step: mirrors detectGit()'s findings back as the pre-selected default, matching the
// Workbench wizard's own radio pre-selection — an existing repo defaults to "use existing,"
// no repo defaults to "initialize new."
async function promptGitOptions(project, nonInteractive) {
  const detected = detectGit(project);
  if (!detected.gitAvailable) return { mode: 'none' };
  if (nonInteractive) return { mode: detected.insideRepo ? 'existing' : 'init', branch: detected.insideRepo ? undefined : 'main', commit: true };
  const defaultMode = detected.insideRepo ? '1' : '2';
  const existing = detected.insideRepo ? ` (current branch: ${detected.currentBranch || '?'})`
    : detected.enclosingRepo ? ` (the enclosing repository at ${detected.enclosingRepo}, branch ${detected.currentBranch || '?'}; its history would hold this project's)`
    : ' (none found here)';
  process.stdout.write(`\nGit:\n  1. Use existing repository${existing}\n  2. Initialize new repository${detected.enclosingRepo ? ' for this project (recommended)' : ''}\n  3. Do not configure git\n\nSelection [${defaultMode}]: `);
  const choice = (await promptAsync('')) || defaultMode;
  if (choice === '3') return { mode: 'none' };
  if (choice === '2') {
    const branch = (await promptAsync('Initial branch name [main]: ')) || 'main';
    const commit = ((await promptAsync('Commit initial MDE setup? [Y/n]: ')) || 'y').toLowerCase() !== 'n';
    return { mode: 'init', branch, commit };
  }
  // "1" (use existing) — only meaningful if a repo actually exists; fall back to init otherwise.
  if (!detected.insideRepo && !detected.enclosingRepo) return { mode: 'init', branch: 'main', commit: true };
  const branch = await promptAsync(`Branch [${detected.currentBranch || 'current'}] (Enter to keep, or type a new branch name to create): `);
  const commit = ((await promptAsync('Commit initial MDE setup? [Y/n]: ')) || 'y').toLowerCase() !== 'n';
  return { mode: 'existing', branch: branch || undefined, commit };
}

// The application's folder: the one named, else one for --name under the current folder, else asked for. Never the
// current folder by default: `mde init` with nothing named once turned whatever folder it ran in into an application.
export async function initTarget(opts) {
  const safe = (n) => n.trim().replace(/[<>:"|?*\x00-\x1f]/g, '-');
  if (opts.project) return { project: path.resolve(opts.project), name: opts.name?.trim() || null };
  if (opts.name?.trim()) return { project: path.resolve(process.cwd(), safe(opts.name)), name: opts.name.trim() };
  if (opts.nonInteractive) return { error: 'Name the application: mde init <folder>, or mde init --name <name> (a folder of that name under the current folder).' };
  for (;;) {
    const answer = (await promptAsync('Application name or folder: ')).trim();
    if (!answer) continue;
    // a path is used as given; a bare name is a new folder under the current one
    const isPath = path.isAbsolute(answer) || /[\\/]/.test(answer) || answer.startsWith('.');
    return isPath ? { project: path.resolve(answer), name: null } : { project: path.resolve(process.cwd(), safe(answer)), name: answer };
  }
}

async function cmdInitApp(opts) {
  // First, which mde this is and where it runs from (a global install, a checkout, npx's cache), so a stale or
  // unexpected one is seen before it writes anything.
  log(versionLine());
  log(`  running ${execPath()}`);
  const target = await initTarget(opts);
  if (target.error) { process.stderr.write(`${target.error}\n`); closePrompts(); return 2; }
  const project = target.project;
  const name = target.name || path.basename(project);
  log(`Application: ${name} (${project})`);
  const stacks = listStackPresets(FRAMEWORK_DIR);
  const strategies = listStrategyPresets(FRAMEWORK_DIR);
  const architectures = listArchitecturePresets(FRAMEWORK_DIR);

  let requirements = '', goal = '', stack = null, strategy = null, architecture = null, gitOptions = { mode: 'none' };
  try {
    requirements = await promptRequirements(opts.nonInteractive);
    goal = await promptGoal(name, opts.nonInteractive);

    if (goal && !opts.nonInteractive) process.stdout.write(`\nFor the goal '${goal}'`);
    const strategyResult = await pickFromCatalog('strategy', 'mde/method/strategy/', strategies, STRATEGY_FOR_RIGOR[opts.strategy] || opts.strategy, opts.nonInteractive, 'Decide later (no Strategy chosen yet)', /^prototype\b/i.test(goal) ? 'prototype' : null);
    if (!strategyResult.ok) return 1;
    strategy = strategyResult.value;

    const architectureResult = await pickFromCatalog('architecture', 'mde/method/architecture/', architectures, opts.architecture, opts.nonInteractive, 'Decide later');
    if (!architectureResult.ok) return 1;
    architecture = architectureResult.value;

    // An architecture that names its stacks (mdex-application: the MDE runtime, on JSON files or PostgreSQL) chooses
    // among them only: one is taken without asking, several are the only ones offered (the first the default).
    if (architecture?.stacks?.length) {
      const allowed = architecture.stacks.map((id) => stacks.find((s) => s.id === id)).filter(Boolean);
      const absent = architecture.stacks.filter((id) => !stacks.some((s) => s.id === id));
      if (absent.length) { process.stderr.write(`The ${architecture.id} architecture names the ${absent.join(", ")} stack(s), which aren't installed.\n`); return 1; }
      if (opts.stack && !architecture.stacks.includes(opts.stack)) { process.stderr.write(`The ${architecture.id} architecture runs on ${architecture.stacks.join(" or ")}, not ${opts.stack}: leave --stack out, or choose another architecture.\n`); return 1; }
      if (allowed.length === 1) { stack = allowed[0]; log(`Stack: ${stack.id}, chosen by the ${architecture.id} architecture`); }
      else {
        const choices = allowed.map((s, i) => ({ ...s, default: i === 0 }));
        const stackResult = await pickFromCatalog('stack', `the ${architecture.id} architecture's stacks`, choices, opts.stack, opts.nonInteractive, `${choices[0].id} (the default)`);
        if (!stackResult.ok) return 1;
        stack = stackResult.value ?? choices[0];
      }
    } else {
      const stackResult = await pickFromCatalog('stack', 'mde/method/stacks/', stacks, opts.stack, opts.nonInteractive, 'Decide later');
      if (!stackResult.ok) return 1;
      stack = stackResult.value;
    }

    gitOptions = await promptGitOptions(project, opts.nonInteractive);
  } finally {
    closePrompts();
  }

  const result = createApp({ project, frameworkDir: FRAMEWORK_DIR, name, requirements, goal, strategy, architecture, stack, gitOptions });
  if (!result.ok) {
    process.stderr.write(`${result.error}\nRefusing to overwrite an existing app. Delete it first if you really want to reinitialize.\n`);
    return 1;
  }

  // What was made, in a few lines; then what to tell the agent, and the Workbench, if wanted (afterInit).
  log('');
  log(`Created ${name}: ${result.created.length} files in ${project}`);
  const goalFile = fs.readFileSync(path.join(project, 'work', 'goal.md'), 'utf8');
  const goalResult = goalFile.match(/^result:\s*(\S+)/m)?.[1];
  const goalText = goalFile.split(/^# Goal\s*$/m)[1]?.trim().split(/\r?\n/)[0] || goal;
  log(`  Goal: ${goalText || '(none written yet)'}${goalResult ? ` (result: ${goalResult})` : ''}`);
  log(`  ${[architecture && `Architecture: ${architecture.id}`, stack && `Stack: ${stack.id}`, `Strategy: ${strategy ? strategy.title || strategy.id : 'not chosen yet (the agent will ask)'}`].filter(Boolean).join(' · ')}`);
  if (result.freshRepo || result.committed) log(`  Git: ${result.freshRepo ? `new repository (${result.branchCreated})` : result.branchCreated ? `branch ${result.branchCreated}` : 'existing repository'}${result.committed ? ', first commit made' : ''}`);
  return afterInit({ project, nonInteractive: opts.nonInteractive });
}

// After `mde init`: the one folder change to make (a program can't change its terminal's folder), what to say to the
// agent, and the Workbench on the new application, when wanted: opened in the one already running, or started.
async function afterInit({ project, nonInteractive }) {
  const here = path.relative(process.cwd(), project) || '.';
  const cd = here === '.' ? null : `cd ${/\s/.test(here) ? JSON.stringify(here) : here}`;
  log('');
  log('Next:');
  if (cd) log(`  ${cd}`);
  log('  Open your AI agent (Claude Code, Codex, ...) in that folder and say:');
  log('      mde go');
  log('  It reads the Goal, works toward it, and stops when it is reached. Say `mde proceed` instead to approve each step.');
  if (nonInteractive) { log(`  The Workbench: mde workbench ${JSON.stringify(project)}`); return 0; }
  const answer = (await promptAsync('\nOpen the Workbench now? [Y/n] ')).toLowerCase();
  closePrompts();
  if (answer.startsWith('n')) { log(`  Later: mde workbench ${JSON.stringify(project)}`); return 0; }
  const port = Number(process.env.MDE_WORKBENCH_PORT || 3091);
  const url = `http://localhost:${port}/?folder=${encodeURIComponent(project.replace(/\\/g, '/'))}`;
  // A Workbench already running here serves several projects: open the new one in it.
  if (await workbenchAnswers(port)) {
    await fetch(`http://127.0.0.1:${port}/picker/open`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ path: project }) }).catch(() => null);
    log(`Opening it in the Workbench already running on port ${port}: ${url}`);
    openInBrowser(url);
    return 0;
  }
  const code = await cmdStartWorkbench({ project, port: String(port) });
  log(`Opening ${url} (Ctrl+C stops the Workbench)`);
  openInBrowser(url);
  return code;
}

/** Whether an MDE Workbench answers on this port (its project picker). */
async function workbenchAnswers(port) {
  try { const r = await fetch(`http://127.0.0.1:${port}/picker/projects`, { signal: AbortSignal.timeout(1500) }); return r.ok && Array.isArray((await r.json()).projects); }
  catch { return false; }
}

/** Opens a page in the person's default browser (they asked to, at the prompt). */
function openInBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: process.platform === 'win32' }).unref(); }
  catch { log(`Open ${url} in your browser.`); }
}

// --- update-app ----------------------------------------------------------------------

function cmdUpdateApp(opts) {
  const project = path.resolve(opts.project || process.cwd());
  const result = updateApp({ project, frameworkDir: FRAMEWORK_DIR, dryRun: opts.dryRun, commit: !opts.noCommit, allowDowngrade: opts.allowDowngrade, sourceMethodDir });
  if (!result.ok) { process.stderr.write(`ERROR: ${result.error}\n`); return result.code; }

  const { plan, layout } = result;
  const say = (past, would) => (result.dryRun ? `Would ${would}` : past);
  log(`${result.dryRun ? 'Checking' : 'Updating'} MDE in: ${project}`);
  log(`  MDE method: ${result.from} -> ${result.to}${result.versionChanged ? '' : ' (same version)'}`);
  if (result.excluded?.length) log(`  not synced for now: ${result.excluded.map((p) => `${result.methodRel}/${p}`).join(', ')} (left as they are in this application)`);
  if (!result.baselineKnown) log('  note: this application has no Method baseline (it predates update-app), so changed files cannot be attributed; they are kept and listed for review.');
  if (result.retiredCommands?.length) log(`  ${result.dryRun ? 'would remove' : 'removed'} the old slash-command files (commands are text now: say \`mde verify\` to the agent): ${result.retiredCommands.join(', ')}`);
  log('');

  const listed = (items, label) => { if (items.length) { log(`  ${label} (${items.length})`); for (const f of items.slice(0, 12)) log(`    ${result.methodRel}/${f}`); if (items.length > 12) log(`    … and ${items.length - 12} more`); } };
  listed(plan.updated, say('updated from upstream', 'update from upstream'));
  listed(plan.added, say('added', 'add'));
  if (plan.retired?.length) {
    log(`  ${say('removed', 'remove')}, no longer shipped by MDE and unchanged here (${plan.retired.length})`);
    const folders = [...new Set(plan.retired.map((rel) => rel.split('/').slice(0, rel.startsWith('targets/') ? 2 : 1).join('/') + '/'))];
    for (const folder of folders) log(`    ${result.methodRel}/${folder} (${plan.retired.filter((rel) => rel.startsWith(folder)).length} files)`);
  }
  if (plan.moved.length) {
    log(`  ${say('moved', 'move')} (${plan.moved.length})`);
    for (const m of plan.moved.slice(0, 12)) log(`    ${result.methodRel}/${m.from} -> ${m.to}`);
    if (plan.moved.length > 12) log(`    … and ${plan.moved.length - 12} more`);
  }
  const verbs = { migrate: ['migrated', 'migrate'], create: ['created', 'create'], update: ['updated', 'update'] };
  for (const action of layout) log(`  ${say(...(verbs[action.kind] || verbs.create))}  ${action.path}${action.from ? `  (from ${action.from})` : ''}${action.note ? `  (${action.note})` : ''}`);
  if (layout.length) log('');
  if (!plan.updated.length && !plan.added.length && !layout.length && !result.versionChanged) log('  Already up to date.');

  const review = [
    [plan.movedChanged.map((m) => `${m.from} -> ${m.to}`), 'moved by MDE but changed here — yours left at the old path, merge into the new one'],
    [plan.conflicts, 'changed here AND upstream — kept yours, upstream\'s version saved for review'],
    [plan.unknownBaseline, 'differ from upstream, origin unknown — kept yours, upstream\'s version saved for review'],
    [plan.localOnly, 'changed only in this application — kept'],
    [plan.removedUpstream, 'no longer shipped by MDE, but changed here — left in place'],
    [plan.removedLocally, 'deleted here — not restored'],
    [plan.restored, 'deleted here but changed by MDE since — new version restored'],
  ];
  if (review.some(([items]) => items.length)) {
    log('');
    log('  Needs your attention:');
    for (const [items, label] of review) listed(items, label);
  }
  if (result.reportPath) { log(''); log(`  Report: ${result.reportPath}`); }
  if (!result.dryRun) {
    if (result.committed) log('  git commit: MDE method update (only the files above)');
    else if (result.commitNote && result.commitNote !== 'nothing to commit') log(`  not committed: ${result.commitNote}`);
  }
  // What changed in the Method, entry by entry: what the agent reads next, instead of the whole CHANGELOG.
  if (result.versionChanged && !result.dryRun) {
    let manifest = {};
    try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
    const upto = methodChanges({ project, manifest, since: result.from }).entries;
    if (upto.length) {
      log('');
      log(`  What changed in the Method, ${result.from} -> ${result.to} (method/CHANGELOG.md, ${upto.length} entr${upto.length === 1 ? 'y' : 'ies'}):`);
      log('');
      for (const e of upto) { log(e.text); log(''); }
    }
  }
  if (result.changed || result.reportPath) {
    log('');
    log(result.dryRun ? '  Run without --dry-run to apply.' : `  Next: say \`${UPDATE_AI_PROMPT}\` to your AI agent. It merges what is listed above, reads what changed in the Method, and brings the application in line.`);
  }
  return 0;
}

// --- the agent's commands ----------------------------------------------------------------

// `mde proceed`, `mde go`, `mde audit`, `mde review`, `mde release` are said to the agent, which
// carries them out from the Method's page (method/commands/<name>.md); no tool runs them. An agent
// that runs one in a shell is told so, and where to read it, rather than that it is unknown.
function cmdAgentCommand(opts) {
  const page = `method/commands/${opts.command}.md`;
  log(`\`mde ${opts.command}\` is a command to the AI agent, not to this CLI: no tool runs it.`);
  log(`Agent: carry it out yourself, as ${page} in this application says (the bootstrap, method/bootstrap.md, lists the commands).`);
  log('Only `mde verify` and `mde update` are also tools, which you run.');
  return 0;
}

// --- changes ---------------------------------------------------------------------------

function cmdChanges(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
  const r = methodChanges({ project, manifest, since: opts.since || null });
  if (r.error) { process.stderr.write(`ERROR: ${r.error}
`); return 2; }
  if (!r.since) log('No reconciled version recorded (work/current/status.md: "Method reconciled to <version>"); the latest entry:');
  else if (!r.entries.length) { log(`Nothing in the Method's CHANGELOG after ${r.since}.`); return 0; }
  else log(`The Method's CHANGELOG after ${r.since} (${r.entries.length} entr${r.entries.length === 1 ? 'y' : 'ies'}), newest first:`);
  log('');
  for (const e of r.entries) { log(e.text); log(''); }
  return 0;
}

// --- render-diagrams / verify ---------------------------------------------------------

async function cmdRenderDiagrams(opts) {
  const project = path.resolve(opts.project || process.cwd());
  const result = await renderDiagrams({ project, check: opts.check });
  if (!result.diagrams.length) { log('No Graphviz (.dot) diagrams found.'); return 0; }
  log(`${opts.check ? 'Checking' : 'Rendering'} ${result.diagrams.length} diagram(s) with ${result.backend === 'wasm' ? 'bundled WASM Graphviz' : 'Graphviz'}:`);
  for (const d of result.diagrams) log(`  ${d.status.padEnd(8)} ${d.svg}${d.error ? `  — ${d.error}` : ''}`);
  if (!result.ok && opts.check) log('\nRun `mde render-diagrams` to render missing or stale SVGs.');
  return result.ok ? 0 : 1;
}

// `mde authorization`: specs/design/authorization.json from the use cases (authorization.mjs).
function cmdAuthorization(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
  const result = generateAuthorization({ project, manifest, check: opts.check });
  log(`${path.relative(project, result.file) || result.file}: ${result.detail}`);
  for (const f of result.findings) log(`  ${f.useCase.title}: ${f.problem}`);
  return result.status === 'passed' ? 0 : 1;
}

// `mde probe`: the acceptance probe against the running application (probe.mjs): every operation the
// requirements name, exposed, and let through or refused for each role as the use cases grant.
// Writes evidence/probe/authorization.md. It starts nothing: start the application first.
async function cmdProbe(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
  const result = await runProbe({ project, manifest });
  const file = writeProbeReport(result, path.join(path.resolve(project, manifest.evidence || 'evidence'), 'probe', 'authorization.md'));
  log(`Acceptance probe: ${result.status === 'unavailable' ? 'not run' : result.status}: ${result.detail}`);
  log(`Report: ${path.relative(project, file)}`);
  return result.status === 'passed' ? 0 : result.status === 'unavailable' ? 2 : 1;
}

// `mde cost`: what building the application cost, from the coding agent's transcripts of the
// project's folder, subagents included (build-cost.ts). Writes evidence/cost/cost.md and cost.json.
// `mde prepare`: the environment made ready before the build, run by the agent once the architecture is confirmed
// and the design complete (prepare.ts; mde specs/design/tools/prepare.md). Exit 0 when every step passed.
async function cmdPrepare(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let installedMethodDir = null;
  try { installedMethodDir = path.join(resolveMdeDirectory(FRAMEWORK_DIR), 'method'); } catch { /* no Method found */ }
  log(`Preparing ${project}`);
  const report = await new Preparer(project, { installedMethodDir, log }).run();
  // Not prepared: a step failed, or one was left for later (on PostgreSQL the dry run waits for the migrations).
  const failed = report.steps.find((s) => s.status === 'failed');
  const later = report.steps.find((s) => s.status === 'skipped');
  log(report.passed ? 'Prepared: build on it.' : failed ? `Not prepared: ${failed.step} failed: ${failed.detail}` : `Not prepared yet: ${later.step} not run: ${later.detail}`);
  return report.passed ? 0 : 1;
}

// `mde check-app [project] [--role <role>]`: the application tested mechanically from its design (check-app/AppChecker.ts;
// mde specs/design/tools/check-app.md): every role's menu and every page on it, opened in a headless browser, checked and
// photographed. Exit 0 when everything passed.
async function cmdCheckApp(opts) {
  const project = path.resolve(opts.project || process.cwd());
  log(`Checking ${project}`);
  const report = await new AppChecker(project, { role: opts.role || null, log }).run();
  const failed = report.pages.filter((p) => p.status === 'failed').length;
  const navProblems = report.navigation.reduce((n, r) => n + r.problems.length, 0);
  if (report.error) log(`Could not check: ${report.error}`);
  else {
    const calls = report.api.length, callsFailed = report.api.filter((c) => c.status === 'failed').length;
    log(`${report.passed ? 'Passed' : 'Failed'}: pages ${report.pages.length - failed} of ${report.pages.length} passed, for ${report.roles.length} role(s)${navProblems ? `; ${navProblems} navigation problem(s)` : ''}${calls ? `; API ${calls - callsFailed} of ${calls} as the design says` : ''}${report.notRun ? `; not run: ${Object.keys(report.notRun).join(', ')}` : ''}${report.onNoMenu.length ? `; ${report.onNoMenu.length} page(s) on no menu` : ''}. Report: evidence/check-app/report.md`);
  }
  return report.passed ? 0 : 1;
}

function cmdCost(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
  const cost = BuildCost.of(project, { transcriptsDir: opts.transcripts });
  if (!cost.transcripts.length) {
    log(`No transcripts found for ${project}${cost.folder ? ` in ${cost.folder}` : ''}. Name the folder with --transcripts <dir>.`);
    return 2;
  }
  const j = cost.toJSON();
  log(`Build cost: $${j.total.cost.toFixed(2)} (sessions $${j.sessions.cost.toFixed(2)}, ${j.subagents.count} subagents $${j.subagents.cost.toFixed(2)}); ${j.total.calls} model calls, ${j.total.prompts} prompts, ${j.total.workedMinutes} min worked; ${j.total.models.join(', ')}`);
  if (opts.dryRun) return 0;
  const file = cost.write(path.resolve(project, manifest.evidence || 'evidence'));
  log(`Report: ${path.relative(project, file)}`);
  return 0;
}

// `mde pages`: the page catalog (page-catalog.ts): every page and what it does, written to
// specs/design/page-catalog.json (--dry-run: printed only).
function cmdPages(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
  let catalog;
  try { catalog = PageCatalogFile.of(path.resolve(project, manifest.specs || 'specs'), path.join(knowledgeRoot, 'method')); }
  catch (e) { log(`No page catalog: ${e.problems ? e.problems.join('\n  ') : e.message}`); return 1; }
  for (const line of catalog.lines()) log(line);
  if (opts.dryRun) return 0;
  log(`Written: ${path.relative(project, catalog.write())}`);
  return 0;
}

// `mde check`: the Features' checks, run from their steps over the facts (feature-checks.mjs), from
// the application's own Method copy. Writes evidence/checks/feature-checks.md.
async function cmdCheck(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
  const methodDir = path.resolve(project, manifest.method || 'method');
  const { results } = await runFeatureChecks({ project, manifest, methodDir });
  const LABEL = { passed: 'PASS', partial: 'PART', missing: 'MISS', failed: 'FAIL', 'not-applicable': 'N/A ', error: 'ERR ' };
  const proved = results.filter((r) => r.route);
  for (const r of proved) {
    log(`${LABEL[r.status] || r.status} ${r.id}  (${r.target}, ${r.route})${r.status === 'missing' || r.status === 'not-applicable' ? `: ${r.detail || r.failures[0] || ''}` : ''}`);
    if (r.status !== 'not-applicable') for (const f of r.failures) log(`       ${f}`);
  }
  const count = (s) => proved.filter((r) => r.status === s).length;
  const byRoute = ['check', 'test', 'lint', 'ask'].map((x) => `${x} ${proved.filter((r) => r.route === x).length}`).join(', ');
  log(`\n${proved.length} checks (${byRoute}): ${count('passed')} passed, ${count('partial')} partial, ${count('missing')} missing, ${count('failed')} failed, ${count('not-applicable')} not applicable, ${count('error')} errors. Unproved (no route): ${results.length - proved.length}.`);
  const report = path.join(project, manifest.evidence || 'evidence', 'checks', 'feature-checks.md');
  fs.mkdirSync(path.dirname(report), { recursive: true });
  fs.writeFileSync(report, renderChecks(results));
  log(`Wrote ${path.relative(project, report).split(path.sep).join('/')}`);
  return count('failed') + count('error') ? 1 : 0;
}

// `mde migrate-features`: Aspects and Design Terms to the unified Feature (migrate-features.mjs).
function cmdMigrateFeatures(opts) {
  const project = path.resolve(opts.project || process.cwd());
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(project, 'mde.json'), 'utf8')); } catch { /* defaults */ }
  const r = migrateFeatures({ project, manifest, write: opts.write });
  if (!r.changes.length) log('Nothing to migrate: the application already uses Feature ids.');
  for (const c of r.changes) log(`  ${r.write ? 'changed' : 'would change'}  ${c.file}: ${c.what}`);
  if (r.unknown.length) log(`Kept as the application's own Features (no Method Feature has these names): ${r.unknown.join(', ')}`);
  if (r.needsPromise.length) {
    log(`${r.needsPromise.length} scenario tag${r.needsPromise.length === 1 ? '' : 's'} name a Feature but no promise; say which promise each proves (@feature:<id>/<promise>, method/optional-features/):`);
    for (const n of r.needsPromise.slice(0, 50)) log(`  ${n.file}:${n.line}  @feature:${n.feature}`);
  }
  if (!r.write && r.changes.length) log('Run again with --write to apply.');
  return 0;
}

async function cmdVerify(opts) {
  const project = path.resolve(opts.project || process.cwd());
  const result = await verify({ project, target: opts.target || null, current: Boolean(opts.current) });
  if (!result.ok && result.error) { process.stderr.write(`ERROR: ${result.error}\n`); return result.code; }
  if (result.targets) {
    // The Targets in the loop: what to fix before going on. The Evidence Package is not rewritten.
    if (!result.targets.length) { log(result.nothing); return result.code; }
    for (const c of result.checks.filter((x) => /^mde:/.test(x.check) && x.status !== 'skipped')) log(`${c.check}: ${c.status} — ${c.detail}`);
    if (result.hint) log(`Faster: ${result.hint}.`);
    log('');
    const repeated = [];
    for (const t of result.targets) {
      log(`${t.title} (${t.id})${t.state === 'due' ? '' : ` — ${t.why || t.state}`}`);
      for (const b of t.boxes) log(`  ${String(b.state).padEnd(13)} ${b.title}${b.detail ? ` — ${b.detail}` : ''}${b.report ? `  [${b.report}]` : ''}${t.repeated?.includes(b.id) ? '  ⟲ same as the last run' : ''}`);
      for (const c of t.claims) log(`  ${String(c.state).padEnd(13)} ${c.id}${c.why ? ` — ${c.why}` : ''}${t.repeated?.includes(c.id) ? '  ⟲ same as the last run' : ''}`);
      log(`  → ${t.verdict}`);
      log('');
      repeated.push(...(t.repeated || []).map((id) => `${t.id}: ${id}`));
    }
    if (repeated.length) log(`Failed again after a fix: ${repeated.join(', ')}. Each failure gets one fix: stop working on these, record each as a Finding (work/current/findings.md), and leave it to the user.`);
    log(`${result.verdict}.${result.verdict === 'Passed' ? ' Set each Target\'s `completed` in work/targets.json when its work in that scope is done.' : ' Fix everything above that is short or failed, then verify again once; or say `mde verify` to the agent, which does that.'} The Evidence Package is written by a full \`mde verify\`.`);
    return result.code;
  }
  log(`Verifying ${project}${result.scriptsDir ? ` (scripts in ${result.scriptsDir})` : ''}`);
  for (const c of result.checks) log(`  ${c.status.padEnd(8)} ${c.check.padEnd(10)} ${c.detail}${c.log ? `  [${c.log}]` : ''}`);
  log('');
  log(`${result.verdict}. Evidence written to ${path.posix.dirname(result.summaryPath)}/:`);
  log(`  ${result.summaryPath.padEnd(28)} Evidence Package: verdict, status of every check, open findings`);
  log(`  ${result.reportPath.padEnd(28)} test report for this run`);
  log(`  ${`${path.posix.dirname(result.reportPath)}/logs/`.padEnd(28)} build and test logs`);
  if (result.checks.some((c) => c.status === 'missing')) log('Declare the missing scripts in package.json — see method/features/server/app-runtime-scripts.md.');
  // The tool reports; the agent fixes. Said to the agent, `mde verify` runs this, fixes each failure once, and verifies again (method/commands/verify.md).
  if (result.verdict !== 'Passed') log('To fix what failed: say `mde verify` to the agent. It runs this, fixes each failure once, verifies again, and records what still fails as a Finding.');
  if (!result.audited) log('Not audited: this checks what a script can. For the audit, say `mde audit` to the agent: a sub-agent, or a new session, judges the work (method/commands/audit.md).');
  return result.code;
}

// --- workbench -----------------------------------------------------------------------

async function cmdStartWorkbench(opts) {
  const project = path.resolve(opts.project || opts.root || process.cwd());
  const envFile = path.join(project, '.env');
  if (!opts.secure && isFile(envFile)) process.loadEnvFile(envFile);
  // The Workbench's configuration file (workbench-config.ts): --config, MDE_WORKBENCH_CONFIG, or
  // workbench.config.json in the project folder. It may set the port and host; a named file that
  // cannot be read is an error (the Workbench reports it when it loads the file).
  const configFile = opts.config ? path.resolve(opts.config) : process.env.MDE_WORKBENCH_CONFIG ? path.resolve(process.env.MDE_WORKBENCH_CONFIG) : isFile(path.join(project, 'workbench.config.json')) ? path.join(project, 'workbench.config.json') : null;
  let fileConfig = {};
  try { if (configFile) fileConfig = JSON.parse(fs.readFileSync(configFile, 'utf8')) || {}; } catch { /* reported by the Workbench's own loader */ }
  // The Workbench's own names: an application's .env sets PORT/HOST for its own servers.
  // The port: --port, else the configuration file's, else MDE_WORKBENCH_PORT (.env), else 3091.
  const port = Number(opts.port || fileConfig.port || process.env.MDE_WORKBENCH_PORT || 3091);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('--port must be an integer from 1 to 65535');
  const host = opts.host || (typeof fileConfig.host === 'string' && fileConfig.host) || process.env.MDE_WORKBENCH_HOST || (opts.secure || opts.root ? '127.0.0.1' : '0.0.0.0');
  const mode = opts.mode || process.env.MDE_WORKBENCH_MODE || 'execution';
  if (!['knowledge', 'execution'].includes(mode)) throw new Error('--mode must be knowledge or execution');
  // --site: a read-only site for every project this Workbench serves (see context.ts's `site`).
  const site = opts.site || process.env.MDE_WORKBENCH_SITE === '1';
  log(`Workbench: project=${project}, host=${host}, port=${port}, mode=${mode}${site ? ', read-only site' : ''} (runtime loads on demand)`);
  const { startWorkbench } = await import(pathToFileURL(WORKBENCH_MAIN).href);
  // --config: the Workbench's configuration file (port, host, plugins, site, project access); see workbench-config.ts.
  const config = opts.config ? path.resolve(opts.config) : undefined;
  await startWorkbench({ ...(!opts.root || opts.project ? { project } : {}), ...(opts.root ? { root: path.resolve(opts.root) } : {}), ...(opts.secure ? { secure: true } : {}), port: String(port), host, mode, ...(site ? { site: true } : {}), ...(configFile ? { config: configFile } : {}) });
  return 0;
}

// `mde runtime [project] [--port <n>] [--host <h>]`: the MDE runtime on its own port, for one
// application, with no Workbench (@omnibuilder/runtime/server). The port: --port, else MDE_RUNTIME_PORT (.env),
// else 3092; the store: MDE_PERSISTENCE (.env), json or postgres.
async function cmdStartRuntime(opts) {
  const project = path.resolve(opts.project || process.cwd());
  const envFile = path.join(project, '.env');
  if (isFile(envFile)) process.loadEnvFile(envFile);
  const port = Number(opts.port || process.env.MDE_RUNTIME_PORT || 3092);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('--port must be an integer from 1 to 65535');
  const host = opts.host || '127.0.0.1';
  const { startRuntime } = await import('@omnibuilder/runtime/server');
  // The Method these tools ship, for an application with no Method copy of its own.
  const { server } = await startRuntime({ project, port, host, methodDir: path.join(knowledgeRoot, 'method') });
  // The runtime serves until it is stopped (Ctrl+C, or its process ended).
  await new Promise((resolve) => server.once('close', resolve));
  return 0;
}

// --- arg parsing + entry -------------------------------------------------------------------

function helpText() {
  const stacks = listStackPresets(FRAMEWORK_DIR);
  const strategies = listStrategyPresets(FRAMEWORK_DIR);
  const architectures = listArchitecturePresets(FRAMEWORK_DIR);
  return `mde — MDE install/launch CLI (mde ${cliVersion()})

Usage:
  mde init [project] [--stack <id>] [--strategy <id>] [--architecture <id>] [--non-interactive]
  mde update-app [project] [--dry-run] [--no-commit] [--allow-downgrade]   (also: mde update)
  mde verify [project] [--current | --target <id>]
  mde changes [project] [--since <version>]
  mde render-diagrams [project] [--check]
  mde authorization [project] [--check]
  mde probe [project]
  mde check [project]
  mde prepare [project]
  mde check-app [project] [--role <role>]
  mde cost [project] [--transcripts <dir>] [--dry-run]
  mde pages [project] [--dry-run]
  mde migrate-features [project] [--write]
  mde workbench-key [project] --root <folder>
  mde workbench [project] [--root <folder>] [--secure] [--port <n>] [--host <h>] [--mode <knowledge|execution>] [--site] [--config <file>]
  mde runtime [project] [--port <n>] [--host <h>]
  mde --version

init creates mde.json, initial Specs, a Work Goal, the application's own copy of the Method, and
a reference to the selected Method-owned Strategy.
update-app brings an existing application up to the installed MDE: Method files MDE changed and
the application did not are updated, new ones are added, and missing layout files are created.
Files the application changed are never overwritten; they are kept and listed in a report under
work/current/method-update/ with upstream's version alongside. Only the files it touches are
committed (git). It never calls the AI; it prints a prompt for you to give yours.
--dry-run shows what would change without writing anything. It refuses to take an application back to an older
Method (--allow-downgrade does it on purpose), and, when MDE runs from a build of a source checkout,
a Method copy that is not the source's (run npm run build in mde/tools first).
verify runs the application's own mde:build and mde:test scripts, checks that rendered
diagrams are current, and writes evidence/README.md: the verdict, a status table that links to
the details (this run's report and logs in evidence/tests/, coverage, the audits, the
guides in app/docs/), and the open findings from work/current/findings.md.
--current verifies the Targets in progress (work/targets.json: started, not yet completed), in the agent's loop (generate, verify, fix); --target <id> one Target.
Either prints each Target's rows and Checks and leaves the Evidence Package as the last full
run wrote it; when every Target checked has Specs as its output (requirements, architecture,
design), the build and the tests are skipped. In the loop the build is skipped when the sources
are unchanged since the last passing build, only the Targets' own suites run when the app
declares them (mde:test:api, mde:test:ui, mde:test:unit), and a failure the last loop run also
had is marked: it is a Finding, not another round.
changes prints the Method CHANGELOG entries after --since <version> (default: the version
work/current/status.md records as reconciled), so the agent never reads the whole file.
update-app prints the entries between the versions it updated.
render-diagrams renders every Graphviz .dot diagram to .svg beside it (native Graphviz if
installed, otherwise the bundled WASM build); --check only reports missing or stale SVGs.
authorization derives specs/design/authorization.json from the use cases: a role may run an
operation when it is an actor of a use case that invokes it. It also lists use cases that are a
single operation. --check only reports whether the file is current.
probe checks the running application against its requirements, from outside: every operation the
use cases invoke is exposed, each role is let through or refused (403) as the use cases grant, an
anonymous caller is refused (401), and every 4xx answer has one error body. It reads the routes
from {api}/__mde/operations (or mde-probe.json) and a session per role from {api}/__mde/session,
and writes evidence/probe/authorization.md. It starts nothing; mde verify runs it too.
pages writes the page catalog to specs/design/page-catalog.json: every page of an application on the MDE
runtime (a profile per main entity, a dashboard per designed one, the application's own declared in
specs/design/ui.json) and what it performs for which entity and roles. A link names an entity and a
function, and the catalog says which page performs it. --dry-run prints it only.
prepare makes the environment ready before the build, run by the agent once the architecture is
confirmed and the design complete (only the mde-runtime stack yet). It checks the project and its
stack, loads the design, writes the starter's missing files and script roles, installs when needed,
runs the skeleton application's smoke test (the framework and its install), writes .env (from
.env.example, with logins when the design has people who sign in), checks persistence and the port,
and dry-runs the application (start, health, logins, the pages built, the tests, stop). Writes
evidence/prepare/prepare.json and a line in Status; exit 1 when a step fails.
cost reports what building the application cost: every transcript the coding agent (Claude Code)
kept for the project's folder, subagents included, each model call counted once, priced at the
stated rates. Writes evidence/cost/cost.md and cost.json (--dry-run: prints only), so the figure
outlives the agent's clean-up of old transcripts. --transcripts names the agent's folder instead.
check runs the Features' checks written as steps (method/verification/steps.mjs) over the facts:
the requirements, the design, the page set, the Authorization, and the database's catalog. It
lists each check's result, counts those proved by test, lint, or ask and those not yet proved, and
writes evidence/checks/feature-checks.md.
migrate-features moves an application from Aspects and Design Terms to Feature ids (requirements, catalog,
designs, storage markers, scenario tags); it reports unless --write.
runtime runs one application's MDE runtime on its own port (default 3092, or MDE_RUNTIME_PORT in its
.env), with no Workbench: its model from the design (or the requirements before there is one), its
records in the store MDE_PERSISTENCE names (json: app/data/data.json; postgres: the application's
database, DATABASE_URL or the DB_* settings), its API at /api/<entity>, /model, /use-cases, and its
log in app/logs/runtime.log. GET /health says what it runs.

workbench launches the initiative's UI; an uninitialized folder opens the setup wizard. Its own
configuration, workbench.config.json in the project folder (or --config <file>), sets its port and
host, switches its plugins (changedFiles, edit, aiAssist, logs), and restricts which project folders
it serves (accessRoot, folders). --port wins over the file's port, which wins over MDE_WORKBENCH_PORT. --site serves every project read-only: no file watching, no edits, no log files, and AI
Assist in demo mode.
--root restricts project selection to that folder. --secure requires a root and a loopback listener
behind a dedicated HTTPS origin (MDE_WORKBENCH_PUBLIC_ORIGIN). Generate a distinct key for each
project with mde workbench-key. Hosted mode is a review prototype, not approved for public exposure.
In execution mode the Workbench also serves the MDE runtime's API for the application (/model, /api/<entity> and its operations, /use-cases/<name>/run). A frontend on a local development server may call it directly; MDE_RUNTIME_ORIGINS (comma-separated, or *) replaces the allowed local origins.
--mode knowledge opens Specs and Workbench editing without application persistence or CRUD execution. The default is execution, which loads its runtime plugin only when requested.

--stack selects one of:
${stacks.length ? stacks.map((s) => `  ${s.id}${s.default ? ' (recommended)' : ''}${s.description ? ` — ${s.description}` : ''}`).join('\n') : '  (no presets found under mde/method/stacks/)'}

--strategy selects one of (method/strategy/):
${strategies.length ? strategies.map((s) => `  ${s.id}${s.description ? ` — ${s.description}` : ''}`).join('\n') : '  (no Strategies found under mde/method/strategy/)'}

--architecture selects one of:
${architectures.length ? architectures.map((a) => `  ${a.id}${a.default ? ' (recommended)' : ''}${a.description ? ` — ${a.description}` : ''}`).join('\n') : '  (no architectures found under mde/method/architecture/)'}
`;
}

export function parseArgs(argv) {
  const [command, ...raw] = argv;
  const rest = raw.flatMap(arg => arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg]);
  const valueFlags = new Set(['--stack', '--strategy', '--architecture', '--name', '--port', '--host', '--mode', '--config', '--target', '--since', '--transcripts', '--root']);
  for (let i = 0; i < rest.length; i++) if (valueFlags.has(rest[i]) && (!rest[i + 1] || rest[i + 1].startsWith('--'))) throw new Error(`${rest[i]} requires a value`);
  const opts = { command, project: null, stack: null, strategy: null, architecture: null, name: null, nonInteractive: false, dryRun: false, write: false, noCommit: false, allowDowngrade: false, check: false, site: false, config: null, port: null, host: null, mode: null, root: null, secure: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === '--stack') opts.stack = rest[++i] ?? null;
    else if (a === '--strategy') opts.strategy = rest[++i] ?? null;
    else if (a === '--architecture') opts.architecture = rest[++i] ?? null;
    else if (a === '--name') opts.name = rest[++i] ?? null;
    else if (a === '--non-interactive') opts.nonInteractive = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--write') opts.write = true;
    else if (a === '--current') opts.current = true;
    else if (a === '--no-commit') opts.noCommit = true;
    else if (a === '--allow-downgrade') opts.allowDowngrade = true;
    else if (a === '--check') opts.check = true;
    else if (a === '--site') opts.site = true;
    else if (a === '--secure') opts.secure = true;
    else if (a === '--root') opts.root = rest[++i];
    else if (a === '--config') opts.config = rest[++i] ?? null;
    else if (a === '--target') opts.target = rest[++i] ?? null;
    else if (a === '--since') opts.since = rest[++i] ?? null;
    else if (a === '--transcripts') opts.transcripts = rest[++i] ?? null;
    else if (a === '--port') opts.port = rest[++i] ?? null;
    else if (a === '--role') opts.role = rest[++i] ?? null;
    else if (a === '--host') opts.host = rest[++i] ?? null;
    else if (a === '--mode') {
      opts.mode = rest[++i] ?? null;
      if (!['knowledge', 'execution'].includes(opts.mode)) throw new Error('--mode must be knowledge or execution');
    }
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '-v' || a === '--version') opts.version = true;
    else if (!a.startsWith('-') && opts.project === null) opts.project = a;
    else throw new Error(`unexpected argument: ${a}`);
  }
  return opts;
}

export async function main(argv) {
  if (argv[0] === '-v' || argv[0] === '--version') { process.stdout.write(`${versionLine()}\n`); return 0; }
  if (!argv.length || argv[0] === '-h' || argv[0] === '--help') { process.stdout.write(helpText()); return argv.length ? 0 : 2; }
  let opts;
  try { opts = parseArgs(argv); } catch (e) { process.stderr.write(`ERROR: ${e.message}\n`); return 2; }
  if (opts.help) { process.stdout.write(helpText()); return 0; }
  if (opts.version) { process.stdout.write(`${versionLine()}\n`); return 0; }
  switch (opts.command) {
    case 'init': return await cmdInitApp(opts);
    case 'update-app':
    case 'update': return cmdUpdateApp(opts); // `mde update` is also the agent's command (method/commands/update.md)
    case 'verify': return await cmdVerify(opts);
    case 'changes': return cmdChanges(opts);
    case 'render-diagrams': return await cmdRenderDiagrams(opts);
    case 'authorization': return cmdAuthorization(opts);
    case 'probe': return await cmdProbe(opts);
    case 'check': return await cmdCheck(opts);
    case 'cost': return cmdCost(opts);
    case 'prepare': return await cmdPrepare(opts);
    case 'check-app': return await cmdCheckApp(opts);
    case 'pages': return cmdPages(opts);
    case 'migrate-features': return cmdMigrateFeatures(opts);
    case 'workbench-key': {
      if (!opts.root) throw new Error('Usage: mde workbench-key <project> --root <workspace>');
      if (!process.stdout.isTTY) throw new Error('Run key generation in an interactive terminal');
      const { issueProjectKey } = await import(pathToFileURL(path.join(workbenchRoot, 'src/server/project-keys.mjs')).href);
      const issued = issueProjectKey(path.resolve(opts.project || process.cwd()), path.resolve(opts.root));
      log('Project: ' + issued.manifest);
      log('Access key (shown once): ' + issued.key);
      log('Restart the secure Workbench to activate this key and invalidate old sessions.');
      return 0;
    }
    case 'workbench': return await cmdStartWorkbench(opts);
    case 'runtime': return await cmdStartRuntime(opts);
    case 'proceed':
    case 'go':
    case 'audit':
    case 'review':
    case 'release': return cmdAgentCommand(opts);
    default:
      process.stderr.write(`ERROR: unknown command: ${opts.command}\n${helpText()}`);
      return 2;
  }
}

// Resolve symlinks/junctions on both sides — when installed via `npm link`, argv[1] can be a
// shim into the global npm bin while import.meta.url is the real file; without realpath they
// differ and the CLI would silently no-op when required as a module vs. run directly.
function isMain() {
  const entry = process.argv[1];
  if (!entry) return false;
  const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
  return real(entry) === real(fileURLToPath(import.meta.url));
}
if (isMain()) {
  main(process.argv.slice(2)).then((code) => process.exit(code ?? 0));
}
