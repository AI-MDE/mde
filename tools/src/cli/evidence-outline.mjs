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
  return { title: fm.title || null, strategy, scope: caps && caps.length ? { capabilities: caps } : 'whole' };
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
  let candidates = strategy.targets === 'architecture' ? architecture.targets : Array.isArray(strategy.targets) ? strategy.targets : [];
  // No architecture's Targets recorded yet (a new project, or one from before they were): every
  // Target is a candidate, kept by its needs, so nothing measured goes unshown. Said on the page.
  const fallback = !candidates.length;
  const stageOf = (id) => { const i = STAGES.indexOf(cat.get(id)?.stage); return i < 0 ? STAGES.length : i; };
  if (fallback) candidates = [...cat.keys()].filter((id) => !['prototype', 'method-change'].includes(id)).sort((x, y) => stageOf(x) - stageOf(y));
  const reached = stage && STAGES.includes(stage) ? STAGES.indexOf(stage) : STAGES.length;
  const targets = candidates.map((id) => {
    const t = cat.get(id) || { id, title: id, stage: 'any', needs: [] };
    const unmet = (t.needs || []).filter((n) => !facts[n]);
    const at = STAGES.indexOf(t.stage);
    const state = unmet.length ? 'not-kept' : at > reached ? 'later' : 'due';
    return { id, title: t.title || id, stage: t.stage || 'any', needs: t.needs || [], state, why: unmet.length ? `needs ${unmet.join(', ')}` : state === 'later' ? `its stage (${t.stage}) is not reached` : null, path: t.path || null };
  });
  return { goal, strategy, architecture, stage, facts, targets, fallback };
}

// Which Target each measured item of the Evidence Package belongs to.
export const ITEM_TARGET = {
  build: 'run-app', tests: 'testing',
  'api-built': 'api', 'api-tested': 'testing', 'backend-exercised': 'testing',
  'page-set': 'ui-design', 'pages-built': 'web-ui', 'specs-on-pages': 'web-ui', 'server-source': 'web-ui',
  'pages-tested': 'testing', 'page-operations': 'testing', 'screenshots': 'testing', 'frontend-exercised': 'testing',
  design: 'application-design', terms: 'application-design', 'use-cases': 'application-design',
  scenarios: 'testing', schema: 'persistence', reuse: 'server', diagrams: 'business-requirements',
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
  { id: 'api-built', title: 'API built', proves: 'Everything the server realizes (operations, use cases, rules, design terms) has its code.' },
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
  { id: 'design', title: 'Design', proves: 'The capability designs use only terms of the design catalog, on real entities and operations.' },
  { id: 'terms', title: 'Design terms', proves: 'Every design term applied is described, implemented once, and verified by passing scenarios.' },
  { id: 'use-cases', title: 'Use cases', proves: 'Each use case is more than one operation, and authorization is the one they derive.' },
  { id: 'scenarios', title: 'Scenarios', proves: 'Every use case and guard rule is proven by a scenario, written in the test vocabulary.' },
  { id: 'schema', title: 'Schema', proves: 'Entities, their storage, and the database agree.' },
  { id: 'reuse', title: 'Reuse', proves: 'Code is not repeated: duplication stays under the threshold.' },
  { id: 'diagrams', title: 'Diagrams', proves: 'The diagrams the Method requires of these Specs are delivered and current.' },
  { id: 'documentation', title: 'Documentation', proves: 'The guides that ship with the product: for users, administrators, and operators, as they apply.' },
  { id: 'architecture', title: 'Architecture audit', proves: 'A second agent judged each architecture decision: where it is realized, and whether the code conforms.' },
];

const SHORT = new Set(['partial', 'missing', 'pending']);

/**
 * The board: the outline's Targets, each with its boxes, every box filled from the latest result
 * (an item of package.json, by id) or pending; a box of a Target whose stage is not reached is
 * later. The verdict covers only the boxes that are due. `pkg` may be null (no run yet).
 */
export function evidenceBoard(outline, pkg) {
  const results = new Map((pkg?.groups || []).flatMap((g) => g.items || []).map((i) => [i.id, i]));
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
      const state = t.state === 'later' ? 'later' : r ? r.status : 'pending';
      return { id: b.id, title: r?.title || b.title, proves: r?.proves || b.proves, state, detail: r ? (r.count || r.detail) : null, report: r?.report || null, log: r?.log || null, target: t.id };
    });
    return { ...t, boxes };
  });
  const due = targets.filter((t) => t.state === 'due').flatMap((t) => t.boxes);
  const failed = due.filter((b) => b.state === 'failed'), short = due.filter((b) => SHORT.has(b.state));
  const verdict = !due.length || due.every((b) => b.state === 'pending') ? 'Pending' : failed.length ? 'Failed' : short.length ? 'Partial' : 'Passed';
  const count = (s) => due.filter((b) => b.state === s).length;
  return {
    targets, verdict, informational: outline.strategy.verification === 'optional',
    counts: { due: due.length, passed: count('passed') + count('present'), failed: failed.length, partial: count('partial'), missing: count('missing'), pending: count('pending'), later: targets.filter((t) => t.state === 'later').reduce((n, t) => n + t.boxes.length, 0) },
    failed, short,
    notKept: outline.targets.filter((t) => t.state === 'not-kept'),
    // Results for boxes no kept Target has (a Target the Strategy dropped): not shown, but counted here.
    unplaced: [...results.keys()].filter((id) => !placed.has(id) && !keptIds.has(targetOfItem(id))),
  };
}
