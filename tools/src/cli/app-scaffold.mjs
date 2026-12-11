// Shared initiative initialization for the CLI and Workbench.
import fs from 'node:fs';
import { resolveMdeDirectory } from '../paths.mjs';
import { snapshotBaseline, methodVersion } from './method-baseline.mjs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Starter } from '@omnibuilder/runtime/starter';

function exists(p) { try { return fs.existsSync(p); } catch { return false; } }
function isFile(p) { try { return fs.statSync(p).isFile(); } catch { return false; } }
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }

// --- catalogs (stacks / strategies / architectures) -----------------------------------------

// Every field a preset YAML may declare, in display order — presets are small, flat key: value
// files (see each catalog's own README.md), so a hand-rolled parser is enough; no YAML
// dependency needed for this shape. `testing`/`layers`-style nested blocks are read separately
// by whichever catalog actually uses them (parseStackYaml keeps testing.*, parseArchitectureYaml
// keeps layers as a list) rather than taught to this generic pass.
function parseFlatYaml(text) {
  const flat = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([a-zA-Z][\w-]*):\s*(.*)$/);
    if (!m) continue;
    const [, key, value] = m;
    if (value.trim() === '' ) continue; // a nested block's header line (e.g. "testing:") — skip
    flat[key] = value.trim();
  }
  return flat;
}

function parseYamlList(text, key) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^${key}:\\s*$`).test(l));
  if (start < 0) return [];
  const items = [];
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^\s*-\s*(.+)$/);
    if (!m) break;
    items.push(m[1].trim());
  }
  return items;
}

function listPresets(dir, { withLayers = false } = {}) {
  if (!exists(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => {
      const id = f.replace(/\.yaml$/, '');
      const text = fs.readFileSync(path.join(dir, f), 'utf8');
      const parsed = parseFlatYaml(text);
      const preset = { ...parsed, id, description: parsed.description || '', default: parsed.default === 'true' };
      if (withLayers) preset.layers = parseYamlList(text, 'layers');
      return preset;
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

// method/stacks/*.yaml; each also lists the Targets in scope for an application on that stack.
export function listStackPresets(frameworkDir) {
  const dir = path.join(resolveMdeDirectory(frameworkDir), 'method', 'stacks');
  return listPresets(dir).map((preset) => ({ ...preset, targets: parseYamlList(fs.readFileSync(path.join(dir, `${preset.id}.yaml`), 'utf8'), 'targets') }));
}

// An architecture a project can choose is a method/architecture/*.md file whose frontmatter has a
// `name` (mdex-application, the MDE runtime; multi-layered, the contract). Its id is that name.
export function listArchitecturePresets(frameworkDir) {
  const dir = path.join(resolveMdeDirectory(frameworkDir), 'method', 'architecture');
  if (!exists(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const frontmatter = fs.readFileSync(path.join(dir, f), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
      if (!frontmatter) return null;
      const parsed = parseFlatYaml(frontmatter);
      if (!parsed.name) return null;
      // The stacks it runs on (`stacks:`, a list; or one `stack:`): one chooses it, several are the only ones offered.
      const stacks = parseYamlList(frontmatter, 'stacks');
      return { ...parsed, id: parsed.name, file: path.join(dir, f), description: parsed.description || '', default: parsed.default === 'true', layers: parseYamlList(frontmatter, 'layers'), stacks: stacks.length ? stacks : parsed.stack ? [parsed.stack] : [] };
    })
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
}

// A Strategy is one method/strategy/*.md file (prototype, guided); its frontmatter
// gives the title, description, and order shown. The stage pages are in strategy/stages/.
export function listStrategyPresets(frameworkDir) {
  const dir = path.join(resolveMdeDirectory(frameworkDir), 'method', 'strategy');
  if (!exists(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const frontmatter = fs.readFileSync(path.join(dir, f), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
      const parsed = parseFlatYaml(frontmatter);
      const id = f.replace(/\.md$/, '');
      return { id, title: parsed.title || id, description: parsed.description || '', order: Number(parsed.order) || 99, default: parsed.default === 'true', file: path.join(dir, f) };
    })
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

// The Strategy an older application's Work, or an option, may still name: by Guided's former
// rigor, or Controlled, retired into Guided (Method 0.3.165).
export const STRATEGY_FOR_RIGOR = { soft: 'guided', strong: 'guided', controlled: 'guided' };

// work/current/README.md links to the chosen Method-owned Strategy.
export function strategyLine(selection, prefix = '../../method') {
  const id = STRATEGY_FOR_RIGOR[selection] || selection;
  if (id === 'prototype') return `[Streamlined Strategy](${prefix}/strategy/prototype.md).`;
  if (id === 'guided') return `[Guided Strategy](${prefix}/strategy/guided.md).`;
  return `No Strategy selected yet; choose [Prototype](${prefix}/strategy/prototype.md) or [Guided](${prefix}/strategy/guided.md).`;
}

// Suggested Goals for the wizard's radio list and `mde init`'s prompt, each with the result it produces
// (method/targets/results.json): one Goal per result, the requirements first. "Custom" is always the
// free-text fallback and is not part of this list; a custom Goal has no result until the agent proposes one.
export function suggestedGoalResults(name) {
  return [
    { label: 'Requirements only', text: 'Write the business requirements.', result: 'requirements' },
    { label: 'Design only', text: 'Design a new application from its approved requirements.', result: 'design' },
    { label: 'Prototype', text: 'Prototype a new application.', result: 'prototype' },
    { label: 'Build', text: 'Build a new application from its approved requirements and design.', result: 'build' },
    { label: 'Extend', text: 'Extend an existing application.', result: 'build' },
  ];
}

export function suggestedGoals(name) {
  return suggestedGoalResults(name).map((g) => g.text);
}

/** The result of a Goal: the one given, else the suggestion it is, else requirements when no Goal is written; none for a custom one. */
export function goalResult(name, goalText, given = null) {
  if (given) return given;
  const text = goalText?.trim();
  if (!text) return 'requirements';
  return suggestedGoalResults(name).find((g) => g.text === text)?.result ?? null;
}

// --- git -------------------------------------------------------------------------------------

// timeout is required on every one of these: spawnSync blocks Node's entire single-threaded
// event loop until the child exits, so a git call that hangs for any reason (a stale
// index.lock, a credential helper prompting for input that never arrives, a stalled
// filesystem/antivirus scan) freezes the whole wizard server — every open tab, every other
// request — indefinitely. Confirmed live: this was the actual cause of the wizard's "Failed to
// fetch" on step 6 (a git call hung inside POST /wizard/create, the server stopped responding
// entirely, and the browser's fetch eventually gave up with a network-level error, not an HTTP
// error status). Same fix already applied to VcsService/ReviewsService/FileService/routes.js's
// execFileSync calls; this file's spawnSync calls needed it too.
const GIT_TIMEOUT_MS = 10_000;
export function haveGit() { return spawnSync('git', ['--version'], { stdio: 'ignore', timeout: GIT_TIMEOUT_MS }).status === 0; }
function git(cwd, args) { return spawnSync('git', args, { cwd, stdio: 'ignore', timeout: GIT_TIMEOUT_MS }); }
function gitOut(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: GIT_TIMEOUT_MS });
  return result.status === 0 ? result.stdout.trim() : null;
}

// The repository whose root is this folder, or null: a folder inside another repository (a
// project created under a folder of samples that is itself a repository) is not its own.
const samePath = (a, b) => {
  const norm = (p) => path.resolve(p).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? norm(a).toLowerCase() === norm(b).toLowerCase() : norm(a) === norm(b);
};
function repoRoot(project) {
  const top = gitOut(project, ['rev-parse', '--show-toplevel']);
  return top ? path.resolve(top) : null;
}

// What the git step needs to show/decide BEFORE the user commits to an answer. insideRepo: the
// folder is the root of its own repository (then currentBranch is its branch). enclosingRepo: the
// path of a repository the folder merely sits inside (a parent folder's), or null; using it is a
// choice the user makes explicitly, never the default, since git would otherwise silently record
// the project's history in that other repository. Both the CLI and the wizard call this.
export function detectGit(project) {
  if (!haveGit()) return { gitAvailable: false, insideRepo: false, enclosingRepo: null, currentBranch: null };
  const root = fs.existsSync(project) ? repoRoot(project) : null;
  const own = Boolean(root) && samePath(root, project);
  return {
    gitAvailable: true, insideRepo: own, enclosingRepo: root && !own ? root : null,
    currentBranch: root ? gitOut(project, ['branch', '--show-current']) : null,
  };
}

// gitOptions: { mode: "existing" | "init" | "none", branch?: string, commit?: boolean }.
// "existing" assumes detectGit() already found insideRepo true and does nothing repo-shaping.
// "init" creates a new repository (refuses to double-init if one already exists — same
// safety property the CLI-only version had). "none" skips git entirely. `branch`, given for
// "init", sets the initial branch name (default "main"); for "existing", optionally creates
// and checks out a NEW working branch from the current one (never renames/force-checks-out).
// Returns { freshRepo, branchCreated } so the caller knows whether a baseline commit is
// meaningful and what actually happened, for status reporting.
function applyGitOptions(project, gitOptions) {
  const mode = gitOptions?.mode || 'none';
  if (mode === 'none') return { freshRepo: false, branchCreated: null };
  if (mode === 'init') {
    // Never double-init the project's own repository; inside another repository, the project
    // still gets its own (git nests it), so its history is not recorded in the enclosing one.
    const root = repoRoot(project);
    if (root && samePath(root, project)) return { freshRepo: false, branchCreated: null };
    const branch = gitOptions?.branch?.trim() || 'main';
    const result = git(project, ['init', '-q', '-b', branch]);
    return { freshRepo: result.status === 0, branchCreated: result.status === 0 ? branch : null };
  }
  // mode === "existing"
  if (gitOptions?.branch?.trim()) {
    const branch = gitOptions.branch.trim();
    const created = git(project, ['checkout', '-q', '-b', branch]);
    return { freshRepo: false, branchCreated: created.status === 0 ? branch : null };
  }
  return { freshRepo: false, branchCreated: null };
}

function baselineCommit(project, message) {
  git(project, ['add', '-A']);
  return git(project, ['commit', '-q', '-m', message]).status === 0;
}

// --- file contents -----------------------------------------------------------------------

// No workbench.json is written: the Workbench derives its defaults (navigation, spec folders,
// built-in views) from mde.json, and a project may add workbench.json at its root later to override them.

function goalMdContents(name, requirements, goalText, result) {
  const lines = [
    '---', 'type: goal', `title: ${name}`, ...(result ? [`result: ${result}`] : []), '---', '',
    '# Goal', '',
    goalText?.trim() || suggestedGoalResults(name)[0].text, '',
  ];
  return lines.join('\n');
}

// work/targets.json: the Goal's Targets, a record per Target and scope (method/metamodel/work/progress/targets.md),
// empty until the architecture is settled. Each record's dates are added as its work is started and
// completed (the agent), verified (`mde verify`) and audited (`mde audit`).
export function workTargetsContents(result = null) {
  // A requirements Goal is held to the business requirements alone, settled now, so nothing derives a build check for
  // it. Any other: no Target yet; the agent lists the Goal's once the architecture is settled (targets.md).
  if (result === 'requirements') return `${JSON.stringify({ 'business-requirements': { '*': {} } }, null, 2)}\n`;
  return '{}\n';
}

export function statusMdContents() {
  return `---\ntype: status\n---\n\n# Status\n\n## Stage\n\nNot started.\n\n## Approved\n\nNone yet.\n\n## Progress\n\nNothing yet.\n\n## Next\n\nRead the Goal and Specs, then begin.\n`;
}

// work/current/ is the Current Work concept: its semantic README.md references the selected Strategy.
export function currentWorkMdContents(strategyLink) {
  return `---\ntype: current-work\n---\n\n# Current Work\n\n## Strategy\n\n${strategyLink}\n`;
}

export function questionsMdContents() {
  return `---\ntype: questions\n---\n\n# Questions\n\nNo open questions.\n`;
}

// specs/README.md declares the Meta-model governing this application's Specs (the app's own
// copy of the Method), per method/metamodel/README.md's model-discovery contract.
// evidence/README.md is the Evidence Package (metamodel/evidence/evidence-package.md): the one page
// a reviewer reads. `mde verify` replaces this placeholder with the real page.
export function evidencePackageContents() {
  return `---\ntype: evidence-package\n---\n\n# Evidence\n\nNothing verified yet. After building the application, run \`mde verify\`: it replaces this page with the verdict, a status table that links to the details (test reports, coverage, the audits, the guides in \`app/docs/\`), and the open findings from \`work/current/findings.md\`.\n`;
}

// work/current/findings.md: what verification found (metamodel/work/feedback/finding.md). `mde verify` reads
// its summary table to list the open findings on the Evidence Package.
export function findingsMdContents() {
  return `---\ntype: finding\n---\n\n# Findings\n\n| ID | Topic | Severity | Disposition |\n|---|---|---|---|\n\nNo findings yet. Add one row per finding, then a \`## F-NNN\` section for each with what was found and a link to the evidence.\n`;
}

export function specsReadmeContents(modelRel = '../method/metamodel') {
  return `---\nmodel: ${modelRel}\n---\n\n# Specs\n\nDurable application knowledge, governed by the Meta-model in this application's \`method/\`.\n`;
}

// specs/requirements/domain.md: seeded from the wizard's requirements statement (a real, if
// minimal, starting Requirements Spec — see metamodel/requirements/README.md's "Domain" section) — a
// separate document from work/goal.md's Goal text, per this session's "two separate fields"
// decision: a requirements statement is a starting point for durable Specs, not the Goal itself.
function domainMdContents(name, requirements, inputs = []) {
  const sources = inputs.length
    ? `\n## Inputs\n\nThe files the requirements are drawn from, as given at the start. Read them before writing the requirements; they are source material, not Specs.\n\n${inputs.map((f) => `- [${f}](inputs/${encodeURI(f)})`).join('\n')}\n`
    : '';
  return `---\ntype: domain\ntitle: ${name}\n---\n\n# Domain\n\n## Purpose\n\n${requirements?.trim() || 'Not yet described.'}\n\n## Scope / Boundaries\n\nNot yet described.\n${sources}`;
}

// specs/architecture/overview.md for a new application: the selected architecture and stack (inputs
// for resolving them, see method/metamodel/architecture/README.md) and the stack's Targets in
// scope, which the Strategy's step loop chooses from.
export function architectureOverviewContents(architecture, stack, strategy = null) {
  const targets = strategy !== 'prototype' && stack?.targets?.length
    ? ['## Targets in scope', '', `From the \`${stack.id}\` stack; drop any this application does not use. See \`method/targets/\`.`, '', ...stack.targets.map((t) => `- ${t}`), '']
    : [];
  // Each choice links the document that defines it (the Method's architecture-content Feature): the preset and the
  // stack in the application's own Method copy (../../method from specs/architecture/), and the framework's guide.
  const guide = typeof stack?.guide === 'string' ? stack.guide.split(/\s+#/)[0].trim() || null : null;
  return [
    '---', 'type: architecture', 'title: Application architecture', ...(stack ? [`stack: ${stack.id}`] : []), '---', '',
    '# Application architecture', '',
    '## Decision or principle', '',
    ...(architecture ? [`Selected architecture: [${architecture.id}](../../method/architecture/${path.basename(architecture.file)})${architecture.title ? `, ${architecture.title.replace(/^./, (c) => c.toLowerCase())}` : ''}.`, ''] : []),
    ...(stack ? [`Selected stack: [${stack.id}](../../method/stacks/${stack.id}.yaml).${guide ? ` The framework's guide: [Building an application](${guide}).` : ''}`, ''] : []),
    ...targets,
  ].join('\n');
}

function bootstrapMdContents(name) {
  return `# ${name}\n\nRead mde.json to locate Specs, App, Work, and Method. Follow the bootstrap.md in the referenced Method directory.\n`;
}

// The slash-command files earlier versions wrote for Claude Code (.claude/commands/<name>.md, one per
// Method command). The commands are text now (`mde verify`), the same in every agent; `mde update-app`
// removes these. One of ours is recognized by its description line.
export const RETIRED_COMMAND_FILE = /^description: The MDE Method's \/[a-z-]+ command \(method\/commands\/[a-z-]+\.md\)\.$/m;

function agentsMdContents() {
  return `# AI Agent Instructions\n\nRead \`bootstrap.md\` before doing anything else in this project.\n\nThe MDE commands are text the user types to you, in any agent: \`mde proceed\`, \`mde go\`, \`mde verify\`, \`mde audit\`, \`mde review\`, \`mde release\`, \`mde update\`. Each is a page of the Method's \`commands/\`; the bootstrap says where.\n\nVerify your own work, in every Strategy: when a piece of work is done, run \`mde verify --current\` yourself, fix everything it reports, and run it once more; a failure left after one fix is a Finding. Never ask the user to run \`mde verify\`, or any check, test, or build you can run.\n\nNever take control of the user's computer: don't drive their desktop, their own browser, or their other applications, and don't read outside this project but the framework it uses. To see the application, use its API, its tests, or a headless browser of your own (Playwright); when only a person can judge it, ask the user to look.\n`;
}

function gitignoreContents() {
  return [
    '# Runtime-generated (created on first save/request; see framework/workbench context.ts)',
    '/logs/', '',
    '# This machine\'s configuration; .env.example is committed',
    '.env', '',
  ].join('\n');
}

// The project's ports, in one place: the Workbench reads MDE_WORKBENCH_PORT, the App view's
// Launch WEB_PORT, and the application's own servers and tool configuration read theirs.
// A prototype's pages read the MDE runtime; an application's, its own backend (server/env-contract).
function envContents(strategyId) {
  return [
    '# Every port the project uses. Change them here, never in source or tool configuration.',
    '# The Workbench (mde workbench) for this project',
    'MDE_WORKBENCH_PORT=3091',
    '# The web pages (the frontend\'s server)',
    'WEB_PORT=5173',
    '# The API (the backend\'s server)',
    'API_PORT=3000',
    '# Where the pages get their data: api (the application\'s own backend) or runtime (the MDE runtime, a prototype only)',
    `SERVER_SOURCE=${strategyId === 'prototype' ? 'runtime' : 'api'}`,
    '# The backend\'s path prefix, proxied to API_PORT',
    'API_BASE=/api', '',
  ].join('\n');
}

export function frameworkVersion(frameworkDir) {
  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(frameworkDir, 'package.json'), 'utf8'));
    return packageJson.version || 'unknown';
  } catch {
    return 'unknown';
  }
}

// --- createApp ---------------------------------------------------------------------------

/**
 * Creates a new MDE application in `project`. Refuses (returns { ok: false }) if mde.json
 * already exists there — never overwrites. All inputs are already-resolved values (a preset
 * object or null, plain strings) — no prompting, no HTTP, no stdin; the caller (mde-cli.mjs's
 * terminal prompts, or the wizard's HTTP handler) is responsible for collecting them.
 *
 * @param {object} opts
 * @param {string} opts.project - absolute path to the application folder (created if missing)
 * @param {string} opts.frameworkDir - absolute path to framework/ (this repo's checkout)
 * @param {string} [opts.name] - defaults to the folder's own name
 * @param {string} [opts.requirements] - free-text requirements statement (seeds specs/requirements/domain.md)
 * @param {{name:string, content:Buffer|string}[]} [opts.inputs] - files the requirements are drawn from, copied into specs/requirements/inputs/
 * @param {string} [opts.goal] - free-text Goal (defaults to the requirements Goal, "Write the ... business requirements.")
 * @param {string} [opts.result] - what the Goal produces (requirements, design, prototype, build); else from the suggestion its text is
 * @param {{id:string,file:string}|null} [opts.strategy] - from listStrategyPresets()
 * @param {{id:string,layers?:string[]}|null} [opts.architecture] - from listArchitecturePresets()
 * @param {{id:string}|null} [opts.stack] - from listStackPresets()
 * @param {{mode:"existing"|"init"|"none", branch?:string, commit?:boolean}} [opts.gitOptions]
 * @returns {{ ok: boolean, error?: string, created?: string[], freshRepo?: boolean, committed?: boolean }}
 */
export function createApp(opts) {
  const { project, frameworkDir } = opts;
  fs.mkdirSync(project, { recursive: true });

  const appJsonPath = path.join(project, 'mde.json');
  if (isFile(appJsonPath)) {
    return { ok: false, error: `mde.json already exists: ${appJsonPath}` };
  }

  const name = opts.name?.trim() || path.basename(project);
  const knowledgeDir = resolveMdeDirectory(frameworkDir);
  const version = frameworkVersion(frameworkDir);
  const created = [];
  const write = (relPath, contents) => {
    const full = path.join(project, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, contents);
    created.push(relPath);
  };

  const sourceMethod = path.join(knowledgeDir, 'method');
  const targetMethod = path.join(project, 'method');
  if (exists(targetMethod)) {
    return { ok: false, error: `method directory already exists: ${targetMethod}` };
  }

  // git init (if requested) BEFORE writing anything, so a genuinely fresh repository's baseline
  // commit (below) captures every file this call creates from a clean start.
  const { freshRepo, branchCreated } = applyGitOptions(project, opts.gitOptions);

  fs.cpSync(sourceMethod, targetMethod, { recursive: true, force: false, errorOnExist: true });
  // The baseline is what `mde update-app` later compares against; the Method's own VERSION.md
  // (copied with it) is the application's Method version from here on.
  snapshotBaseline(targetMethod, methodVersion(targetMethod) ?? version);
  created.push('method/');

  fs.mkdirSync(path.join(project, 'app'), { recursive: true }); // the manifest's App area; empty until the application has an executable realization
  write('mde.json', JSON.stringify({
    type: 'mde',
    specs: './specs',
    app: './app',
    work: './work',
    notes: './work/notes',   // the user's annotations, read by the agent, the Workbench and the runtime
    evidence: './evidence',
    method: './method',
    mde: { createdWith: version }, // the tools version that created it; the Method version is method/VERSION.md
  }, null, 2) + '\n');
  fs.mkdirSync(path.join(project, 'specs'), { recursive: true });
  write('bootstrap.md', bootstrapMdContents(name));
  write('AGENTS.md', agentsMdContents());
  // Claude Code reads CLAUDE.md (other agents read AGENTS.md): both send the agent to the bootstrap.
  // A CLAUDE.md the folder already has is kept, with the bootstrap line added to it.
  const claudeMd = path.join(project, 'CLAUDE.md');
  if (!isFile(claudeMd)) write('CLAUDE.md', agentsMdContents());
  else if (!fs.readFileSync(claudeMd, 'utf8').includes('bootstrap.md')) fs.appendFileSync(claudeMd, `
${agentsMdContents()}`);
  // No slash commands: the Method's commands are text the user types (`mde verify`), in any agent;
  // AGENTS.md (and CLAUDE.md) name them.
  const result = goalResult(name, opts.goal, opts.result);
  write('work/goal.md', goalMdContents(name, opts.requirements, opts.goal, result));
  write('work/targets.json', workTargetsContents(result));
  const strategyLink = strategyLine(opts.strategy?.id);
  write('work/current/README.md', currentWorkMdContents(strategyLink));
  write('specs/README.md', specsReadmeContents());
  if (opts.strategy?.id !== 'prototype') write('evidence/README.md', evidencePackageContents());
  write('work/current/status.md', statusMdContents());
  write('work/current/findings.md', findingsMdContents());
  write('work/current/questions.md', questionsMdContents());
  // Input files, as given, under specs/requirements/inputs/ (a name made safe; a repeat numbered).
  const inputs = [];
  for (const f of opts.inputs || []) {
    const base = path.basename(String(f.name)).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/^\.+/, '_') || 'input';
    let file = base;
    for (let n = 2; inputs.includes(file); n++) file = base.replace(/(\.[^.]*)?$/, (ext) => `-${n}${ext || ''}`);
    inputs.push(file);
    write(`specs/requirements/inputs/${file}`, f.content);
  }
  write('specs/requirements/domain.md', domainMdContents(name, opts.requirements, inputs));
  if (opts.architecture || opts.stack) write('specs/architecture/overview.md', architectureOverviewContents(opts.architecture, opts.stack, opts.strategy?.id));
  // Every port is set in the project's .env (see the Method's configuration contract);
  // .env.example is the committed list of them with their defaults, .env this machine's copy.
  if (!isFile(path.join(project, '.env.example'))) write('.env.example', envContents(opts.strategy?.id));
  // .env, this machine's: on the MDE runtime `mde prepare` writes it, from .env.example and the design, once the
  // architecture is confirmed and the design complete (mde specs/design/tools/prepare.md); on another stack, until it
  // has a preparer of its own, init writes it here.
  const onRuntime = /^mde-runtime(-postgres)?$/.test(opts.stack?.id ?? '');
  if (!onRuntime && !isFile(path.join(project, '.env'))) write('.env', envContents(opts.strategy?.id));
  const gitignorePath = path.join(project, '.gitignore');
  if (!isFile(gitignorePath)) write('.gitignore', gitignoreContents());
  else if (!/^\/?\.env\s*$/m.test(fs.readFileSync(gitignorePath, 'utf8'))) fs.appendFileSync(gitignorePath, '\n# This machine\'s configuration; .env.example is committed\n.env\n');

  // On the MDE runtime, the framework's starter: the App Runner's commands, the application's class,
  // the pages' shell and data-access module, a first test (@omnibuilder/runtime/starter). Nothing the folder
  // already has is overwritten (mde specs/architecture/framework-first.md, step 3).
  if (onRuntime) {
    const starter = new Starter({ name, project });
    for (const [file, contents] of Object.entries(starter.files())) if (!isFile(path.join(project, file))) write(file, contents);
    for (const envFile of ['.env.example']) {   // .env: mde prepare's
      const full = path.join(project, envFile);
      const text = isFile(full) ? fs.readFileSync(full, 'utf8') : '';
      const missing = starter.env().filter((line) => line.startsWith('#') ? false : !new RegExp(`^${line.split('=')[0]}=`, 'm').test(text));
      if (missing.length) fs.appendFileSync(full, `${text.endsWith('\n') || !text ? '' : '\n'}${starter.env().filter((line) => line.startsWith('#') || missing.includes(line)).join('\n')}\n`);
    }
    // On PostgreSQL: the persistence, and where the database's settings go (the user's; mde prepare asks for them)
    if (opts.stack.id === 'mde-runtime-postgres') {
      const example = path.join(project, '.env.example');
      const text = isFile(example) ? fs.readFileSync(example, 'utf8') : '';
      if (!/^MDE_PERSISTENCE=/m.test(text)) fs.appendFileSync(example, `${text.endsWith('\n') || !text ? '' : '\n'}# PostgreSQL (the mde-runtime-postgres stack): the database's settings are yours; it is created when missing\nMDE_PERSISTENCE=postgres\n# DATABASE_URL=postgres://user:password@127.0.0.1:5432/${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}\n`);
    }
    const ignore = fs.readFileSync(gitignorePath, 'utf8');
    const lines = starter.gitignore().filter((line) => !ignore.split(/\r?\n/).includes(line));
    if (lines.length) fs.appendFileSync(gitignorePath, `\n# The application on the MDE runtime\n${lines.join('\n')}\n`);
  }

  let committed = false;
  if (opts.gitOptions?.commit !== false && opts.gitOptions?.mode !== 'none') {
    committed = baselineCommit(project, 'mde init');
  }

  return { ok: true, created, freshRepo, branchCreated, committed, name };
}
