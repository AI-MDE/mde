// Facts for the Evidence Package's items, read from what the runs left and what the Specs require
// (method/metamodel/evidence/README.md):
//
//   - testCounts: each suite's results, from its raw runner output in evidence/tests/ (Cucumber
//     JSON, Playwright JSON, Vitest JSON, or a plain { suite, passed, failed, skipped });
//   - buildParts: what the build produced, from evidence/tests/raw/build.json, which the
//     application's mde:build writes ({ parts: [{ name, output, files }] });
//   - storageChecked: the entities whose storage a passing scenario checked against the real,
//     migrated database (a scenario tagged @storage, on the entities its operation tags name);
//   - diagramInventory: the diagrams the Method requires of these Specs, and which exist.
import fs from 'node:fs';
import path from 'node:path';
import { scenariosWithResults, scenarioActs } from './scenarios.mjs';
import { entityFiles } from './entity-files.mjs';
import { useCaseFiles } from './authorization.mjs';
import { trxSuites } from './native-results.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const readJson = (file) => { try { return JSON.parse(read(file)); } catch { return null; } };
const evidenceDir = (project, manifest) => path.resolve(project, typeof manifest.evidence === 'string' ? manifest.evidence : 'evidence');

/** One suite's counts from a runner's JSON, whatever the runner; null when the file is not one. */
export function countsFrom(data) {
  if (Array.isArray(data) && data.some((f) => Array.isArray(f?.elements))) { // Cucumber
    const out = { kind: 'scenarios', passed: 0, failed: 0, skipped: 0 };
    for (const f of data) for (const el of f.elements || []) {
      if (el.type === 'background') continue;
      const statuses = (el.steps || []).filter((s) => !s.hidden).map((s) => s.result?.status);
      if (statuses.some((s) => s === 'failed' || s === 'undefined' || s === 'ambiguous')) out.failed++;
      else if (statuses.every((s) => s === 'passed')) out.passed++;
      else out.skipped++;
    }
    return out;
  }
  if (data?.stats && typeof data.stats.expected === 'number') { // Playwright: browser tests, each named
    const tests = [];
    (function walk(suites) {
      for (const s of suites || []) {
        for (const spec of s.specs || []) tests.push({ name: spec.title, passed: Boolean(spec.ok), tags: (spec.tags || []).map((t) => (String(t).startsWith('@') ? t : `@${t}`)) });
        walk(s.suites);
      }
    })(data.suites);
    return { kind: 'tests', runner: 'playwright', browser: true, tests, passed: data.stats.expected + (data.stats.flaky || 0), failed: data.stats.unexpected || 0, skipped: data.stats.skipped || 0 };
  }
  if (typeof data?.numTotalTests === 'number') { // Vitest / Jest
    return { kind: 'tests', passed: data.numPassedTests || 0, failed: data.numFailedTests || 0, skipped: (data.numPendingTests || 0) + (data.numTodoTests || 0) };
  }
  if (typeof data?.passed === 'number' && typeof data?.failed === 'number') return { kind: data.kind || 'tests', passed: data.passed, failed: data.failed, skipped: data.skipped || 0 };
  return null;
}

/** Each suite's counts, from the runners' JSON under evidence/tests/ (raw/ first): [{ suite, file, kind, passed, failed, skipped }]. */
export function testCounts(project, manifest = {}) {
  const tests = path.join(evidenceDir(project, manifest), 'tests');
  const out = [];
  // This run's runner output first (MDE_RESULTS_DIR, method/architecture/formats.md): TRX files, then JSON reports.
  const runDir = path.join(tests, 'runs', 'latest');
  for (const s of trxSuites(runDir)) out.push({ suite: s.suite, file: path.relative(project, s.file).split(path.sep).join('/'), kind: s.kind, passed: s.passed, failed: s.failed, skipped: s.skipped, runner: 'trx', fresh: true });
  for (const dir of [runDir, path.join(tests, 'raw'), tests]) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.json') && n !== 'build.json').sort()) {
      const counts = countsFrom(readJson(path.join(dir, name)));
      const suite = name.replace(/\.json$/, '');
      if (counts && !out.some((o) => o.suite === suite)) out.push({ suite, file: path.relative(project, path.join(dir, name)).split(path.sep).join('/'), ...counts, ...(dir === runDir ? { fresh: true } : {}) });
    }
  }
  return out;
}

/** What the build produced: [{ name, output, files }], or null when the build did not say. */
export function buildParts(project, manifest = {}) {
  const data = readJson(path.join(evidenceDir(project, manifest), 'tests', 'raw', 'build.json'));
  return Array.isArray(data?.parts) ? data.parts.filter((p) => p && p.name) : null;
}

/**
 * The entities whose storage passing scenarios checked against the migrated database: scenarios
 * tagged @storage, on the entities their operation tags (`@<entity>.<operation>`) name. A claim of
 * the agent's, as every test is; the Audit judges whether the scenario really reads the database.
 * Returns { checked: Set(entity tag), failing: Set(entity tag) }.
 */
export function storageChecked(project, manifest = {}) {
  const checked = new Set(), failing = new Set();
  for (const s of scenariosWithResults(project, manifest).scenarios) {
    if (!s.tags.includes('@storage')) continue;
    for (const a of scenarioActs(s.tags)) if (a.entity) (s.status === 'passed' ? checked : failing).add(a.entity);
  }
  for (const e of failing) checked.delete(e);
  return { checked, failing };
}

/**
 * The architecture's decisions (metamodel/architecture): each leaf section of specs/architecture/
 * *.md — a ### heading, or a ## heading with none under it — except a diagram section. [{ file, name }].
 */
export function architectureDecisions(project, manifest = {}) {
  const dir = path.join(path.resolve(project, manifest.specs || 'specs'), 'architecture');
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const n of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
    const heads = [...read(path.join(dir, n)).matchAll(/^(##|###) (.+)$/gm)].map((m) => ({ level: m[1].length, name: m[2].trim() }));
    heads.forEach((h, i) => {
      const leaf = h.level === 3 || !(heads[i + 1]?.level === 3);
      if (leaf && !/diagram/i.test(h.name)) out.push({ file: `specs/architecture/${n}`, name: h.name });
    });
  }
  return out;
}

/** The Architecture Audit (evidence/audit/architecture.md; architecture/review.md before 0.3.111), or null. */
export function architectureAuditFile(project, manifest = {}) {
  const dir = evidenceDir(project, manifest);
  return [path.join(dir, 'audit', 'architecture.md'), path.join(dir, 'architecture', 'review.md')].find((f) => fs.existsSync(f)) || null;
}

/** The rows of the Architecture Audit's table: the decisions audited. */
export function auditedDecisions(project, manifest = {}) {
  const file = architectureAuditFile(project, manifest);
  if (!file) return 0;
  const lines = read(file).split('\n');
  let rows = 0;
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith('|') || !/^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) continue;
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith('|'); j++) rows++;
    break;
  }
  return rows;
}

/**
 * The second agent's Audit Reports (evidence/audit/<target>.md), but the architecture's, each with
 * the counts of its summary line ("N genuine · M fake · K not-exercised"); counts are null when the
 * report has no such line. [{ target, file, genuine, fake, notExercised }]
 */
export function auditReports(project, manifest = {}) {
  const dir = path.join(evidenceDir(project, manifest), 'audit');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((n) => n.endsWith('.md') && n !== 'architecture.md' && n !== 'README.md').sort().map((n) => {
    const file = path.join(dir, n);
    const m = read(file).match(/(\d+)\s*genuine\D{1,8}(\d+)\s*fake\D{1,8}(\d+)\s*not[- ]exercised/i);
    return { target: n.replace(/\.md$/, ''), file, genuine: m ? Number(m[1]) : null, fake: m ? Number(m[2]) : null, notExercised: m ? Number(m[3]) : null };
  });
}

/** The guides that apply (metamodel/shared/documentation.md): user (a UI), admin (roles), operations (deployed). [{ name, why, exists }]. */
export function guideWants(project, manifest = {}) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const app = path.resolve(project, manifest.app || 'app');
  const docs = path.join(app, 'docs');
  const overview = path.join(specs, 'architecture', 'overview.md');
  const hasUi = fs.existsSync(path.join(app, 'frontend')) || fs.existsSync(path.join(app, 'web'));
  const hasRoles = fs.existsSync(path.join(specs, 'requirements', 'roles'));
  const deployed = fs.existsSync(overview) && /^## Deployment/m.test(read(overview));
  return [
    hasUi && { name: 'user-guide', why: 'the application has a user interface' },
    hasRoles && { name: 'admin-guide', why: 'the application has roles and reference data to manage' },
    deployed && { name: 'operations-guide', why: 'the architecture states how it is deployed' },
  ].filter(Boolean).map((g) => ({ ...g, file: path.relative(project, path.join(docs, `${g.name}.md`)).split(path.sep).join('/'), exists: fs.existsSync(path.join(docs, `${g.name}.md`)) }));
}

const slug = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const section = (text, heading) => {
  const m = text.match(new RegExp(`^## ${heading}\\s*$([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'mi'));
  return m ? m[1].trim() : '';
};

/**
 * The diagrams the Method requires of these Specs (metamodel/requirements/*-diagram.md and
 * design/physical-data-model-diagram.md), each { kind, name, file, exists }:
 * the conceptual data model; a logical data model per capability (or one per main entity with parts); the use-case diagram; a behavior
 * diagram per use case; a state diagram per entity with business states; the physical data model.
 */
export function diagramInventory(project, manifest = {}) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const req = path.join(specs, 'requirements', 'diagrams');
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  // Each diagram is the evidence of the Target whose output it draws (its row): the requirements'
  // `diagrams`, the architecture's `architecture-diagrams`, ui-design's `navigation-diagram`,
  // persistence-design's `physical-data-model`.
  const need = (kind, name, file, row = 'diagrams') => ({ kind, name, file: rel(file), exists: fs.existsSync(file), row });
  const out = [];
  const entities = entityFiles(specs);
  const capabilitiesDir = path.join(specs, 'requirements', 'capabilities');
  // One logical data model per capability with entities (erd-<capability>.md), or, split, one page per main
  // entity with parts (erd-<entity folder>.md: an ABE's page before Method 0.7.0 is one).
  const placed = entities.map((f) => path.relative(capabilitiesDir, f).split(path.sep)).filter((parts) => parts.length >= 2 && parts[0] !== '..');
  const capabilities = [...new Set(placed.map((parts) => parts[0]))].sort();
  if (capabilities.length) out.push(need('Conceptual data model', 'all capabilities', path.join(req, 'erd.md')));
  for (const capability of capabilities) {
    const whole = need('Logical data model', capability, path.join(req, `erd-${capability}.md`));
    const folders = [...new Set(placed.filter((parts) => parts[0] === capability && parts.length >= 3).map((parts) => parts[1]))];
    const split = folders.length > 0 && folders.every((folder) => fs.existsSync(path.join(req, `erd-${folder}.md`)));
    out.push(whole.exists || !split ? whole : { ...whole, exists: true, file: rel(path.join(req, `erd-${folders[0]}.md`)) });
  }
  const useCases = useCaseFiles(specs);
  if (useCases.length) out.push(need('Use-case diagram', 'all use cases', path.join(req, 'use-cases.md')));
  for (const uc of useCases) out.push(need('Use-case behavior', path.basename(uc, '.md'), path.join(req, 'use-cases', path.basename(uc))));
  for (const file of entities) {
    const text = read(file);
    if (!section(text, 'States').replace(/^\s*$/gm, '').length) continue;
    const name = text.match(/^title:\s*(.+)$/m)?.[1].trim() || path.basename(file, '.md');
    out.push(need('State', name, path.join(req, `state-${slug(path.basename(file, '.md'))}.md`)));
  }
  if (fs.existsSync(path.join(specs, 'design', 'catalog.json')) || fs.existsSync(path.join(specs, 'design', 'capabilities'))) {
    out.push(need('Physical data model', 'all tables', path.join(specs, 'design', 'diagrams', 'pdm.md'), 'physical-data-model'));
  }
  // The architecture, once written, is drawn: its layers and components, and how they communicate
  // (metamodel/architecture/diagrams/architecture-diagram.md, interaction-diagram.md). With a user interface,
  // its pages are drawn as a map too, in Design (metamodel/design/diagrams/navigation-diagram.md).
  const archDiagrams = path.join(specs, 'architecture', 'diagrams');
  if (fs.existsSync(path.join(specs, 'architecture', 'overview.md'))) {
    out.push(need('Architecture', 'components and layers', path.join(archDiagrams, 'architecture.md'), 'architecture-diagrams'));
    // The interaction diagram is optional (Method 0.4.0): drawn only where a flow is not plain from
    // the architecture diagram, and then held to the same checks.
    if (fs.existsSync(path.join(archDiagrams, 'interactions.md'))) out.push(need('Interaction', 'how the layers communicate', path.join(archDiagrams, 'interactions.md'), 'architecture-diagrams'));
  }
  if (hasUserInterface(project, manifest) || fs.existsSync(path.join(specs, 'design', 'page-set.md'))) {
    out.push(need('Navigation', 'the pages and how a person moves through them', path.join(specs, 'design', 'diagrams', 'navigation.md'), 'navigation-diagram'));
  }
  return out;
}

// ---- What the application has, to know what it must prove -----------------------------------

const walkDirs = (dir, depth, visit) => {
  if (depth < 0 || !fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (visit(p, e.name) === false) return;
    walkDirs(p, depth - 1, visit);
  }
};

/** Whether the application has a database of its own: a migrations folder in the App area. */
export function hasDatabase(project, manifest = {}) {
  let found = false;
  walkDirs(path.resolve(project, manifest.app || 'app'), 3, (_p, name) => { if (/^migrations?$/i.test(name)) { found = true; return false; } return true; });
  return found;
}

/** Whether the application has a user interface: a frontend (or web) folder in the App area. */
export function hasUserInterface(project, manifest = {}) {
  const app = path.resolve(project, manifest.app || 'app');
  return ['frontend', 'web', 'ui', 'client'].some((n) => fs.existsSync(path.join(app, n)));
}

/**
 * The end-to-end scenarios that left screenshots: each folder under evidence/tests/screenshots/
 * holding at least one image (end-to-end-tests: <suite>/<feature>/<scenario>/NN-<step>.png).
 */
export function screenshotScenarios(project, manifest = {}) {
  const root = path.join(evidenceDir(project, manifest), 'tests', 'screenshots');
  let scenarios = 0, images = 0;
  walkDirs(root, 4, (p) => {
    const pngs = fs.readdirSync(p).filter((n) => /\.(png|jpe?g|webp)$/i.test(n)).length;
    if (pngs) { scenarios++; images += pngs; }
    return true;
  });
  return { scenarios, images };
}

// ---- Where the pages get their data (server/env-contract: SERVER_SOURCE, API_BASE) -----------

/** The project-root .env, as { KEY: value }; {} when there is none. */
export function projectEnv(project) {
  const file = path.join(project, '.env');
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of read(file).split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2').replace(/\s+#.*$/, '');
  }
  return out;
}

/** Whether the application has a backend of its own: a database, or a backend folder in the App area. */
export function hasOwnBackend(project, manifest = {}) {
  const app = path.resolve(project, manifest.app || 'app');
  return hasDatabase(project, manifest) || ['backend', 'server', 'api'].some((n) => fs.existsSync(path.join(app, n)));
}

// What, in a frontend file, calls the MDE runtime rather than the application's own backend.
const RUNTIME_CALLS = [
  [/[`'"]\/data\/|\/data\/\$\{/, 'reads /data/… (the runtime\'s records)'],
  [/[`'"$}]\/model[`'"?$]/, 'reads /model (the runtime\'s model)'],
  [/MDE_RUNTIME/, 'uses the MDE runtime\'s address (MDE_RUNTIME…)'],
  [/MDE_WORKBENCH_PORT|localhost:3091\b/, 'uses the Workbench\'s port'],
];

/**
 * The frontend's files that call the MDE runtime: [{ file, why }] (paths relative to the project),
 * and `reaches(file)`: whether a page file calls it itself or through a module it imports.
 */
export function runtimeCallers(project, manifest = {}) {
  const app = path.resolve(project, manifest.app || 'app');
  const roots = ['frontend', 'web', 'ui', 'client'].map((n) => path.join(app, n)).filter((d) => fs.existsSync(d));
  const callers = new Map();
  const visit = (dir, depth) => {
    if (depth > 8) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'dist', 'build', '.vite', 'coverage'].includes(e.name) || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { visit(p, depth + 1); continue; }
      if (!/\.(m?js|jsx|tsx?)$/.test(e.name)) continue;
      const text = read(p);
      const hit = RUNTIME_CALLS.find(([re]) => re.test(text));
      if (hit) callers.set(path.resolve(p), hit[1]);
    }
  };
  for (const r of roots) visit(r, 0);
  const rel = (p) => path.relative(project, p).split(path.sep).join('/');
  const resolveImport = (from, spec) => {
    const base = path.resolve(path.dirname(from), spec);
    return [base, ...['.js', '.jsx', '.ts', '.tsx', '.mjs'].map((x) => base + x), ...['index.js', 'index.jsx', 'index.ts'].map((x) => path.join(base, x))].find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
  };
  const reaches = (file) => {
    if (!file) return false;
    const abs = path.resolve(project, file);
    if (!fs.existsSync(abs)) return false;
    if (callers.has(abs)) return true;
    for (const m of read(abs).matchAll(/(?:import\s[^'"]*|import\s*\(\s*|require\s*\(\s*)['"](\.[^'"]+)['"]/g)) {
      const target = resolveImport(abs, m[1]);
      if (target && callers.has(path.resolve(target))) return true;
    }
    return false;
  };
  return { files: [...callers].map(([file, why]) => ({ file: rel(file), why })), reaches };
}

/**
 * The last migration run, from evidence/tests/logs/migrate.log (method/features/persistence/
 * runnable-migrate-seed.md): { exists, exit (the last `exit N` in it, or null), runs (how many
 * `exit` lines: one when the log holds the latest run only), at (the file's time) }.
 */
export function migrationRun(project, manifest = {}) {
  const file = path.join(evidenceDir(project, manifest), 'tests', 'logs', 'migrate.log');
  if (!fs.existsSync(file)) return { exists: false, exit: null, runs: 0, at: null, file };
  const exits = [...read(file).matchAll(/\bexit:?\s*(-?\d+)\b/gi)].map((m) => Number(m[1]));
  return { exists: true, exit: exits.length ? exits[exits.length - 1] : null, runs: exits.length, at: fs.statSync(file).mtime, file };
}

/**
 * What the last seed loaded, as the application reports it (evidence/built/seed.json:
 * { producedAt, entities: { <Entity>: rows } }), against the entities of the Specs: { reported,
 * producedAt, want: [entity], seeded: [entity], empty: [entity], file }. `inScope` (a Set of
 * capability folders, or null for the whole application) limits the Want to the Goal's scope.
 */
export function seedCoverage(project, manifest = {}, inScope = null, entities = new Map()) {
  const file = path.join(evidenceDir(project, manifest), 'built', 'seed.json');
  const report = readJson(file);
  const want = [...entities].filter(([, e]) => !inScope || !e.capability || inScope.has(e.capability)).map(([name]) => name).sort();
  const counts = report && typeof report.entities === 'object' && report.entities ? report.entities : null;
  const seeded = counts ? want.filter((n) => Number(counts[n]) > 0) : [];
  return { reported: Boolean(counts), producedAt: report?.producedAt || null, want, seeded, empty: want.filter((n) => !seeded.includes(n)), file };
}

/**
 * The audit, summed: every report under evidence/audit/ (the Architecture Audit with the others),
 * each with its counts, and every concern judged fake, most severe first. Read from each report's
 * summary line and its table (concern | verdict | witness | severity | fix).
 * { reports: [{ target, file, genuine, fake, notExercised }], genuine, fake, notExercised, fakes: [{ target, concern, severity, fix, file }] }
 */
export function auditSummary(project, manifest = {}) {
  const dir = path.join(evidenceDir(project, manifest), 'audit');
  const out = { reports: [], genuine: 0, fake: 0, notExercised: 0, fakes: [] };
  if (!fs.existsSync(dir)) return out;
  const RANK = { critical: 0, high: 1, medium: 2, low: 3 };
  for (const n of fs.readdirSync(dir).filter((x) => x.endsWith('.md') && x !== 'README.md').sort()) {
    const file = path.join(dir, n), text = read(file), target = n.replace(/\.md$/, '');
    const m = text.match(/(\d+)\s*genuine\D{1,8}(\d+)\s*fake\D{1,8}(\d+)\s*not[- ]exercised/i);
    const r = { target, file, genuine: m ? Number(m[1]) : null, fake: m ? Number(m[2]) : null, notExercised: m ? Number(m[3]) : null };
    out.reports.push(r);
    out.genuine += r.genuine || 0; out.fake += r.fake || 0; out.notExercised += r.notExercised || 0;
    let cols = null;
    for (const line of text.split('\n')) {
      if (!/^\s*\|/.test(line)) { cols = null; continue; }
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (!cols) { cols = cells.map((c) => c.toLowerCase()); continue; }
      if (/^:?-+:?$/.test(cells[0])) continue;
      const at = (k) => cells[cols.indexOf(k)] ?? '';
      if (cols.includes('verdict') && /^fake\b/i.test(at('verdict'))) out.fakes.push({ target, concern: at('concern') || at('decision') || cells[0], severity: at('severity').toLowerCase() || null, fix: at('fix') || null, file });
    }
  }
  out.fakes.sort((a, b) => (RANK[a.severity] ?? 9) - (RANK[b.severity] ?? 9) || a.target.localeCompare(b.target));
  return out;
}
