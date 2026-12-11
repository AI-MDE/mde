// The Evidence page's outline: what must be proven for the current Goal, before any run
// (method/metamodel/evidence/evidence-package.md, "Outline, Want, and Have"; metamodel/work/progress/goal.md).
//
//   architecture (specs/architecture/overview.md: stack, targets)  — the candidate Targets
//   Goal (work/goal.md: strategy)                                    — its Strategy
//   Strategy (method/strategy/<id>.md: targets, verification)        — which Targets apply, how rigorously
//   Target (catalogue.json: stage, needs)                            — when it is due, what it needs
//   Work's Targets (work/targets.json: targets, scope, slices)       — the Goal's Targets, the slice's
//                                                                      stage, and each Target's dates
//
// Shared by `mde verify` (which fills the boxes) and the Workbench's Evidence page (which builds the
// outline whenever it opens, and places the latest results in it).
import fs from 'node:fs';
import path from 'node:path';
import { knowledgeRoot } from '../paths.mjs';
import { hasUserInterface, hasDatabase, hasOwnBackend } from './evidence-facts.mjs';
import { scenariosWithResults } from './scenarios.mjs';
import { readWorkTargets } from './work-targets.mjs';

export const STAGES = ['requirements', 'architecture', 'design', 'skeleton', 'backend', 'frontend', 'testing', 'docs', 'release'];

const read = (file) => { try { return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };

/** A Markdown file's front matter, for the simple shapes the Method uses: scalars, lists, and one level of nesting. */
export function frontMatter(text) {
  const m = text?.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const out = {};
  let key = null, nested = null;
  const value = (v) => {
    v = v.trim();
    if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
    return v.replace(/^['"]|['"]$/g, '');
  };
  for (const line of m[1].split('\n')) {
    const top = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (top) { key = top[1]; nested = null; out[key] = top[2] === '' ? null : value(top[2]); continue; }
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && key) { const target = nested ? out[key][nested] : null; if (nested) { if (!Array.isArray(target)) out[key][nested] = []; out[key][nested].push(value(item[1])); } else { if (!Array.isArray(out[key])) out[key] = []; out[key].push(value(item[1])); } continue; }
    const sub = line.match(/^\s+([A-Za-z_][\w-]*):\s*(.*)$/);
    if (sub && key) { if (!out[key] || typeof out[key] !== 'object' || Array.isArray(out[key])) out[key] = {}; nested = sub[1]; out[key][nested] = sub[2] === '' ? null : value(sub[2]); }
  }
  return out;
}

const methodDir = (project, manifest) => path.resolve(project, manifest.method || 'method');
// The application's own copy of the Method, else the one these tools ship.
const methodFile = (project, manifest, rel) => [path.join(methodDir(project, manifest), rel), path.join(knowledgeRoot, 'method', rel)].find((f) => fs.existsSync(f)) || null;

/**
 * The Goal: its title, Strategy and scope (work/goal.md: 'whole', or the capabilities it covers), and
 * from the work's Targets (work/targets.json) those it is held to (a list, `pending` before the
 * architecture is settled, or null when not recorded), those left out ({ id: reason }), and the work
 * itself (`work`: each Target's records, what is delayed, the waivers; work-targets.mjs).
 */
export function readGoal(project, manifest = {}) {
  const work = path.resolve(project, manifest.work || 'work');
  const fm = frontMatter(read(path.join(work, 'goal.md')));
  // The Strategy: the Goal's, else the one Current Work links (before Goals named it).
  let strategy = typeof fm.strategy === 'string' ? fm.strategy : null;
  if (!strategy) strategy = read(path.join(work, 'current', 'README.md'))?.match(/strategy\/(prototype|guided|controlled)\.md/)?.[1] || null;
  if (strategy === 'controlled') strategy = 'guided'; // Controlled is retired into Guided (Method 0.3.165)
  const w = readWorkTargets(project, manifest, frontMatter);
  // What the Goal produces (requirements, design, prototype, build): it gives the Targets.
  const result = typeof fm.result === 'string' && fm.result.trim() ? fm.result.trim().toLowerCase() : null;
  return { title: fm.title || null, result, strategy, scope: w.scope, targets: w.targets, leftOut: w.leftOut, work: w };
}

/**
 * What each Goal result produces and the Targets it holds the Goal to (method/targets/results.json): the
 * application's Method copy, else the tools' own. None when neither has the file (a Method from before results).
 */
export function readResults(project, manifest = {}) {
  const file = methodFile(project, manifest, 'targets/results.json');
  try { return file ? JSON.parse(fs.readFileSync(file, 'utf8')).results || {} : {}; } catch { return {}; }
}

/**
 * The Targets a Goal's result holds it to: those it always takes, the architecture's when it takes them all, and the
 * architecture's of its stages (before an architecture is recorded, the catalogue's of those stages whose needs are
 * met). Null for no result, or one the Method does not know: the Strategy's logic applies then.
 */
export function resultTargets(result, results, architectureTargets, cat, facts = {}) {
  const def = result ? results[result] : null;
  if (!def) return null;
  if (def.architecture) return [...architectureTargets];
  const stages = def.stages || [];
  const ofStages = architectureTargets.length
    ? architectureTargets.filter((id) => stages.includes(cat.get(id)?.stage))
    : [...cat.values()].filter((t) => stages.includes(t.stage) && (t.needs || []).every((n) => facts[n])).map((t) => t.id);
  return [...new Set([...(def.targets || []), ...ofStages])];
}

/** The Strategy's Target logic and rigor, from its front matter (defaults for a Method copy that predates them). */
export function readStrategy(project, manifest, id) {
  const fm = id ? frontMatter(read(methodFile(project, manifest, `strategy/${id}.md`))) : {};
  const prototype = id === 'prototype';
  return {
    id: id || null,
    title: fm.title || id || 'No Strategy selected',
    targets: fm.targets ?? (prototype ? ['prototype', 'business-requirements'] : 'architecture'),
    // optional | staged; an older Method's delayed and immediate read as staged.
    verification: fm.verification === 'optional' || (!fm.verification && prototype) ? 'optional' : 'staged',
  };
}

/** The architecture's candidate Targets: the overview's `targets`, else its stack's list. */
export function readArchitectureTargets(project, manifest = {}) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const text = read(path.join(specs, 'architecture', 'overview.md'));
  const fm = frontMatter(text);
  if (Array.isArray(fm.targets) && fm.targets.length) return { stack: fm.stack || null, targets: fm.targets, from: 'overview' };
  const stack = fm.stack || text?.match(/Selected stack:\s*\[?`?([\w-]+)/)?.[1] || null;
  const yaml = stack ? read(methodFile(project, manifest, `stacks/${stack}.yaml`)) : null;
  const list = yaml?.match(/^targets:\n((?:\s+-\s+.+\n?)+)/m)?.[1].split('\n').map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean) || [];
  return { stack, targets: list, from: list.length ? 'stack' : 'none' };
}

/** The Targets' stage and needs, from the catalogue (the tools' own, which always has them). */
export function catalogue(project, manifest) {
  const files = [path.join(knowledgeRoot, 'method', 'targets', 'catalogue.json'), path.join(methodDir(project, manifest), 'targets', 'catalogue.json')];
  const out = new Map();
  for (const f of files.reverse()) { try { for (const t of JSON.parse(fs.readFileSync(f, 'utf8'))) out.set(t.id, { ...(out.get(t.id) || {}), ...t }); } catch { /* none */ } }
  return out;
}

/** What the application has, against which a Target's `needs` are met. */
export function applicationFacts(project, manifest = {}) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const overview = read(path.join(specs, 'architecture', 'overview.md')) || '';
  const integration = ['design/integrations', 'design/integration', 'requirements/integrations'].some((d) => fs.existsSync(path.join(specs, d)));
  return { ui: hasUserInterface(project, manifest), database: hasDatabase(project, manifest), backend: hasOwnBackend(project, manifest), integration, deployment: /^##\s+Deployment/m.test(overview) };
}

/**
 * The outline: the Goal, its Strategy, the stage the work is at, the application's facts, and every
 * candidate Target with its state, from its records in work/targets.json: due (every started scope
 * completed, so graded), in progress (a scope started, not completed: measured, not graded), later
 * (not started, or only delayed), or not kept (with why). Each carries its dates (completed, the
 * latest; verified and audited, the earliest across its completed scopes) and whether a verification
 * or audit is older than the work it covers (stale). An application from before work/targets.json
 * has no records: a Target whose stage is reached is due.
 */
export function evidenceOutline(project, manifest = {}) {
  const goal = readGoal(project, manifest);
  const strategy = readStrategy(project, manifest, goal.strategy);
  const architecture = readArchitectureTargets(project, manifest);
  const work = goal.work;
  const facts = applicationFacts(project, manifest);
  const cat = catalogue(project, manifest);
  // The architecture's Targets are all on the page, whatever is built yet: what they need (persistence,
  // a database) the architecture has chosen, so their boxes are wanted too.
  const declared = new Set(architecture.targets);
  for (const id of declared) for (const n of cat.get(id)?.needs || []) facts[n] = true;
  // What the Strategy's logic gives from the architecture, and what the Goal records. The Goal's
  // record is the contract; the derivation is checked against it, so a Goal left behind by a change
  // of Strategy or architecture is shown as out of step until it is reviewed.
  // The Goal's result decides them when it names one; else the Strategy's logic.
  const byResult = resultTargets(goal.result, readResults(project, manifest), architecture.targets, cat, facts);
  const derived = byResult ?? (strategy.targets === 'architecture' ? architecture.targets : Array.isArray(strategy.targets) ? strategy.targets : []);
  const recorded = Array.isArray(goal.targets) && goal.targets.length;
  const goalTargets = {
    recorded: Boolean(recorded), pending: goal.targets === 'pending',
    // Recorded, but no longer given by the Strategy and the architecture.
    extra: recorded && derived.length ? goal.targets.filter((id) => !derived.includes(id)) : [],
    // Given by them, but neither kept nor left out by the Goal.
    missing: recorded ? derived.filter((id) => !goal.targets.includes(id) && !(id in goal.leftOut)) : [],
  };
  goalTargets.outOfStep = goalTargets.extra.length + goalTargets.missing.length > 0;
  let candidates = recorded ? goal.targets : derived;
  // No architecture's Targets recorded yet (a new project, or one from before they were): every
  // Target is a candidate, kept by its needs, so nothing measured goes unshown. Said on the page.
  const fallback = !candidates.length;
  const stageOf = (id) => { const i = STAGES.indexOf(cat.get(id)?.stage); return i < 0 ? STAGES.length : i; };
  if (fallback) candidates = [...cat.keys()].filter((id) => !['prototype', 'method-change'].includes(id)).sort((x, y) => stageOf(x) - stageOf(y));
  // Every Target of the architecture is on the page. Its needs never drop it; only the Strategy does:
  // one the Goal or its Strategy does not keep is named, not part of this strategy.
  const inStrategy = new Set(candidates);
  const all = [...new Set([...architecture.targets, ...candidates])];
  // Legacy: the stage recorded in Current Work; a Target whose stage is reached is graded.
  const legacyStage = work.legacy ? work.stage || null : null;
  const reached = legacyStage && STAGES.includes(legacyStage) ? STAGES.indexOf(legacyStage) : STAGES.length;
  const targets = all.map((id) => {
    const t = cat.get(id) || { id, title: id, stage: 'any', needs: [] };
    const unmet = declared.has(id) ? [] : (t.needs || []).filter((n) => !facts[n]);
    const at = STAGES.indexOf(t.stage);
    const dropped = !inStrategy.has(id);
    // Its records in work/targets.json, the delayed scopes aside: started, completed, or neither.
    const records = (work.records.get(id) || []).filter((r) => !r.delayed);
    const started = records.filter((r) => r.started || r.completed);
    const open = started.filter((r) => !r.completed);
    const done = started.filter((r) => r.completed);
    const latest = (xs) => (xs.length ? xs.sort().at(-1) : null);
    const earliest = (xs) => (xs.length && xs.every(Boolean) ? [...xs].sort()[0] : null);
    const dates = { completed: latest(done.map((r) => r.completed)), verified: earliest(done.map((r) => r.verified)), audited: earliest(done.map((r) => r.audited)) };
    const state = dropped || unmet.length ? 'not-kept'
      : work.legacy ? (at > reached ? 'later' : 'due')
      : !started.length ? 'later' : open.length ? 'in-progress' : 'due';
    const why = dropped ? (id in goal.leftOut ? `left out by the Goal, not part of this strategy${goal.leftOut[id] ? `: ${goal.leftOut[id]}` : ''}` : byResult ? `not part of a ${goal.result} Goal` : 'not part of this strategy')
      : unmet.length ? `needs ${unmet.join(', ')}`
      : state === 'later' ? (work.legacy ? `its stage (${t.stage}) is not reached` : 'not started')
      : state === 'in-progress' ? `in progress: ${open.map((r) => (r.scope === '*' ? 'its work' : r.scope)).join(', ')} not completed` : null;
    // Completed after it was last verified or audited (or never): a record's date is older than its work.
    const stale = done.length ? { verify: done.some((r) => !r.verified || r.verified < r.completed), audit: done.some((r) => !r.audited || r.audited < r.completed) } : null;
    return { id, title: t.title || id, stage: t.stage || 'any', needs: t.needs || [], state, why, dates, stale, scopes: records.map((r) => r.scope), path: t.path || null, checks: t.checks || [] };
  });
  // The stage the work is at, for display: the latest stage among the Targets in progress (else those done).
  const stageAt = (list) => list.map((t) => t.stage).filter((s) => STAGES.includes(s)).sort((x, y) => STAGES.indexOf(x) - STAGES.indexOf(y)).at(-1) || null;
  const stage = work.legacy ? legacyStage : stageAt(targets.filter((t) => t.state === 'in-progress')) || stageAt(targets.filter((t) => t.state === 'due'));
  const sliceId = work.sliceScope ? [...(work.sliceScope.capabilities || []), ...(work.sliceScope.useCases || []).map((u) => `use-case:${u}`)].join(', ') : work.sliceName || null;
  const slice = work.sliceScope || work.sliceName ? { id: sliceId, scope: work.sliceScope } : null;
  return { goal, goalTargets, strategy, architecture, stage, slice, dated: !work.legacy, facts, targets, fallback, rows: evidenceRows(project, manifest), waived: readWaivers(project, manifest), checkScenarios: checkScenarios(project, manifest) };
}

/** The user's waivers (work/targets.json `waived`): { items: Map(id → waiver), checks: Map(id → waiver) }. */
export function readWaivers(project, manifest = {}) {
  const items = new Map(), checks = new Map();
  for (const w of readWorkTargets(project, manifest, frontMatter).waived) {
    const entry = { reason: w?.reason || '', by: w?.by || null, date: w?.date || null };
    if (w?.item) items.set(String(w.item), entry);
    if (w?.check) checks.set(String(w.check), entry);
  }
  return { items, checks };
}

/**
 * The scenarios that prove a Check, with their last results: Map(id → [{ file, line, name, status }]).
 * A Check's id is `<feature>/<promise>`, tagged `@feature:<feature>/<promise>`. The retired
 * `@check:<feature>.<n>` proves nothing (`mde migrate-features` converts it).
 */
export function checkScenarios(project, manifest = {}) {
  const out = new Map();
  let scenarios = [];
  try { ({ scenarios } = scenariosWithResults(project, manifest)); } catch { /* no feature files */ }
  for (const s of scenarios) for (const tag of s.tags || []) {
    const m = tag.match(/^@feature:([a-z0-9-]+\/[a-z0-9-]+)$/);
    if (!m) continue;
    const id = m[1];
    out.set(id, [...(out.get(id) || []), { file: path.relative(project, s.file).split(path.sep).join('/'), line: s.line, name: s.name, status: s.status }]);
  }
  return out;
}

/**
 * The rows of the Evidence Package, as the Targets define them (each Target's `## Evidence`
 * table, compiled into the catalogue): Map(id -> { id, title, proves, needs, target }). The tools
 * measure a row by its id; its title, what it proves, and its Target are the Method's.
 */
export function evidenceRows(project, manifest = {}) {
  const rows = new Map();
  for (const [target, t] of catalogue(project, manifest)) for (const r of t.evidence || []) rows.set(r.id, { ...r, target });
  return rows;
}

/** The Target an item belongs to: a suite's as the `suite` row's, an audit report's to its Target, else its row's. */
export function targetOfItem(id, rows) {
  if (id.startsWith('suite-')) return rows.get('suite')?.target || 'testing';
  if (id.startsWith('audit-')) return id.slice('audit-'.length);
  if (id === 'probe') return rows.get('probe')?.target || 'testing'; // the acceptance probe (probe.mjs)
  return rows.get(id)?.target || 'evidence';
}

// ---- The boxes, and the board: the outline with the latest results in it ---------------------

const SHORT = new Set(['partial', 'missing', 'pending', 'not-run']);
const PASSED = new Set(['passed', 'present']);
const slug = (s) => String(s).toLowerCase().trim().replace(/\s+/g, '-');

/**
 * A Check's state from the boxes that measure it: failed if one failed, not run if one is pending,
 * short if one is short, else passed. A box of a later stage counts by its latest result, never as
 * passed for being later (a due Check measured by it is not passed by default).
 */
function fromBoxes(measured) {
  const boxes = measured.map((b) => (b.state === 'later' ? { ...b, state: b.result || 'pending' } : b));
  // A row skipped for a condition the application does not meet (traceability off) is not applicable, never passed.
  if (boxes.length && boxes.every((b) => b.state === 'skipped')) return 'not-applicable';
  if (boxes.some((b) => b.state === 'failed')) return 'failed';
  if (boxes.some((b) => b.state === 'pending')) return 'not-run';
  const short = boxes.find((b) => SHORT.has(b.state));
  return short ? short.state : 'passed';
}

/** A Check's state from its scenarios (@feature:<feature>/<promise>): failed if one failed, not run if one did not run, else passed. */
function fromScenarios(scenarios) {
  if (scenarios.some((s) => s.status !== 'passed' && s.status !== 'not-run')) return 'failed';
  return scenarios.some((s) => s.status === 'not-run') ? 'not-run' : 'passed';
}

/**
 * The board: the outline's Targets, each with its boxes, every box filled from the latest result
 * (an item of package.json, by id) or pending; a box of a Target whose stage is not reached is
 * later; a box the user waived and that did not pass is waived. Each Target also carries its Checks
 * as claims: passed or failed as the boxes they name, or by their @feature:<feature>/<promise> scenarios, or, when
 * neither is on the board (the row a Check measures belongs to a Target not kept yet, or it measures none), by
 * the Check's own result this run (`outline.checkResults`); not applicable (a condition the application does
 * not meet), waived, later, or not run. The verdict covers only
 * the boxes and Checks that are due; a Target in progress is measured and shown, never counted.
 * `pkg` may be null (no run yet).
 */
/** A Check's own result, as a claim's state. */
const OWN_STATE = { passed: 'passed', present: 'passed', failed: 'failed', error: 'failed', partial: 'partial', missing: 'missing', 'not-applicable': 'not-applicable', skipped: 'not-run', unproved: 'not-run' };

export function evidenceBoard(outline, pkg) {
  const results = new Map((pkg?.groups || []).flatMap((g) => g.items || []).map((i) => [i.id, i]));
  const rows = outline.rows || new Map();
  const waived = outline.waived || { items: new Map(), checks: new Map() };
  const tagged = outline.checkScenarios || new Map();
  const kept = outline.targets.filter((t) => t.state !== 'not-kept');
  const keptIds = new Set(kept.map((t) => t.id));
  const placed = new Set();
  const targets = kept.map((t) => {
    // The rows this Target owns, by the Method: those whose condition the application meets (a row
    // repeated per suite or per audited Target is placed from the results instead).
    const expected = [...rows.values()].filter((b) => b.target === t.id && !/^per-/.test(b.needs || '') && (!b.needs || outline.facts[b.needs]));
    // Every Target is audited, not only the architecture: its Audit report (the `audit` row, per
    // Target), pending until `mde audit` writes evidence/audit/<target>.md. The architecture's is
    // the Architecture Audit, a row of its own.
    const audit = rows.get('audit');
    if (audit && t.id !== 'architecture') expected.push({ ...audit, id: `audit-${t.id}`, title: `${audit.title}: ${t.title || t.id}`, target: t.id });
    // Results the run produced for this Target that no expected box names (a suite's report, an audit report).
    // A row whose condition the application does not meet (pages without a user interface) is not shown.
    const extra = [...results.values()].filter((r) => targetOfItem(r.id, rows) === t.id && !expected.some((b) => b.id === r.id)
      && !(rows.get(r.id)?.needs && !/^per-/.test(rows.get(r.id).needs) && !outline.facts[rows.get(r.id).needs]));
    const boxes = [...expected, ...extra].map((b) => {
      const r = results.get(b.id);
      if (r) placed.add(b.id);
      const w = waived.items.get(b.id);
      let state = t.state === 'later' ? 'later' : r ? r.status : 'pending';
      if (w && t.state !== 'later' && !PASSED.has(state)) state = 'waived';
      return { id: b.id, title: r?.title || b.title, proves: r?.proves || b.proves, state, detail: state === 'waived' ? `Waived: ${w.reason}` : r ? (r.count || r.detail) : null, report: r?.report || null, log: r?.log || null, target: t.id, result: r ? r.status : 'pending' };
    });
    return { ...t, boxes };
  });
  // Every box on the board, by id and by title, for the Checks that name one.
  const boxNamed = new Map();
  for (const b of targets.flatMap((t) => t.boxes)) { boxNamed.set(slug(b.id), b); boxNamed.set(slug(b.title), b); }
  const named = (n) => boxNamed.get(slug(n)) || [...boxNamed.entries()].find(([k]) => k.endsWith(`-${slug(n)}`))?.[1] || null;
  // A row the Check's own Target has, first: several Targets have a row of the same title (OKF compliance), each its own.
  const ownRow = (t, n) => t.boxes.find((b) => slug(b.id) === slug(n) || slug(b.title) === slug(n)) || null;
  // A Check compiles into every Target its Feature impacts: report it once, under the first kept.
  const seen = new Set();
  for (const t of targets) {
    t.claims = (t.checks || []).filter((c) => !seen.has(c.id) && seen.add(c.id)).map((c) => {
      const unmet = (c.needs || []).filter((n) => !outline.facts[n]);
      // Its own Target's rows, then its scenarios, then its own result this run; a row of that title in
      // another Target last, as it may prove something else (the requirements' `use-cases-real` names
      // "Use cases", the design's row, which fails for want of the Authorization).
      const boxes = (c.measures || []).map((m) => ownRow(t, m)).filter(Boolean);
      const elsewhere = boxes.length ? [] : (c.measures || []).map((m) => named(m)).filter(Boolean);
      const scenarios = tagged.get(c.id) || [];
      const own = outline.checkResults?.get(c.id);
      let state, witness = null, why = null;
      if (t.state === 'later') state = 'later';
      else if (unmet.length) { state = 'not-applicable'; why = `needs ${unmet.join(', ')}`; }
      else if (boxes.length) { state = fromBoxes(boxes); witness = { boxes: boxes.map((b) => ({ id: b.id, title: b.title, report: b.report })) }; }
      else if (scenarios.length) { state = fromScenarios(scenarios); witness = { scenarios }; }
      else if (own) { state = OWN_STATE[own.status] || 'not-run'; witness = { check: { status: own.status, detail: own.detail || null } }; if (state === 'not-applicable') why = own.failures?.[0] || null; }
      else if (elsewhere.length) { state = fromBoxes(elsewhere); witness = { boxes: elsewhere.map((b) => ({ id: b.id, title: b.title, report: b.report })) }; }
      else state = 'not-run';
      const w = waived.checks.get(c.id);
      if (w && !['passed', 'later', 'not-applicable'].includes(state)) { state = 'waived'; why = w.reason; }
      return { id: c.id, feature: c.feature, text: c.text, state, why, witness, target: t.id };
    });
    delete t.checks;
  }
  const dueTargets = targets.filter((t) => t.state === 'due');
  const due = dueTargets.flatMap((t) => t.boxes), dueClaims = dueTargets.flatMap((t) => t.claims);
  const failed = due.filter((b) => b.state === 'failed'), short = due.filter((b) => SHORT.has(b.state));
  const claimsFailed = dueClaims.filter((c) => c.state === 'failed'), claimsNotRun = dueClaims.filter((c) => c.state === 'not-run' || SHORT.has(c.state));
  const measured = due.some((b) => b.state !== 'pending' && b.state !== 'waived') || dueClaims.some((c) => c.state === 'passed' || c.state === 'failed');
  const verdict = !measured ? 'Pending' : failed.length || claimsFailed.length ? 'Failed' : short.length || claimsNotRun.length ? 'Partial' : 'Passed';
  const count = (s) => due.filter((b) => b.state === s).length;
  const claimCount = (s) => dueClaims.filter((c) => c.state === s).length;
  return {
    targets, verdict, informational: outline.strategy.verification === 'optional',
    counts: {
      due: due.length, passed: count('passed') + count('present'), failed: failed.length, partial: count('partial'), missing: count('missing'), pending: count('pending'), waived: count('waived'),
      later: targets.filter((t) => t.state === 'later').reduce((n, t) => n + t.boxes.length, 0),
      inProgress: targets.filter((t) => t.state === 'in-progress').reduce((n, t) => n + t.boxes.length, 0),
      checks: { due: dueClaims.length, passed: claimCount('passed'), failed: claimsFailed.length, notRun: claimsNotRun.length, waived: claimCount('waived'), notApplicable: claimCount('not-applicable') },
    },
    failed, short, claimsFailed, claimsNotRun,
    notKept: outline.targets.filter((t) => t.state === 'not-kept'),
    // Results for boxes no kept Target has (a Target the Strategy dropped): not shown, but counted here.
    unplaced: [...results.keys()].filter((id) => !placed.has(id) && !keptIds.has(targetOfItem(id, rows))),
  };
}
