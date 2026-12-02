// `mde update-app`: bring an existing application up to the installed MDE version.
//
// An application owns its copy of the Method (method/), so an update never replaces it
// wholesale. Per file it compares three things — what the application has, what the installed MDE
// ships, and the baseline recorded when the file was installed (see method-baseline.mjs):
//   - upstream changed, the application did not  -> updated
//   - missing here, shipped upstream             -> added
//   - the application changed it, upstream did not -> kept (reported as a local change)
//   - both changed it                            -> kept, with upstream's version saved for review
//   - no baseline to tell who changed it         -> kept, with upstream's version saved for review
// It also adds the files newer MDE versions put in an application's layout (work/current/README.md,
// questions.md, specs/README.md) when they are missing, migrating the older work/current.md.
// It never calls the AI; it prints a prompt for the user to hand to theirs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolveMdeDirectory } from '../paths.mjs';
import {
  frameworkVersion, haveGit, RETIRED_COMMAND_FILE, currentWorkMdContents, questionsMdContents, specsReadmeContents, statusMdContents, evidencePackageContents, findingsMdContents, strategyLine, STRATEGY_FOR_RIGOR,
} from './app-scaffold.mjs';
import { hashFile, listMethodFiles, readBaseline, writeBaseline, methodVersion } from './method-baseline.mjs';
import { migratedWorkTargets } from './work-targets.mjs';
import { frontMatter, STAGES, catalogue } from './evidence-outline.mjs';

// What to tell the user when they ran the tool themselves: the agent's `mde update` does the rest
// (method/commands/update.md): merging, reading the CHANGELOG, bringing the application in line.
export const UPDATE_AI_PROMPT = 'mde update';
const GIT_TIMEOUT_MS = 10_000;

const posix = (p) => p.split(path.sep).join('/');
// Work used to link a Strategy by rigor: first one file per rigor (defaults/strategies/soft.md),
// then the one Guided Strategy with its rigor (strategy/README.md, rigor: **soft**). Now each
// Strategy is its own file: soft became Guided, strong became Controlled.
const OLD_STRATEGY_LINKS = [
  /\[[^\]]*\]\(([^)]*?)defaults\/strategies\/([a-z][a-z0-9-]*)\.md\)\.?/,
  /\[[^\]]*\]\(([^)]*?)strategy\/README\.md\),\s*rigor:\s*\*\*([a-z][a-z0-9-]*)\*\*\.?/,
  /No Strategy selected yet; see the \[Strategy catalog\]\(([^)]*?)strategy\/README\.md\)\.()/,
];
const rewriteStrategyLinks = (text) => OLD_STRATEGY_LINKS.reduce(
  (t, re) => t.replace(re, (match, prefix, rigor) => {
    const line = strategyLine(rigor && (STRATEGY_FOR_RIGOR[rigor] || 'guided'), prefix.replace(/\/$/, '') || '.');
    return match.endsWith('.') ? line : line.replace(/\.$/, ''); // keep the sentence's own punctuation
  }), text);
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const toFsPath = (base, rel) => path.join(base, ...rel.split('/'));
const write = (file, contents) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, contents); };

// Method folders update-app does not sync (none at the moment; features/ and targets/ were held
// back while their future was undecided). An excluded folder is neither added, updated nor removed
// in an application, and its baseline entries are kept, so including it again later loses nothing.
export const EXCLUDED_FROM_UPDATE = [];
const isExcluded = (rel) => EXCLUDED_FROM_UPDATE.some((prefix) => rel.startsWith(prefix));


/**
 * Classifies every Method file. `baseline` is readBaseline() of the application's copy (or null).
 * Files the application authored itself (not shipped, not in the baseline) are ignored, and so are
 * the folders in EXCLUDED_FROM_UPDATE.
 */
export function planMethodUpdate(localDir, canonicalDir, baseline) {
  const local = new Set(listMethodFiles(localDir).filter((rel) => !isExcluded(rel)));
  const upstream = new Set(listMethodFiles(canonicalDir).filter((rel) => !isExcluded(rel)));
  const base = baseline?.files ?? null;
  const plan = { added: [], updated: [], unchanged: [], localOnly: [], conflicts: [], unknownBaseline: [], removedUpstream: [], removedLocally: [], restored: [] };
  for (const rel of upstream) {
    const upstreamHash = hashFile(toFsPath(canonicalDir, rel));
    if (!local.has(rel)) {
      // Deleted here: the deletion stands only while MDE ships the same content that was deleted.
      // When MDE has changed the file since, the new version is restored (and reported): the
      // application deleted an older version, not this one.
      if (!base || !(rel in base)) plan.added.push(rel);
      else if (upstreamHash === base[rel]) plan.removedLocally.push(rel);
      else { plan.added.push(rel); plan.restored.push(rel); }
      continue;
    }
    const localHash = hashFile(toFsPath(localDir, rel));
    if (localHash === upstreamHash) { plan.unchanged.push(rel); continue; }
    const baseHash = base?.[rel];
    if (baseHash === undefined) plan.unknownBaseline.push(rel);
    else if (localHash === baseHash) plan.updated.push(rel);
    else if (upstreamHash === baseHash) plan.localOnly.push(rel);
    else plan.conflicts.push(rel);
  }
  for (const rel of local) if (!upstream.has(rel) && base && rel in base) plan.removedUpstream.push(rel);
  // Moves: a definition gone from one path that reappears at exactly one new upstream path with the
  // same type id (e.g. metamodel/entity.md -> metamodel/requirements/model/entity.md). Without this, the
  // application would keep the old file and gain the new one: two definitions of the same type.
  plan.moved = []; plan.movedChanged = [];
  const groupById = (list) => {
    const byId = new Map();
    for (const rel of list) { const id = typeIdOf(rel); if (id) byId.set(id, [...(byId.get(id) || []), rel]); }
    return byId;
  };
  // Among same-id candidates, the one sharing the longest folder prefix with the new path; none if tied.
  const closest = (to, candidates) => {
    const shared = (a) => { const x = a.split('/'), y = to.split('/'); let n = 0; while (n < x.length - 1 && x[n] === y[n]) n++; return n; };
    const ranked = candidates.map((c) => [shared(c), c]).sort((a, b) => b[0] - a[0]);
    return ranked.length === 1 || ranked[0][0] > ranked[1][0] ? ranked[0][1] : null;
  };
  const pair = (from, to) => {
    const localHash = hashFile(toFsPath(localDir, from));
    const unchanged = (base?.[from] !== undefined && localHash === base[from]) || localHash === hashFile(toFsPath(canonicalDir, to));
    (unchanged ? plan.moved : plan.movedChanged).push({ from, to });
    plan.added.splice(plan.added.indexOf(to), 1);
    const r = plan.removedUpstream.indexOf(from);
    if (r >= 0) plan.removedUpstream.splice(r, 1);
  };
  const isGone = (rel) => local.has(rel) && !upstream.has(rel);
  // Whole folders MDE moved: matched by path, whatever the file type.
  for (const to of [...plan.added]) {
    const move = FOLDER_MOVES.find(([, newPrefix]) => to.startsWith(newPrefix));
    const from = move && `${move[0]}${to.slice(move[1].length)}`;
    if (from && isGone(from)) pair(from, to);
  }
  // Single definitions MDE moved: matched by type id, which only Meta-model type definitions have
  // (a Target named `integration.md` is not a moved `metamodel/integration.md`).
  const inModel = (rel) => rel.startsWith('metamodel/');
  const gone = groupById([...local].filter((rel) => inModel(rel) && isGone(rel) && !plan.moved.some((m) => m.from === rel) && !plan.movedChanged.some((m) => m.from === rel)));
  for (const [id, targets] of groupById(plan.added.filter(inModel))) {
    if (targets.length !== 1 || !gone.has(id)) continue;
    const to = targets[0];
    const from = closest(to, gone.get(id));
    if (from) pair(from, to);
  }
  // A file MDE no longer ships, and did not move: it is MDE's own copy, so it is removed when the
  // application never changed it since the baseline. A changed one is kept and reported; a file
  // with no baseline entry is the application's own and is left alone.
  plan.retired = plan.removedUpstream.filter((rel) => hashFile(toFsPath(localDir, rel)) === base[rel]);
  plan.removedUpstream = plan.removedUpstream.filter((rel) => !plan.retired.includes(rel));
  return plan;
}

// The type id a Markdown definition stands for: its filename, or for a folder README the folder name.
// Folders the Method moved, [old prefix, new prefix], relative to method/. Files in them are paired
// by path, so a moved file never shows up as one removed and one added.
const FOLDER_MOVES = [
  ['defaults/architecture/', 'architecture/'],
  ['defaults/stacks/', 'stacks/'],
];

function removeEmptyDirs(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;
  for (const entry of fs.readdirSync(dir)) removeEmptyDirs(path.join(dir, entry));
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

function typeIdOf(rel) {
  if (!rel.endsWith('.md')) return null;
  const parts = rel.split('/');
  const name = parts.pop();
  if (name === 'README.md') return parts.length ? parts[parts.length - 1] : null;
  return name.slice(0, -3);
}

// Moves a Markdown file and rewrites its relative links so they still reach the same targets.
function moveRebasing(from, to) {
  const fromDir = path.dirname(from), toDir = path.dirname(to);
  const text = fs.readFileSync(from, 'utf8').replace(/\]\(([^)\s#]+)(#[^)\s]*)?\)/g, (whole, target, anchor = '') => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('/')) return whole;
    return `](${posix(path.relative(toDir, path.resolve(fromDir, target))) || '.'}${anchor})`;
  });
  write(to, text);
  fs.rmSync(from);
}

// Removes top-level keys (and their indented lines) from a Markdown file's front matter.
function withoutFrontMatterKeys(text, keys) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return text;
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const out = [];
  let dropping = false;
  for (const line of m[1].split(/\r?\n/)) {
    const top = line.match(/^([A-Za-z_][\w-]*):/);
    if (top) dropping = keys.includes(top[1]);
    else if (!/^\s/.test(line)) dropping = false;
    if (!dropping) out.push(line);
  }
  return `---${nl}${out.join(nl)}${nl}---${text.slice(m[0].length)}`;
}

// Sets a top-level front matter key to `lines` (its own line first, then any indented ones), replacing it if present.
function withFrontMatterKey(text, key, lines) {
  const m = withoutFrontMatterKeys(text, [key]).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return text;
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const kept = withoutFrontMatterKeys(text, [key]);
  return `---${nl}${m[1]}${nl}${lines.join(nl)}${nl}---${kept.slice(m[0].length)}`;
}

// Files the current layout expects that this application lacks. Never overwrites anything.
function planLayout(project, manifest) {
  const specsDir = path.resolve(project, manifest.specs);
  const workDir = path.resolve(project, manifest.work);
  const methodDir = path.resolve(project, manifest.method);
  const relOf = (abs) => posix(path.relative(project, abs));
  const actions = [];

  const readme = path.join(workDir, 'current', 'README.md');
  if (!isFile(readme)) {
    const legacy = path.join(workDir, 'current.md');
    if (isFile(legacy)) {
      actions.push({
        kind: 'migrate', path: relOf(readme), from: relOf(legacy),
        apply() {
          let text = fs.readFileSync(legacy, 'utf8');
          text = text.replace(/\]\(\.\.\//g, '](../../'); // one directory deeper now
          text = rewriteStrategyLinks(text);
          if (!/^---\s*\r?\n/.test(text)) text = `---\ntype: current-work\n---\n\n${text}`;
          write(readme, text);
          fs.rmSync(legacy);
        },
      });
    } else {
      const link = isFile(path.join(workDir, 'strategy.md')) ? '[Strategy](../strategy.md)' : strategyLine(null);
      actions.push({ kind: 'create', path: relOf(readme), apply() { write(readme, currentWorkMdContents(link)); } });
    }
  }
  // Rewrite an older Strategy link to the Strategy's own file. (An older work/current.md gets
  // the same rewrite as it is moved, above.)
  if (isFile(readme) && OLD_STRATEGY_LINKS.some((re) => re.test(fs.readFileSync(readme, 'utf8')))) {
    actions.push({
      kind: 'update', path: relOf(readme), note: 'links the Strategy file',
      apply() { write(readme, rewriteStrategyLinks(fs.readFileSync(readme, 'utf8'))); },
    });
  }
  // Controlled is retired (Method 0.3.165): a Goal, or Current Work, that names it is Guided.
  const namesControlled = (text) => /^strategy:\s*controlled\s*$/m.test(text) || /strategy\/controlled\.md/.test(text);
  for (const file of [path.join(workDir, 'goal.md'), readme]) {
    if (!isFile(file) || !namesControlled(fs.readFileSync(file, 'utf8'))) continue;
    actions.push({
      kind: 'update', path: relOf(file), note: 'Controlled is retired: the Strategy is Guided',
      apply() {
        write(file, fs.readFileSync(file, 'utf8')
          .replace(/^strategy:\s*controlled\s*$/m, 'strategy: guided')
          .replace(/\[Controlled( Strategy)?\]\(([^)]*?)strategy\/controlled\.md\)/g, (m, suffix, prefix) => `[Guided${suffix || ''}](${prefix}strategy/guided.md)`));
      },
    });
  }
  // The Goal's Targets and what has been done to each move into work/targets.json, a record per
  // Target and scope (method/metamodel/work/progress/targets.md): from work/goal.md's front matter (targets,
  // leftOut), work/current/README.md's stage, and work/current/scope.json, which are then removed;
  // or from the file's first shape ({ targets, leftOut, scope, slices }). The Goal's scope stays in,
  // or goes back to, work/goal.md.
  const targetsJson = path.join(workDir, 'targets.json');
  const goalMd = path.join(workDir, 'goal.md');
  const firstShape = (() => { try { const j = JSON.parse(fs.readFileSync(targetsJson, 'utf8')); return Array.isArray(j.slices) || Array.isArray(j.targets) || j.targets === 'pending' ? j : null; } catch { return null; } })();
  const cat = catalogue(project, manifest);
  const migrate = () => migratedWorkTargets(project, manifest, frontMatter, { stages: STAGES, stageOf: (id) => cat.get(id)?.stage || null });
  if (!isFile(targetsJson)) {
    const scopeJson = path.join(workDir, 'current', 'scope.json');
    actions.push({
      kind: 'migrate', path: relOf(targetsJson), from: [goalMd, readme, scopeJson].filter(isFile).map(relOf).join(', ') || 'nothing',
      apply() {
        write(targetsJson, `${JSON.stringify(migrate(), null, 2)}\n`);
        if (isFile(goalMd)) write(goalMd, withoutFrontMatterKeys(fs.readFileSync(goalMd, 'utf8'), ['targets', 'leftOut']));
        if (isFile(readme)) write(readme, withoutFrontMatterKeys(fs.readFileSync(readme, 'utf8'), ['stage']));
        if (isFile(scopeJson)) fs.rmSync(scopeJson);
      },
    });
  } else if (firstShape) {
    actions.push({
      kind: 'migrate', path: relOf(targetsJson), from: `${relOf(targetsJson)} (its first shape)`,
      apply() {
        write(targetsJson, `${JSON.stringify(migrate(), null, 2)}\n`);
        const caps = firstShape.scope?.capabilities;
        if (Array.isArray(caps) && caps.length && isFile(goalMd)) write(goalMd, withFrontMatterKey(fs.readFileSync(goalMd, 'utf8'), 'scope', ['scope:', `  capabilities: [${caps.join(', ')}]`]));
      },
    });
  }
  const status = path.join(workDir, 'current', 'status.md');
  if (!isFile(status)) actions.push({ kind: 'create', path: relOf(status), apply() { write(status, statusMdContents()); } });
  const questions = path.join(workDir, 'current', 'questions.md');
  if (!isFile(questions)) actions.push({ kind: 'create', path: relOf(questions), apply() { write(questions, questionsMdContents()); } });
  const specsReadme = path.join(specsDir, 'README.md');
  if (!isFile(specsReadme)) {
    const modelRel = posix(path.relative(specsDir, path.join(methodDir, 'metamodel')));
    actions.push({ kind: 'create', path: relOf(specsReadme), apply() { write(specsReadme, specsReadmeContents(modelRel)); } });
  }
  // The Evidence area: declared in mde.json, with its entry page.
  if (typeof manifest.evidence !== 'string' || !manifest.evidence.trim()) {
    const manifestPath = path.join(project, 'mde.json');
    actions.push({
      kind: 'update', path: 'mde.json', note: 'adds the evidence area',
      apply() { manifest.evidence = './evidence'; fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n'); },
    });
  }
  const evidenceDir = path.resolve(project, manifest.evidence || 'evidence');
  const evidenceReadme = path.join(evidenceDir, 'README.md');
  if (!isFile(evidenceReadme)) actions.push({ kind: 'create', path: relOf(evidenceReadme), apply() { write(evidenceReadme, evidencePackageContents()); } });
  // Findings belong to Work, and the guides to the App area's docs/; older applications kept both in evidence/.
  // Moved only when the new place is free, with their relative links rewritten for it.
  const findings = path.join(workDir, 'current', 'findings.md');
  const oldFindings = path.join(evidenceDir, 'findings.md');
  if (!isFile(findings)) {
    if (isFile(oldFindings)) actions.push({ kind: 'migrate', path: relOf(findings), from: relOf(oldFindings), apply() { moveRebasing(oldFindings, findings); } });
    else actions.push({ kind: 'create', path: relOf(findings), apply() { write(findings, findingsMdContents()); } });
  }
  const oldDocs = path.join(evidenceDir, 'docs');
  if (fs.existsSync(oldDocs) && fs.statSync(oldDocs).isDirectory()) {
    for (const name of fs.readdirSync(oldDocs).filter((n) => /guide.*\.md$/i.test(n))) {
      const target = path.resolve(project, manifest.app || 'app', 'docs', name);
      if (!isFile(target)) actions.push({ kind: 'migrate', path: relOf(target), from: relOf(path.join(oldDocs, name)), apply() { moveRebasing(path.join(oldDocs, name), target); } });
    }
  }
  // Workbench settings belong at the project root, beside mde.json, not in the App area. Their
  // paths are already relative to the root, so the file moves unchanged.
  const rootWorkbench = path.join(project, 'workbench.json');
  const appWorkbench = path.resolve(project, manifest.app, 'workbench.json');
  if (appWorkbench !== rootWorkbench && isFile(appWorkbench) && !isFile(rootWorkbench)) {
    actions.push({
      kind: 'migrate', path: 'workbench.json', from: relOf(appWorkbench),
      apply() { fs.renameSync(appWorkbench, rootWorkbench); },
    });
  }
  return actions;
}

function reportMarkdown({ from, to, stamp, plan, relUpstreamDir, methodRel }) {
  const list = (items) => items.map((f) => `- \`${methodRel}/${f}\``).join('\n');
  const compare = (f) => `  - compare: \`git diff --no-index ${methodRel}/${f} ${relUpstreamDir}/${f}\``;
  const lines = [
    `# MDE method update — ${from} → ${to}`,
    '',
    `Written by \`mde update-app\` (${stamp}). The files below were **not** changed: each needs a decision.`,
    '',
  ];
  if (plan.conflicts.length) {
    lines.push('## Changed here and upstream', '',
      'Both this application and MDE changed these. Upstream\'s version is saved next to this report.', '',
      ...plan.conflicts.flatMap((f) => [`- \`${methodRel}/${f}\``, compare(f)]), '');
  }
  if (plan.unknownBaseline.length) {
    lines.push('## Differs from the installed Method, origin unknown', '',
      'This application has no record of how these files were installed, so who changed them cannot be told. Upstream\'s version is saved next to this report.', '',
      ...plan.unknownBaseline.flatMap((f) => [`- \`${methodRel}/${f}\``, compare(f)]), '');
  }
  if (plan.movedChanged.length) {
    lines.push('## Moved upstream, changed here', '',
      'MDE moved these files. Your changed copy was left at its old path and the upstream version was added at the new one. Merge your changes into the new file, then delete the old one.', '',
      ...plan.movedChanged.flatMap((m) => [`- \`${methodRel}/${m.from}\` → \`${methodRel}/${m.to}\``, `  - compare: \`git diff --no-index ${methodRel}/${m.from} ${methodRel}/${m.to}\``]), '');
  }
  if (plan.localOnly.length) {
    lines.push('## Changed only in this application', '',
      'MDE has not changed these. They are local improvements; port any worth sharing to the MDE source Method.', '',
      list(plan.localOnly), '');
  }
  if (plan.removedUpstream.length) lines.push('## Removed upstream', '', 'MDE no longer ships these, but they were changed here, so they were left in place: delete them, or keep them as your own.', '', list(plan.removedUpstream), '');
  if (plan.removedLocally.length) lines.push('## Removed here', '', 'These were deleted from this application\'s Method and were not restored.', '', list(plan.removedLocally), '');
  if (plan.restored.length) lines.push('## Restored', '', 'These were deleted from this application\'s Method, but MDE has changed them since, so the new version was added. Delete them again if this application does not want them.', '', list(plan.restored), '');
  lines.push('## What to do', '',
    '1. For each file above, merge the two versions by hand (or decide to keep yours), then save the result in the application\'s `method/`.',
    '2. When a file equals upstream\'s version, the next `mde update-app` records it as up to date.',
    '3. Re-run `mde update-app` to confirm nothing is left. Delete this report once every file is resolved.', '');
  return lines.join('\n');
}

// --- git (commit only what the update touched) ------------------------------------------------

function git(project, args, input) {
  return spawnSync('git', ['-C', project, ...args], { encoding: 'utf8', timeout: GIT_TIMEOUT_MS, input });
}

function commitTouched(project, paths, message) {
  if (!haveGit() || git(project, ['rev-parse', '--is-inside-work-tree']).status !== 0) return { committed: false, reason: 'not a git repository' };
  const nul = (items) => items.join('\0') + '\0';
  // Paths the repository ignores cannot be added.
  const ignored = new Set((git(project, ['check-ignore', '--stdin', '-z'], nul(paths)).stdout || '').split('\0').filter(Boolean));
  const addable = paths.filter((p) => !ignored.has(p));
  if (!addable.length) return { committed: false, reason: 'nothing to commit' };
  if (git(project, ['add', '-A', '--pathspec-from-file=-', '--pathspec-file-nul'], nul(addable)).status !== 0) return { committed: false, reason: 'git add failed' };
  // Of everything staged (possibly including the user's own staged work), commit only what this update added.
  const ours = new Set(addable);
  const staged = (git(project, ['diff', '--cached', '--name-only', '--relative', '-z']).stdout || '').split('\0').filter((p) => p && ours.has(p));
  if (!staged.length) return { committed: false, reason: 'nothing to commit' };
  const result = git(project, ['commit', '-q', '-m', message, '--pathspec-from-file=-', '--pathspec-file-nul'], nul(staged));
  return result.status === 0 ? { committed: true } : { committed: false, reason: 'git commit failed (is user.name / user.email set?)' };
}

/**
 * @param {object} opts
 * @param {string} opts.project - the application folder (contains mde.json)
 * @param {string} opts.frameworkDir - the installed MDE (package root)
 * @param {boolean} [opts.dryRun] - report what would change, write nothing
 * @param {boolean} [opts.commit] - commit the files the update touched (default true; needs a git repository)
 * @param {boolean} [opts.allowDowngrade] - go back to an older Method on purpose (refused otherwise)
 * @param {string|null} [opts.sourceMethodDir] - the Method the installed copy was built from, when MDE runs from a build in a source checkout
 */
export function updateApp({ project, frameworkDir, dryRun = false, commit = true, allowDowngrade = false, sourceMethodDir = null }) {
  project = path.resolve(project);
  const manifestPath = path.join(project, 'mde.json');
  if (!isFile(manifestPath)) return { ok: false, code: 2, error: `no mde.json in ${project} — this is not an MDE application. Run 'mde init' first.` };
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (e) { return { ok: false, code: 1, error: `mde.json is not valid JSON: ${e.message}` }; }
  if (manifest.type !== 'mde' || ['specs', 'work', 'method'].some((k) => typeof manifest[k] !== 'string' || !manifest[k].trim())) {
    return { ok: false, code: 1, error: 'mde.json must declare type "mde" and Specs, Work, and Method paths.' };
  }

  const methodDir = path.resolve(project, manifest.method);
  const canonicalDir = path.join(resolveMdeDirectory(frameworkDir), 'method');
  const methodRel = posix(path.relative(project, methodDir));
  if (!methodRel || methodRel.startsWith('..') || path.isAbsolute(methodRel) || path.relative(methodDir, canonicalDir) === '') {
    return { ok: false, code: 1, error: `This application's Method (${methodDir}) is not a copy inside the application, so there is nothing to update here. update-app updates an application-owned method/.` };
  }

  const baseline = readBaseline(methodDir);
  // Method versions come from each Method's VERSION.md; older applications fall back to what they recorded.
  const from = methodVersion(methodDir) ?? manifest.mde?.methodBasedOn ?? baseline?.version ?? 'unknown';
  const to = methodVersion(canonicalDir) ?? frameworkVersion(frameworkDir);
  // The installed copy is a build's snapshot of the source Method: a copy older than its source
  // would give the application a Method that is not the current one.
  const source = sourceMethodDir ? methodVersion(sourceMethodDir) : null;
  if (source && to && source !== to) {
    return { ok: false, code: 1, error: `The installed MDE's Method (${to}, in ${canonicalDir}) is not its source's (${source}, in ${sourceMethodDir}): it is only as new as the last build. Run \`npm run build\` in mde/tools, then update again.` };
  }
  // An update never takes an application back to an older Method, unless asked to.
  if (!allowDowngrade && compareMethodVersions(to, from) < 0) {
    return { ok: false, code: 1, error: `The installed MDE carries Method ${to}, older than this application's ${from}: updating would take the application back. Install or build the newer MDE, or pass --allow-downgrade to go back on purpose.` };
  }
  const plan = planMethodUpdate(methodDir, canonicalDir, baseline);
  const layout = planLayout(project, manifest);
  const needsReview = plan.conflicts.length + plan.unknownBaseline.length + plan.localOnly.length + plan.removedUpstream.length + plan.removedLocally.length + plan.restored.length + plan.movedChanged.length > 0;
  const result = {
    ok: true, project, dryRun, from, to, methodRel, baselineKnown: Boolean(baseline), plan, excluded: EXCLUDED_FROM_UPDATE,
    layout: layout.map(({ kind, path: p, from: f, note }) => ({ kind, path: p, ...(f ? { from: f } : {}), ...(note ? { note } : {}) })),
    versionChanged: from !== to, reportPath: null, committed: false, commitNote: null,
  };
  // The slash-command files earlier versions wrote for Claude Code: the commands are text now
  // (`mde verify`), so MDE's own are removed; a command file the user wrote is left alone.
  const commandsDir = path.join(project, '.claude', 'commands');
  result.retiredCommands = isDir(commandsDir) ? fs.readdirSync(commandsDir).filter((f) => f.endsWith('.md') && RETIRED_COMMAND_FILE.test(fs.readFileSync(path.join(commandsDir, f), 'utf8'))).map((f) => `.claude/commands/${f}`) : [];
  result.changed = plan.added.length + plan.updated.length + plan.moved.length + plan.movedChanged.length + plan.retired.length + layout.length + result.retiredCommands.length > 0 || result.versionChanged;
  if (dryRun) return result;

  const touched = new Set();
  const touch = (rel) => touched.add(rel);

  for (const rel of [...plan.added, ...plan.updated]) {
    const target = toFsPath(methodDir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(toFsPath(canonicalDir, rel), target);
    touch(`${methodRel}/${rel}`);
  }
  for (const { from, to } of [...plan.moved, ...plan.movedChanged]) {
    const target = toFsPath(methodDir, to);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(toFsPath(canonicalDir, to), target);
    touch(`${methodRel}/${to}`);
  }
  for (const { from } of plan.moved) { fs.rmSync(toFsPath(methodDir, from)); touch(`${methodRel}/${from}`); }
  for (const rel of plan.retired) { fs.rmSync(toFsPath(methodDir, rel)); touch(`${methodRel}/${rel}`); }
  // Folders the removals emptied go too (up to, not including, the Method folder).
  for (const dir of new Set(plan.retired.map((rel) => rel.split('/')[0]))) removeEmptyDirs(toFsPath(methodDir, dir));

  // The baseline records, per file, what the application's copy was last known to match.
  const upstreamFiles = new Set(listMethodFiles(canonicalDir).filter((rel) => !isExcluded(rel)));
  const files = {};
  // Excluded folders keep whatever the baseline recorded for them.
  for (const [rel, hash] of Object.entries(baseline?.files ?? {})) if (isExcluded(rel)) files[rel] = hash;
  for (const rel of upstreamFiles) {
    const matches = [...plan.added, ...plan.updated, ...plan.unchanged, ...plan.moved.map((m) => m.to), ...plan.movedChanged.map((m) => m.to)].includes(rel);
    if (matches) files[rel] = hashFile(toFsPath(canonicalDir, rel));
    else if (baseline?.files[rel] !== undefined) files[rel] = baseline.files[rel];
  }
  // A changed copy left at a moved file's old path stays in the baseline, so later runs keep
  // reporting it (as removed upstream) until it is merged and deleted.
  for (const { from } of plan.movedChanged) files[from] = baseline?.files[from] ?? hashFile(toFsPath(methodDir, from));
  writeBaseline(methodDir, to, files);
  touch(`${methodRel}/.mde-method.json`);

  for (const action of layout) { action.apply(); touch(action.path); if (action.from) touch(action.from); }

  // Only the latest report is kept: each run saves MDE's version of every file still needing a
  // merge, so earlier reports and their copies are superseded (Git keeps them).
  const updateDir = path.join(path.resolve(project, manifest.work), 'current', 'method-update');
  if (fs.existsSync(updateDir)) {
    for (const entry of fs.readdirSync(updateDir)) {
      fs.rmSync(path.join(updateDir, entry), { recursive: true, force: true });
      touch(posix(path.relative(project, path.join(updateDir, entry))));
    }
  }

  if (needsReview) {
    const stamp = `${from}-to-${to}-${new Date().toISOString().slice(0, 10)}`;
    const reportDir = updateDir;
    const reportRel = posix(path.relative(project, reportDir));
    const relUpstreamDir = `${reportRel}/${stamp}-upstream`;
    for (const rel of [...plan.conflicts, ...plan.unknownBaseline]) {
      const target = toFsPath(path.join(project, ...relUpstreamDir.split('/')), rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(toFsPath(canonicalDir, rel), target);
      touch(`${relUpstreamDir}/${rel}`);
    }
    const reportFile = path.join(reportDir, `${stamp}.md`);
    write(reportFile, reportMarkdown({ from, to, stamp, plan, relUpstreamDir, methodRel }));
    result.reportPath = posix(path.relative(project, reportFile));
    touch(result.reportPath);
  }

  // The application's method/VERSION.md (updated above like any Method file) now carries the
  // Method version, so the older mde.json field is removed rather than left to go stale.
  if (manifest.mde && 'methodBasedOn' in manifest.mde) {
    delete manifest.mde.methodBasedOn;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    touch('mde.json');
  }

  for (const f of result.retiredCommands) { fs.rmSync(path.join(project, f), { force: true }); touch(f); }
  if (isDir(commandsDir) && !fs.readdirSync(commandsDir).length) fs.rmdirSync(commandsDir);

  if (commit && touched.size) {
    const committed = commitTouched(project, [...touched], `MDE method update: ${from} -> ${to}`);
    result.committed = committed.committed;
    result.commitNote = committed.reason ?? null;
  }
  return result;
}

/**
 * A Method version against another by their x.y.z (a local suffix, `0.3.120+design-json.4`, is not
 * compared): negative when `a` is older, 0 when the same, positive when newer; 0 when either is not
 * a version (an application from before VERSION.md), so nothing is refused for want of one.
 */
export function compareMethodVersions(a, b) {
  const parse = (v) => /^(\d+)\.(\d+)\.(\d+)/.exec(String(v ?? ''))?.slice(1).map(Number);
  const x = parse(a), y = parse(b);
  if (!x || !y) return 0;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
