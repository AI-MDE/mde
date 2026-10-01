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
  frameworkVersion, haveGit, currentWorkMdContents, questionsMdContents, specsReadmeContents, statusMdContents,
} from './app-scaffold.mjs';
import { hashFile, listMethodFiles, readBaseline, writeBaseline } from './method-baseline.mjs';

export const UPDATE_AI_PROMPT = 'MDE method has been updated, can you analyze the impact on the app?';
const GIT_TIMEOUT_MS = 10_000;

const posix = (p) => p.split(path.sep).join('/');
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const toFsPath = (base, rel) => path.join(base, ...rel.split('/'));
const write = (file, contents) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, contents); };

/**
 * Classifies every Method file. `baseline` is readBaseline() of the application's copy (or null).
 * Files the application authored itself (not shipped, not in the baseline) are ignored.
 */
export function planMethodUpdate(localDir, canonicalDir, baseline) {
  const local = new Set(listMethodFiles(localDir));
  const upstream = new Set(listMethodFiles(canonicalDir));
  const base = baseline?.files ?? null;
  const plan = { added: [], updated: [], unchanged: [], localOnly: [], conflicts: [], unknownBaseline: [], removedUpstream: [], removedLocally: [] };
  for (const rel of upstream) {
    const upstreamHash = hashFile(toFsPath(canonicalDir, rel));
    if (!local.has(rel)) {
      (base && rel in base ? plan.removedLocally : plan.added).push(rel);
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
  return plan;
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
          if (!/^---\s*\r?\n/.test(text)) text = `---\ntype: current-work\n---\n\n${text}`;
          write(readme, text);
          fs.rmSync(legacy);
        },
      });
    } else {
      const link = isFile(path.join(workDir, 'strategy.md')) ? '[Strategy](../strategy.md)' : 'No Strategy selected.';
      actions.push({ kind: 'create', path: relOf(readme), apply() { write(readme, currentWorkMdContents(link)); } });
    }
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
  if (plan.localOnly.length) {
    lines.push('## Changed only in this application', '',
      'MDE has not changed these. They are local improvements; port any worth sharing to the MDE source Method.', '',
      list(plan.localOnly), '');
  }
  if (plan.removedUpstream.length) lines.push('## Removed upstream', '', 'MDE no longer ships these; they were left in place.', '', list(plan.removedUpstream), '');
  if (plan.removedLocally.length) lines.push('## Removed here', '', 'These were deleted from this application\'s Method and were not restored.', '', list(plan.removedLocally), '');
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
 */
export function updateApp({ project, frameworkDir, dryRun = false, commit = true }) {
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
  const from = manifest.mde?.methodBasedOn ?? baseline?.version ?? 'unknown';
  const to = frameworkVersion(frameworkDir);
  const plan = planMethodUpdate(methodDir, canonicalDir, baseline);
  const layout = planLayout(project, manifest);
  const needsReview = plan.conflicts.length + plan.unknownBaseline.length + plan.localOnly.length + plan.removedUpstream.length + plan.removedLocally.length > 0;
  const result = {
    ok: true, project, dryRun, from, to, methodRel, baselineKnown: Boolean(baseline), plan,
    layout: layout.map(({ kind, path: p, from: f }) => ({ kind, path: p, ...(f ? { from: f } : {}) })),
    versionChanged: from !== to, reportPath: null, committed: false, commitNote: null,
  };
  result.changed = plan.added.length + plan.updated.length + layout.length > 0 || result.versionChanged;
  if (dryRun) return result;

  const touched = new Set();
  const touch = (rel) => touched.add(rel);

  for (const rel of [...plan.added, ...plan.updated]) {
    const target = toFsPath(methodDir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(toFsPath(canonicalDir, rel), target);
    touch(`${methodRel}/${rel}`);
  }

  // The baseline records, per file, what the application's copy was last known to match.
  const upstreamFiles = new Set(listMethodFiles(canonicalDir));
  const files = {};
  for (const rel of upstreamFiles) {
    const matches = [...plan.added, ...plan.updated, ...plan.unchanged].includes(rel);
    if (matches) files[rel] = hashFile(toFsPath(canonicalDir, rel));
    else if (baseline?.files[rel] !== undefined) files[rel] = baseline.files[rel];
  }
  writeBaseline(methodDir, to, files);
  touch(`${methodRel}/.mde-method.json`);

  for (const action of layout) { action.apply(); touch(action.path); if (action.from) touch(action.from); }

  if (needsReview) {
    const stamp = `${from}-to-${to}-${new Date().toISOString().slice(0, 10)}`;
    const reportDir = path.join(path.resolve(project, manifest.work), 'current', 'method-update');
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

  if (manifest.mde?.methodBasedOn !== to) {
    manifest.mde = { ...(manifest.mde || {}), methodBasedOn: to };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    touch('mde.json');
  }

  if (commit && touched.size) {
    const committed = commitTouched(project, [...touched], `MDE method update: ${from} -> ${to}`);
    result.committed = committed.committed;
    result.commitNote = committed.reason ?? null;
  }
  return result;
}
