// The Goal's Targets and how far each has come (work/targets.json; method/metamodel/work/targets.md):
//
//   { "targets": [ids] | "pending", "leftOut": { id: reason }, "scope": "whole" | { "capabilities": [...] },
//     "slices": [ { "id", "scope": { "capabilities", "useCases" } | null, "stage", "deferred": [...],
//                   "targets": { id: { "completedAt", "verifiedAt", "auditedAt" } } } ],
//     "waived": [ { "item" | "check", "reason", "by", "date" } ] }
//
// The last slice is the current one. Each date is written by whoever earns it: completedAt by the
// agent when the Target's work in the slice is done, verifiedAt by `mde verify` when all of a
// completed Target's evidence passes, auditedAt by `mde audit` when a second agent has judged it.
//
// An application from before the file (legacy) is read from where these lived: work/goal.md's front
// matter (targets, leftOut, scope), work/current/README.md's stage, and work/current/scope.json
// (deferred, waived). It has no dates, so every Target whose stage is reached is graded, as before.
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const workDir = (project, manifest) => path.resolve(project, manifest.work || 'work');
export const targetsFile = (project, manifest = {}) => path.join(workDir(project, manifest), 'targets.json');

const scopeOf = (s) => (s && typeof s === 'object' && Array.isArray(s.capabilities) && s.capabilities.length ? { capabilities: s.capabilities } : 'whole');
const sliceScope = (s) => {
  if (!s || typeof s !== 'object') return null;
  const out = {};
  if (Array.isArray(s.capabilities) && s.capabilities.length) out.capabilities = s.capabilities;
  if (Array.isArray(s.useCases) && s.useCases.length) out.useCases = s.useCases;
  return Object.keys(out).length ? out : null;
};
const leftOutOf = (v) => (Array.isArray(v) ? Object.fromEntries(v.map((id) => [String(id), ''])) : v && typeof v === 'object' ? v : {});

/** The work's Targets, scope, slices and waivers; `legacy` when read from the files before work/targets.json. */
export function readWorkTargets(project, manifest = {}, frontMatter) {
  const file = targetsFile(project, manifest);
  const json = readJson(file);
  if (json) {
    const slices = (Array.isArray(json.slices) ? json.slices : []).map((s, i) => ({
      id: String(s?.id ?? i + 1), scope: sliceScope(s?.scope), stage: s?.stage || null,
      deferred: Array.isArray(s?.deferred) ? s.deferred.filter((d) => Array.isArray(d?.items)) : [],
      targets: s?.targets && typeof s.targets === 'object' ? s.targets : {},
    }));
    return {
      file, exists: true, legacy: false,
      targets: Array.isArray(json.targets) ? json.targets : json.targets === 'pending' ? 'pending' : null,
      leftOut: leftOutOf(json.leftOut), scope: scopeOf(json.scope), slices, current: slices.at(-1) || null,
      waived: Array.isArray(json.waived) ? json.waived : [],
    };
  }
  // Legacy: where these lived before work/targets.json.
  const work = workDir(project, manifest);
  const goal = frontMatter(read(path.join(work, 'goal.md')));
  const stage = frontMatter(read(path.join(work, 'current', 'README.md'))).stage || null;
  const scope = readJson(path.join(work, 'current', 'scope.json'));
  // An older scope.json named its slice in prose (`slice`): kept as the slice's name.
  const current = { id: typeof scope?.slice === 'string' && scope.slice ? scope.slice : 'current', scope: null, stage, deferred: Array.isArray(scope?.deferred) ? scope.deferred.filter((d) => Array.isArray(d?.items)) : [], targets: {} };
  return {
    file, exists: false, legacy: true,
    targets: Array.isArray(goal.targets) ? goal.targets : goal.targets === 'pending' ? 'pending' : null,
    leftOut: leftOutOf(goal.leftOut), scope: scopeOf(goal.scope), slices: [current], current,
    waived: Array.isArray(scope?.waived) ? scope.waived : [],
  };
}

/**
 * Writes `field` (verifiedAt, auditedAt, completedAt) = `date` for the Targets `ids` in the current
 * slice of work/targets.json. Nothing is written without the file (a legacy application). Returns the ids written.
 */
export function stampTargets(project, manifest, ids, field, date) {
  const file = targetsFile(project, manifest);
  const json = readJson(file);
  if (!json || !Array.isArray(json.slices) || !json.slices.length || !ids.length) return [];
  const slice = json.slices.at(-1);
  slice.targets = slice.targets && typeof slice.targets === 'object' ? slice.targets : {};
  for (const id of ids) slice.targets[id] = { ...(slice.targets[id] || {}), [field]: date };
  fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
  return ids;
}

/** The legacy files, as one work/targets.json (`mde update-app` writes it once; the old fields are then removed by the agent). */
export function migratedWorkTargets(project, manifest = {}, frontMatter) {
  const w = readWorkTargets(project, manifest, frontMatter);
  const slice = { id: '1', ...(w.current?.stage ? { stage: w.current.stage } : {}), ...(w.current?.deferred?.length ? { deferred: w.current.deferred } : {}), targets: {} };
  return { targets: w.targets ?? 'pending', leftOut: w.leftOut, scope: w.scope, slices: [slice], waived: w.waived };
}
