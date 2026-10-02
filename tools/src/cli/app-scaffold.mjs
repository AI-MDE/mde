// Shared initiative initialization for the CLI and Workbench.
import fs from 'node:fs';
import { resolveMdeDirectory } from '../paths.mjs';
import { snapshotBaseline, methodVersion } from './method-baseline.mjs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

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

// The Guided Strategy's rigor levels, from "## Guided Strategy: rigor" in method/strategy/README.md:
// "- **soft** — description". There is one Strategy; a project chooses only its rigor.
function parseRigorLevels(text) {
  const section = text.match(/^## (?:Guided Strategy: rigor|Rigor)\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] || '';
  return [...section.matchAll(/^- \*\*([a-z][a-z0-9-]*)\*\*\s*[—-]\s*(.+)$/gm)]
    .map(([, id, description]) => ({ id, title: `${id[0].toUpperCase()}${id.slice(1)}`, description: description.trim() }));
}

// method/stacks/*.yaml; each also lists the Targets in scope for an application on that stack.
export function listStackPresets(frameworkDir) {
  const dir = path.join(resolveMdeDirectory(frameworkDir), 'method', 'stacks');
  return listPresets(dir).map((preset) => ({ ...preset, targets: parseYamlList(fs.readFileSync(path.join(dir, `${preset.id}.yaml`), 'utf8'), 'targets') }));
}

// An architecture a project can choose is a method/architecture/*.md file whose frontmatter has a
// `name` (today only overview.md: mdex-application). Its id is that name.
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
      return { ...parsed, id: parsed.name, file: path.join(dir, f), description: parsed.description || '', default: parsed.default === 'true', layers: parseYamlList(frontmatter, 'layers') };
    })
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
}

// Choose Prototyping or Guided at soft/strong rigor.
export function listStrategyPresets(frameworkDir) {
  const dir = path.join(resolveMdeDirectory(frameworkDir), 'method', 'strategy');
  const guided = path.join(dir, 'README.md');
  const prototype = path.join(dir, 'prototype.md');
  const choices = exists(guided)
    ? parseRigorLevels(fs.readFileSync(guided, 'utf8'))
      .map((level) => ({ ...level, file: guided, description: `Guided — ${level.description}` }))
    : [];
  if (exists(prototype)) choices.push({ id: 'prototype', title: 'Prototype', description: 'Explore and build directly; Targets and Evidence are optional.', file: prototype });
  return choices.sort((a, b) => a.id.localeCompare(b.id));
}

// work/current/README.md links to the chosen Method-owned Strategy.
export function strategyLine(selection, prefix = '../../method') {
  if (selection === 'prototype') return `[Prototyping Strategy](${prefix}/strategy/prototype.md).`;
  if (selection === 'soft' || selection === 'strong') return `[Guided Strategy](${prefix}/strategy/README.md), rigor: **${selection}**.`;
  return `No Strategy selected yet; see the [Strategy catalog](${prefix}/strategy/README.md).`;
}

// Suggested Goal phrasings for the wizard's radio list (mockup's "Suggested goals") — plain
// templates filled with the application name; "Custom" is always the free-text fallback and is
// not part of this list.
export function suggestedGoals(name) {
  return [
    `Build the initial ${name} application from requirements.`,
    `Define and validate the ${name} application requirements.`,
    `Prototype the ${name} application.`,
    `Extend an existing ${name} application.`,
  ];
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

// What the git step needs to show/decide BEFORE the user commits to an answer: is this folder
// already inside a repository, and if so, what's its current branch. Both the CLI (which only
// ever auto-detects) and the wizard (which shows this as the pre-selected radio/branch state)
// call this with the same result.
export function detectGit(project) {
  if (!haveGit()) return { gitAvailable: false, insideRepo: false, currentBranch: null };
  const insideRepo = git(project, ['rev-parse', '--is-inside-work-tree']).status === 0;
  const currentBranch = insideRepo ? gitOut(project, ['branch', '--show-current']) : null;
  return { gitAvailable: true, insideRepo, currentBranch };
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
    if (git(project, ['rev-parse', '--is-inside-work-tree']).status === 0) return { freshRepo: false, branchCreated: null }; // already a repo — never double-init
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

function goalMdContents(name, requirements, goalText) {
  const lines = [
    '---', 'type: goal', `title: ${name}`, '---', '',
    '# Goal', '',
    goalText?.trim() || `Build the initial ${name} application from requirements.`, '',
  ];
  return lines.join('\n');
}

export function statusMdContents() {
  return `---\ntype: status\n---\n\n# Status\n\n## Progress\n\nNot started.\n\n## Next\n\nRead the Goal and Specs, then begin.\n`;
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
  return `---\ntype: evidence-package\n---\n\n# Evidence\n\nNothing verified yet. After building the application, run \`mde verify\`: it replaces this page with the verdict, a status table that links to the details (test reports, coverage, the architecture review, the guides in \`app/docs/\`), and the open findings from \`work/current/findings.md\`.\n`;
}

// work/current/findings.md: what verification found (metamodel/work/finding.md). `mde verify` reads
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
function domainMdContents(name, requirements) {
  return `---\ntype: domain\ntitle: ${name}\n---\n\n# Domain\n\n## Purpose\n\n${requirements?.trim() || 'Not yet described.'}\n\n## Scope / Boundaries\n\nNot yet described.\n`;
}

// specs/architecture/overview.md for a new application: the selected architecture and stack (inputs
// for resolving them, see method/metamodel/architecture/README.md) and the stack's Targets in
// scope, which the Strategy's step loop chooses from.
export function architectureOverviewContents(architecture, stack, strategy = null) {
  const targets = strategy !== 'prototype' && stack?.targets?.length
    ? ['## Targets in scope', '', `From the \`${stack.id}\` stack; drop any this application does not use. See \`method/targets/\`.`, '', ...stack.targets.map((t) => `- ${t}`), '']
    : [];
  return [
    '---', 'type: architecture', 'title: Application architecture', '---', '',
    '# Application architecture', '',
    '## Decision or principle', '',
    ...(architecture ? [`Selected architecture: ${architecture.id}.`, ''] : []),
    ...(stack ? [`Selected stack: ${stack.id}.`, ''] : []),
    ...targets,
  ].join('\n');
}

function bootstrapMdContents(name) {
  return `# ${name}\n\nRead mde.json to locate Specs, App, Work, and Method. Follow the bootstrap.md in the referenced Method directory.\n`;
}

function agentsMdContents() {
  return `# AI Agent Instructions\n\nRead \`bootstrap.md\` before doing anything else in this project.\n`;
}

function gitignoreContents() {
  return [
    '# Runtime-generated (created on first save/request; see framework/workbench context.ts)',
    '/logs/', '',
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
 * @param {string} [opts.goal] - free-text Goal (defaults to a generated "Build the initial ... " sentence)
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
    evidence: './evidence',
    method: './method',
    mde: { createdWith: version }, // the tools version that created it; the Method version is method/VERSION.md
  }, null, 2) + '\n');
  fs.mkdirSync(path.join(project, 'specs'), { recursive: true });
  write('bootstrap.md', bootstrapMdContents(name));
  write('AGENTS.md', agentsMdContents());
  write('work/goal.md', goalMdContents(name, opts.requirements, opts.goal));
  const strategyLink = strategyLine(opts.strategy?.id);
  write('work/current/README.md', currentWorkMdContents(strategyLink));
  write('specs/README.md', specsReadmeContents());
  if (opts.strategy?.id !== 'prototype') write('evidence/README.md', evidencePackageContents());
  write('work/current/status.md', statusMdContents());
  write('work/current/findings.md', findingsMdContents());
  write('work/current/questions.md', questionsMdContents());
  fs.mkdirSync(path.join(project, 'work', 'current', 'notes'), { recursive: true });
  fs.mkdirSync(path.join(project, 'work', 'current', 'reviews'), { recursive: true });
  fs.mkdirSync(path.join(project, 'work', 'current', 'logs'), { recursive: true });
  write('specs/requirements/domain.md', domainMdContents(name, opts.requirements));
  if (opts.architecture || opts.stack) write('specs/architecture/overview.md', architectureOverviewContents(opts.architecture, opts.stack, opts.strategy?.id));
  const gitignorePath = path.join(project, '.gitignore');
  if (!isFile(gitignorePath)) write('.gitignore', gitignoreContents());

  let committed = false;
  if (opts.gitOptions?.commit !== false && opts.gitOptions?.mode !== 'none') {
    committed = baselineCommit(project, 'mde init');
  }

  return { ok: true, created, freshRepo, branchCreated, committed, name };
}
