// The Goal's Targets and what has been done to each (work/targets.json; method/metamodel/work/progress/targets.md):
//
//   { "<target>": { "<scope>": { "started", "completed", "verified", "audited", "waived": [...], "delayed", "leftOut" } } }
//
// A Target's records, one per scope: "*" for the whole Goal, a capability for a slice of it, or one
// requirement ("use-case:<id>", "page:<id>", "pages", "operation:<Entity>.<op>", "rule:<id>",
// "feature:<id>"). Each date is written by whoever earns it: started and completed by the agent (the
// work begun; done, its loop passing), verified by `mde verify`, audited by the audit. `waived` holds
// the user's waivers of the Target's checks or rows; `delayed` puts that scope off, saying until when
// and why; `leftOut` says the Goal does not take the Target at all, and why. No file, or an empty one:
// the Goal's Targets are not settled yet. The Goal's own scope stays in work/goal.md.
//
// An application from before the file (legacy) is read from where these lived: work/goal.md's front
// matter (targets, leftOut), work/current/README.md's stage, and work/current/scope.json (deferred,
// waived). It has no records, so every Target whose stage is reached is graded, as before. The first
// shape of this file ({ targets, leftOut, scope, slices }) is read too, and `mde update` converts both.
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
const workDir = (project, manifest) => path.resolve(project, manifest.work || 'work');
export const targetsFile = (project, manifest = {}) => path.join(workDir(project, manifest), 'targets.json');

const goalScope = (s) => (s && typeof s === 'object' && Array.isArray(s.capabilities) && s.capabilities.length ? { capabilities: s.capabilities } : 'whole');
const isFirstShape = (json) => json && (Array.isArray(json.slices) || Array.isArray(json.targets) || json.targets === 'pending');
const RECORD_KEYS = ['started', 'completed', 'verified', 'audited', 'waived', 'delayed', 'leftOut'];

/** The first shape ({ targets, leftOut, scope, slices }) as records: its current slice's dates, under "*" or the slice's capabilities. */
function fromFirstShape(json) {
  const out = {};
  const slice = Array.isArray(json.slices) ? json.slices.at(-1) : null;
  const scopes = slice?.scope?.capabilities?.length ? slice.scope.capabilities : ['*'];
  for (const id of Array.isArray(json.targets) ? json.targets : []) {
    const d = slice?.targets?.[id] || {};
    const rec = {};
    if (d.completedAt) { rec.started = d.completedAt; rec.completed = d.completedAt; }
    if (d.verifiedAt) rec.verified = d.verifiedAt;
    if (d.auditedAt) rec.audited = d.auditedAt;
    out[id] = Object.fromEntries(scopes.map((s) => [s, { ...rec }]));
  }
  for (const [id, reason] of Object.entries(json.leftOut || {})) out[id] = { '*': { leftOut: reason || 'left out by the Goal' } };
  for (const d of slice?.deferred || []) for (const item of d.items || []) {
    const t = /^pages?$|^page:/.test(item) ? 'web-ui' : 'api';
    if (out[t]?.['*']?.leftOut) continue;
    out[t] = { ...(out[t] || {}), [item]: { delayed: [d.until && `until ${d.until}`, d.reason].filter(Boolean).join(': ') || 'deferred' } };
  }
  for (const w of json.waived || []) {
    const t = Object.keys(out).find((id) => !out[id]['*']?.leftOut) || 'testing';
    const scope = Object.keys(out[t] || { '*': {} })[0] || '*';
    out[t] = { ...(out[t] || {}), [scope]: { ...(out[t]?.[scope] || {}), waived: [...(out[t]?.[scope]?.waived || []), w] } };
  }
  return out;
}

/**
 * The work's Targets and records, normalized: { file, exists, legacy, scope (the Goal's), targets
 * (the held ids, or 'pending', or null), leftOut { id: reason }, records Map(id → [{ scope, … }]),
 * waived [...], deferred [{ items, until, reason }], sliceScope { capabilities, useCases } | null,
 * stage (legacy only) }.
 */
export function readWorkTargets(project, manifest = {}, frontMatter) {
  const file = targetsFile(project, manifest);
  const work = workDir(project, manifest);
  const goal = frontMatter(read(path.join(work, 'goal.md')));
  let json = readJson(file);
  if (json && isFirstShape(json)) json = fromFirstShape(json);
  if (json && typeof json === 'object') {
    const records = new Map(), leftOut = {}, waived = [], deferred = [];
    // The slice: the capabilities and use cases the records are for. A record for the whole Goal
    // ("*", as the Specs Targets usually are) does not widen another Target's slice.
    const sliceCaps = new Set(), sliceUseCases = new Set();
    for (const [id, scopes] of Object.entries(json)) {
      if (!scopes || typeof scopes !== 'object') continue;
      const list = Object.entries(scopes).map(([scope, r]) => ({ scope, ...Object.fromEntries(RECORD_KEYS.filter((k) => r?.[k] !== undefined).map((k) => [k, r[k]])) }));
      // Left out: the whole Target ("*"), whatever else it holds.
      const out = list.find((r) => r.scope === '*' && r.leftOut) || (list.length && list.every((r) => r.leftOut) ? list[0] : null);
      if (out) { leftOut[id] = out.leftOut; continue; }
      records.set(id, list.filter((r) => !r.leftOut));
      for (const r of list) {
        for (const w of Array.isArray(r.waived) ? r.waived : []) waived.push({ by: 'user', ...w });
        if (r.delayed) { deferred.push({ items: [r.scope === '*' ? `target:${id}` : r.scope], until: '', reason: String(r.delayed) }); continue; }
        if (r.scope === '*') continue;
        if (r.scope.startsWith('use-case:')) sliceUseCases.add(r.scope.slice('use-case:'.length));
        else if (r.scope.startsWith('capability:')) sliceCaps.add(r.scope.slice('capability:'.length));
        else if (!r.scope.includes(':') && r.scope !== 'pages') sliceCaps.add(r.scope);
      }
    }
    const held = [...records.keys()];
    const sliceScope = !sliceCaps.size && !sliceUseCases.size ? null
      : { ...(sliceCaps.size ? { capabilities: [...sliceCaps] } : {}), ...(sliceUseCases.size ? { useCases: [...sliceUseCases] } : {}) };
    return { file, exists: true, legacy: false, scope: goalScope(goal.scope), targets: held.length || Object.keys(leftOut).length ? held : 'pending',
      leftOut, records, waived, deferred, sliceScope, stage: null };
  }
  // Legacy: where these lived before work/targets.json.
  const stage = frontMatter(read(path.join(work, 'current', 'README.md'))).stage || null;
  const scope = readJson(path.join(work, 'current', 'scope.json'));
  const leftOut = Array.isArray(goal.leftOut) ? Object.fromEntries(goal.leftOut.map((id) => [String(id), ''])) : goal.leftOut && typeof goal.leftOut === 'object' ? goal.leftOut : {};
  return {
    file, exists: false, legacy: true, scope: goalScope(goal.scope),
    targets: Array.isArray(goal.targets) ? goal.targets : goal.targets === 'pending' ? 'pending' : null,
    leftOut, records: new Map(), waived: Array.isArray(scope?.waived) ? scope.waived : [],
    deferred: Array.isArray(scope?.deferred) ? scope.deferred.filter((d) => Array.isArray(d?.items)) : [],
    sliceScope: null, sliceName: typeof scope?.slice === 'string' ? scope.slice : null, stage,
  };
}

/**
 * Writes `field` = `date` on the records of the Targets `ids` in work/targets.json: `verified` and
 * `audited` on their completed records only. Nothing is written without the file. Returns the ids written.
 */
export function stampTargets(project, manifest, ids, field, date) {
  const file = targetsFile(project, manifest);
  const json = readJson(file);
  if (!json || isFirstShape(json) || !ids.length) return [];
  const written = [];
  for (const id of ids) {
    const scopes = json[id];
    if (!scopes || typeof scopes !== 'object') continue;
    let any = false;
    for (const r of Object.values(scopes)) {
      if (!r || typeof r !== 'object' || r.leftOut || r.delayed) continue;
      if ((field === 'verified' || field === 'audited') && !r.completed) continue;
      r[field] = date; any = true;
    }
    if (any) written.push(id);
  }
  if (written.length) fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
  return written;
}

/**
 * work/targets.json in this shape, from an application's earlier files: the legacy front matter,
 * stage, and scope.json, or the first shape of this file. Reached Targets are started now, never
 * completed: the agent marks them completed as their work is checked.
 */
export function migratedWorkTargets(project, manifest = {}, frontMatter, { stages = [], stageOf = () => null, now = new Date().toISOString() } = {}) {
  const json = readJson(targetsFile(project, manifest));
  if (json && isFirstShape(json)) return fromFirstShape(json);
  const w = readWorkTargets(project, manifest, frontMatter);
  const out = {};
  const reached = w.stage && stages.includes(w.stage) ? stages.indexOf(w.stage) : -1;
  for (const id of Array.isArray(w.targets) ? w.targets : []) {
    const at = stages.indexOf(stageOf(id));
    out[id] = { '*': at >= 0 && at <= reached ? { started: now } : {} };
  }
  for (const [id, reason] of Object.entries(w.leftOut)) out[id] = { '*': { leftOut: reason || 'left out by the Goal' } };
  for (const d of w.deferred) for (const item of d.items) {
    const t = /^pages?$|^page:/.test(item) ? 'web-ui' : 'api';
    if (out[t]?.['*']?.leftOut) continue;
    out[t] = { ...(out[t] || { '*': {} }), [item]: { delayed: [d.until && `until ${d.until}`, d.reason].filter(Boolean).join(': ') || 'deferred' } };
  }
  for (const wv of w.waived) {
    const t = Object.keys(out).find((id) => !out[id]['*']?.leftOut) || 'testing';
    out[t] = { ...(out[t] || {}), '*': { ...(out[t]?.['*'] || {}), waived: [...(out[t]?.['*']?.waived || []), wv] } };
  }
  return out;
}
