// The Evidence page's outline: what must be proven for the current Goal, before any run
// (method/metamodel/evidence/evidence-package.md, "Outline, Want, and Have"; metamodel/work/goal.md).
//
//   architecture (specs/architecture/overview.md: stack, targets)  — the candidate Targets
//   Goal (work/goal.md: strategy, scope)                             — the scope, and its Strategy
//   Strategy (method/strategy/<id>.md: targets, verification)        — which Targets apply, how rigorously
//   Target (catalogue.json: stage, needs)                            — when it is due, what it needs
//   Current Work (work/current/README.md: stage)                     — how far the work has come
//
// Shared by `mde verify` (which fills the boxes) and the Workbench's Evidence page (which builds the
// outline whenever it opens, and places the latest results in it).
import fs from 'node:fs';
import path from 'node:path';
import { knowledgeRoot } from '../paths.mjs';
import { hasUserInterface, hasDatabase, hasOwnBackend } from './evidence-facts.mjs';
import { scenariosWithResults } from './scenarios.mjs';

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

/** The Goal: its title, its Strategy, and its scope ('whole', or the capabilities it covers). */
export function readGoal(project, manifest = {}) {
  const work = path.resolve(project, manifest.work || 'work');
  const fm = frontMatter(read(path.join(work, 'goal.md')));
  // The Strategy: the Goal's, else the one Current Work links (before Goals named it).
  let strategy = typeof fm.strategy === 'string' ? fm.strategy : null;
  if (!strategy) strategy = read(path.join(work, 'current', 'README.md'))?.match(/strategy\/(prototype|guided|controlled)\.md/)?.[1] || null;
  const caps = fm.scope && typeof fm.scope === 'object' && Array.isArray(fm.scope.capabilities) ? fm.scope.capabilities : null;
  // The Targets the Goal is held to (metamodel/work/goal.md): a list, `pending` before the
  // architecture is settled, or absent (a Goal from before they were recorded).
  const targets = Array.isArray(fm.targets) ? fm.targets : fm.targets === 'pending' ? 'pending' : null;
  const leftOut = Array.isArray(fm.leftOut) ? fm.leftOut : [];
  return { title: fm.title || null, strategy, scope: caps && caps.length ? { capabilities: caps } : 'whole', targets, leftOut };
}

/** The Strategy's Target logic and rigor, from its front matter (defaults for a Method copy that predates them). */
export function readStrategy(project, manifest, id) {
  const fm = id ? frontMatter(read(methodFile(project, manifest, `strategy/${id}.md`))) : {};
  const prototype = id === 'prototype';
  return {
    id: id || null,
    title: fm.title || id || 'No Strategy selected',
    targets: fm.targets ?? (prototype ? ['prototype', 'business-requirements'] : 'architecture'),
    verification: fm.verification || (prototype ? 'optional' : id === 'controlled' ? 'immediate' : 'delayed'),
  };
}

/** The architecture's candidate Targets: the overview's `targets`, else its stack's list. */
export function readArchitectureTargets(project, manifest = {}) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const text = read(path.join(specs, 'architecture', 'overview.md'));
  const fm = frontMatter(text);
  if (Array.isArray(fm.targets) && fm.targets.length) return { stack: fm.stack || null, targets: fm.targets, from: 'overview' };
  const stack = fm.stack || text?.match(/Selected stack:\s*([\w-]+)/)?.[1] || null;
  const yaml = stack ? read(methodFile(project, manifest, `stacks/${stack}.yaml`)) : null;
  const list = yaml?.match(/^targets:\n((?:\s+-\s+.+\n?)+)/m)?.[1].split('\n').map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean) || [];
  return { stack, targets: list, from: list.length ? 'stack' : 'none' };
}

/** The Targets' stage and needs, from the catalogue (the tools' own, which always has them). */
function catalogue(project, manifest) {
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
 * The outline: the Goal, its Strategy, the stage reached, the application's facts, and every
 * candidate Target with its state: due, later (its stage not reached), or not kept (with why).
 */
export function evidenceOutline(project, manifest = {}) {
  const goal = readGoal(project, manifest);
  const strategy = readStrategy(project, manifest, goal.strategy);
  const architecture = readArchitectureTargets(project, manifest);
  const work = path.resolve(project, manifest.work || 'work');
  const stage = frontMatter(read(path.join(work, 'current', 'README.md'))).stage || null;
  const facts = applicationFacts(project, manifest);
  const cat = catalogue(project, manifest);
  // The architecture's Targets are all on the page, whatever is built yet: what they need (persistence,
  // a database) the architecture has chosen, so their boxes are wanted too.
  const declared = new Set(architecture.targets);
  for (const id of declared) for (const n of cat.get(id)?.needs || []) facts[n] = true;
  // What the Strategy's logic gives from the architecture, and what the Goal records. The Goal's
  // record is the contract; the derivation is checked against it, so a Goal left behind by a change
  // of Strategy or architecture is shown as out of step until it is reviewed.
  const derived = strategy.targets === 'architecture' ? architecture.targets : Array.isArray(strategy.targets) ? strategy.targets : [];
  const recorded = Array.isArray(goal.targets) && goal.targets.length;
  const goalTargets = {
    recorded: Boolean(recorded), pending: goal.targets === 'pending',
    // Recorded, but no longer given by the Strategy and the architecture.
    extra: recorded && derived.length ? goal.targets.filter((id) => !derived.includes(id)) : [],
    // Given by them, but neither kept nor left out by the Goal.
    missing: recorded ? derived.filter((id) => !goal.targets.includes(id) && !goal.leftOut.includes(id)) : [],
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
  const reached = stage && STAGES.includes(stage) ? STAGES.indexOf(stage) : STAGES.length;
  const targets = all.map((id) => {
    const t = cat.get(id) || { id, title: id, stage: 'any', needs: [] };
    const unmet = declared.has(id) ? [] : (t.needs || []).filter((n) => !facts[n]);
    const at = STAGES.indexOf(t.stage);
    const dropped = !inStrategy.has(id);
    const state = dropped || unmet.length ? 'not-kept' : at > reached ? 'later' : 'due';
    const why = dropped ? (goal.leftOut.includes(id) ? 'left out by the Goal, not part of this strategy' : 'not part of this strategy')
      : unmet.length ? `needs ${unmet.join(', ')}` : state === 'later' ? `its stage (${t.stage}) is not reached` : null;
    return { id, title: t.title || id, stage: t.stage || 'any', needs: t.needs || [], state, why, path: t.path || null, checks: t.checks || [] };
  });
  return { goal, goalTargets, strategy, architecture, stage, facts, targets, fallback, waived: readWaivers(project, manifest), checkScenarios: checkScenarios(project, manifest) };
}

/** The user's waivers (work/current/scope.json `waived`): { items: Map(id → waiver), checks: Map(id → waiver) }. */
export function readWaivers(project, manifest = {}) {
  const work = path.resolve(project, manifest.work || 'work');
  const items = new Map(), checks = new Map();
  try {
    for (const w of JSON.parse(fs.readFileSync(path.join(work, 'current', 'scope.json'), 'utf8')).waived || []) {
      const entry = { reason: w.reason || '', by: w.by || null, date: w.date || null };
      if (w.item) items.set(String(w.item), entry);
      if (w.check) checks.set(String(w.check), entry);
    }
  } catch { /* no scope.json, or no waivers */ }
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

// Which Target each measured item of the Evidence Package belongs to.
export const ITEM_TARGET = {
  build: 'run-app', tests: 'testing',
  'api-built': 'api', 'api-tested': 'testing', 'backend-exercised': 'testing',
  'page-set': 'ui-design', 'pages-built': 'web-ui', 'specs-on-pages': 'web-ui', 'server-source': 'web-ui',
  'pages-tested': 'testing', 'page-operations': 'testing', 'screenshots': 'testing', 'frontend-exercised': 'testing',
  design: 'application-design', features: 'application-design', terms: 'application-design', 'use-cases': 'application-design',
  scenarios: 'testing', schema: 'persistence', migrations: 'persistence', 'seed-data': 'persistence', reuse: 'server', diagrams: 'business-requirements',
  documentation: 'documentation', architecture: 'architecture',
};

/** The Target an item belongs to: a suite's to testing, an audit report's to its Target, else the map. */
export function targetOfItem(id) {
  if (id.startsWith('suite-')) return 'testing';
  if (id.startsWith('audit-')) return id.slice('audit-'.length);
  return ITEM_TARGET[id] || 'evidence';
}

// ---- The boxes, and the board: the outline with the latest results in it ---------------------

// Every measured box the Evidence Package can have: its id (the item id `mde verify` writes), its
// title, what it proves, and, for some, the condition of the application it needs.
export const BOXES = [
  { id: 'build', title: 'Build', proves: 'The application builds from its sources, every part.' },
  { id: 'tests', title: 'Tests', proves: "The application's own test suites pass (mde:test)." },
  { id: 'api-built', title: 'API built', proves: 'Everything the server realizes (operations, use cases, rules, Features) has its code.' },
  { id: 'api-tested', title: 'API tested', proves: 'Each of those is proven by passing tests through the API.' },
  { id: 'backend-exercised', title: 'Backend exercised', proves: "The share of the backend's code the tests ran." },
  { id: 'page-set', title: 'Page set', proves: 'The pages the application should have are recorded in the Specs.', needs: 'ui' },
  { id: 'pages-built', title: 'Pages built', proves: 'The pages the application reports it generated exist and read the real API.', needs: 'ui' },
  { id: 'specs-on-pages', title: 'Specs on pages', proves: "The Specs' entities, operations and use cases are on the pages built.", needs: 'ui' },
  { id: 'server-source', title: 'Server source', proves: "The pages get their data where .env says, and, with the application's own backend, never from the MDE runtime.", needs: 'ui' },
  { id: 'pages-tested', title: 'Pages tested', proves: 'Each page is used by passing end-to-end tests in the browser, with a screenshot after every step.', needs: 'ui' },
  { id: 'page-operations', title: 'Operations tested through pages', proves: 'Every operation of the Specs is performed through a page by a passing end-to-end test.', needs: 'ui' },
  { id: 'screenshots', title: 'Screenshots', proves: 'Every end-to-end scenario left a screenshot of each step.', needs: 'ui' },
  { id: 'frontend-exercised', title: 'Frontend exercised', proves: "The share of the frontend's code the tests ran.", needs: 'ui' },
  { id: 'design', title: 'Design', proves: 'The capability designs apply only known Features and design vocabulary, on real entities and operations.' },
  { id: 'features', title: 'Features', proves: 'Every optional Feature applied is allowed where it is applied, realized, implemented once, and its promises proven on each object that applies it.' },
  { id: 'use-cases', title: 'Use cases', proves: 'Each use case is more than one operation, and authorization is the one they derive.' },
  { id: 'scenarios', title: 'Scenarios', proves: 'Every use case and guard rule is proven by a scenario, written in the test vocabulary.' },
  { id: 'migrations', title: 'Migrations', proves: 'The last migration run succeeded, and its log holds that run only.', needs: 'database' },
  { id: 'seed-data', title: 'Seed data', proves: "The last seed loaded rows for every entity of the Specs in the Goal's scope.", needs: 'database' },
  { id: 'schema', title: 'Schema', proves: 'Entities, their storage, and the database agree.' },
  { id: 'reuse', title: 'Reuse', proves: 'Code is not repeated: duplication stays under the threshold.' },
  { id: 'diagrams', title: 'Diagrams', proves: 'The diagrams the Method requires of these Specs are delivered and current.' },
  { id: 'documentation', title: 'Documentation', proves: 'The guides that ship with the product: for users, administrators, and operators, as they apply.' },
  { id: 'architecture', title: 'Architecture audit', proves: 'A second agent judged each architecture decision: where it is realized, and whether the code conforms.' },
];

const SHORT = new Set(['partial', 'missing', 'pending', 'not-run']);
const PASSED = new Set(['passed', 'present']);
const slug = (s) => String(s).toLowerCase().trim().replace(/\s+/g, '-');

/** A Check's state from the boxes that measure it: failed if one failed, not run if one is pending, short if one is short, else passed. */
function fromBoxes(boxes) {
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
 * as claims: passed or failed as the boxes they name, or by their @feature:<feature>/<promise> scenarios; not applicable
 * (a condition the application does not meet), waived, later, or not run. The verdict covers only
 * the boxes and Checks that are due. `pkg` may be null (no run yet).
 */
export function evidenceBoard(outline, pkg) {
  const results = new Map((pkg?.groups || []).flatMap((g) => g.items || []).map((i) => [i.id, i]));
  const waived = outline.waived || { items: new Map(), checks: new Map() };
  const tagged = outline.checkScenarios || new Map();
  const kept = outline.targets.filter((t) => t.state !== 'not-kept');
  const keptIds = new Set(kept.map((t) => t.id));
  const placed = new Set();
  const targets = kept.map((t) => {
    const expected = BOXES.filter((b) => targetOfItem(b.id) === t.id && (!b.needs || outline.facts[b.needs]));
    // Results the run produced for this Target that no expected box names (a suite's report, an audit report).
    const extra = [...results.values()].filter((r) => targetOfItem(r.id) === t.id && !expected.some((b) => b.id === r.id));
    const boxes = [...expected, ...extra].map((b) => {
      const r = results.get(b.id);
      if (r) placed.add(b.id);
      const w = waived.items.get(b.id);
      let state = t.state === 'later' ? 'later' : r ? r.status : 'pending';
      if (w && t.state !== 'later' && !PASSED.has(state)) state = 'waived';
      return { id: b.id, title: r?.title || b.title, proves: r?.proves || b.proves, state, detail: state === 'waived' ? `Waived: ${w.reason}` : r ? (r.count || r.detail) : null, report: r?.report || null, log: r?.log || null, target: t.id };
    });
    return { ...t, boxes };
  });
  // Every box on the board, by id and by title, for the Checks that name one.
  const boxNamed = new Map();
  for (const b of targets.flatMap((t) => t.boxes)) { boxNamed.set(slug(b.id), b); boxNamed.set(slug(b.title), b); }
  const named = (n) => boxNamed.get(slug(n)) || [...boxNamed.entries()].find(([k]) => k.endsWith(`-${slug(n)}`))?.[1] || null;
  // A Check compiles into every Target its Feature impacts: report it once, under the first kept.
  const seen = new Set();
  for (const t of targets) {
    t.claims = (t.checks || []).filter((c) => !seen.has(c.id) && seen.add(c.id)).map((c) => {
      const unmet = (c.needs || []).filter((n) => !outline.facts[n]);
      const boxes = (c.measures || []).map(named).filter(Boolean);
      const scenarios = tagged.get(c.id) || [];
      let state, witness = null, why = null;
      if (t.state === 'later') state = 'later';
      else if (unmet.length) { state = 'not-applicable'; why = `needs ${unmet.join(', ')}`; }
      else if (boxes.length) { state = fromBoxes(boxes); witness = { boxes: boxes.map((b) => ({ id: b.id, title: b.title, report: b.report })) }; }
      else if (scenarios.length) { state = fromScenarios(scenarios); witness = { scenarios }; }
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
      checks: { due: dueClaims.length, passed: claimCount('passed'), failed: claimsFailed.length, notRun: claimsNotRun.length, waived: claimCount('waived'), notApplicable: claimCount('not-applicable') },
    },
    failed, short, claimsFailed, claimsNotRun,
    notKept: outline.targets.filter((t) => t.state === 'not-kept'),
    // Results for boxes no kept Target has (a Target the Strategy dropped): not shown, but counted here.
    unplaced: [...results.keys()].filter((id) => !placed.has(id) && !keptIds.has(targetOfItem(id))),
  };
}
