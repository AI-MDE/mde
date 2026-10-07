// Facts for the Evidence Package's items, read from what the runs left and what the Specs require
// (method/metamodel/evidence/README.md):
//
//   - testCounts: each suite's results, from its raw runner output in evidence/tests/ (Cucumber
//     JSON, Playwright JSON, Vitest JSON, or a plain { suite, passed, failed, skipped });
//   - buildParts: what the build produced, from evidence/tests/raw/build.json, which the
//     application's mde:build writes ({ parts: [{ name, output, files }] });
//   - storageChecked: the entities whose storage a passing scenario checked against the real,
//     migrated database (a Test Vocabulary phrase marked "checks": "storage");
//   - diagramInventory: the diagrams the Method requires of these Specs, and which exist.
import fs from 'node:fs';
import path from 'node:path';
import { scenariosWithResults } from './scenarios.mjs';
import { vocabularyParser } from './ui-check.mjs';
import { entityFiles } from './entity-files.mjs';
import { useCaseFiles } from './authorization.mjs';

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
  for (const dir of [path.join(tests, 'raw'), tests]) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.json') && n !== 'build.json').sort()) {
      const counts = countsFrom(readJson(path.join(dir, name)));
      const suite = name.replace(/\.json$/, '');
      if (counts && !out.some((o) => o.suite === suite)) out.push({ suite, file: path.relative(project, path.join(dir, name)).split(path.sep).join('/'), ...counts });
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
 * The entities whose storage passing scenarios checked against the migrated database: steps of a
 * Test Vocabulary phrase with "checks": "storage". Returns { checked: Set(entity), failing: Set(entity) }.
 */
export function storageChecked(project, manifest = {}) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const vocabulary = readJson(path.join(specs, 'design', 'test-vocabulary.json'));
  const storagePhrases = new Set(Object.entries(vocabulary?.steps || {}).filter(([, s]) => s.checks === 'storage').map(([id]) => id));
  const checked = new Set(), failing = new Set();
  if (!storagePhrases.size) return { checked, failing };
  const parse = vocabularyParser(vocabulary);
  for (const s of scenariosWithResults(project, manifest).scenarios) {
    for (const step of s.steps) {
      const p = parse(step.keyword, step.text);
      if (!p || !storagePhrases.has(p.phrase) || !p.entity) continue;
      (s.status === 'passed' ? checked : failing).add(p.entity);
    }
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

/** The guides that apply (metamodel/documentation.md): user (a UI), admin (roles), operations (deployed). [{ name, why, exists }]. */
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
 * the conceptual data model; a logical data model per ABE; the use-case diagram; a behavior
 * diagram per use case; a state diagram per entity with business states; the physical data model.
 */
export function diagramInventory(project, manifest = {}) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const req = path.join(specs, 'requirements', 'diagrams');
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  const need = (kind, name, file) => ({ kind, name, file: rel(file), exists: fs.existsSync(file) });
  const out = [];
  const entities = entityFiles(specs);
  const capabilitiesDir = path.join(specs, 'requirements', 'capabilities');
  const abes = [...new Set(entities.map((f) => path.relative(capabilitiesDir, f).split(path.sep)).filter((parts) => parts.length >= 3).map((parts) => parts[1]))].sort();
  if (abes.length) out.push(need('Conceptual data model', 'all ABEs', path.join(req, 'erd.md')));
  for (const abe of abes) out.push(need('Logical data model', abe, path.join(req, `erd-${abe}.md`)));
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
    out.push(need('Physical data model', 'all tables', path.join(specs, 'design', 'diagrams', 'pdm.md')));
  }
  return out;
}
