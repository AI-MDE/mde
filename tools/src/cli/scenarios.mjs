// The application's test scenarios and their last results, as the checks and the Workbench read
// them: every scenario of every `.feature` file under the App area, with its tags (the feature's
// included), and the newest Cucumber JSON report under the Evidence area.
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const SKIP = new Set(['node_modules', '.git', 'dist', 'build']);

/** Every .feature file under a folder. */
export function featureFiles(dir) {
  const out = [];
  (function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (e.name.endsWith('.feature')) out.push(p);
    }
  })(dir);
  return out.sort();
}

/**
 * The scenarios of a feature file: [{ file, line, name, tags, steps }], each with the feature's tags
 * too; a step is { keyword, text, line }, its keyword resolved (And and But continue the previous).
 */
export function scenariosIn(file) {
  const out = [];
  let pending = [], featureTags = [], current = null, last = 'Given';
  read(file).split('\n').forEach((text, i) => {
    const t = text.trim();
    if (t.startsWith('@')) { pending.push(...t.split(/\s+/).filter((x) => x.startsWith('@'))); return; }
    if (/^Feature:/.test(t)) { featureTags = pending; pending = []; return; }
    const m = t.match(/^(?:Scenario Outline|Scenario Template|Scenario|Example):\s*(.*)$/);
    if (m) { current = { file, line: i + 1, name: m[1], tags: [...featureTags, ...pending], steps: [] }; out.push(current); pending = []; last = 'Given'; return; }
    if (/^(Background|Rule|Examples|Scenarios):/.test(t)) { pending = []; current = null; return; }
    const s = t.match(/^(Given|When|Then|And|But|\*)\s+(.+)$/);
    if (s && current) {
      last = ['And', 'But', '*'].includes(s[1]) ? last : s[1];
      current.steps.push({ keyword: last, text: s[2], line: i + 1 });
    }
  });
  return out;
}

/** The newest Cucumber JSON report under the Evidence area: { file, at, report }, or null. */
export function latestReport(project, manifest = {}) {
  const evidence = path.resolve(project, typeof manifest.evidence === 'string' ? manifest.evidence : 'evidence');
  const found = [];
  // This run's runner output (evidence/tests/runs/latest, MDE_RESULTS_DIR) comes first, whatever its age.
  const latest = path.join(evidence, 'tests', 'runs', 'latest');
  (function walkLatest(d, depth) {
    if (depth > 2 || !fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walkLatest(p, depth + 1);
      else if (e.name.endsWith('.json')) {
        let report = null;
        try { report = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { continue; }
        if (Array.isArray(report) && report.some((f) => typeof f?.uri === 'string' && Array.isArray(f.elements))) found.push({ file: p, at: fs.statSync(p).mtime, report, fresh: true });
      }
    }
  })(latest, 0);
  if (found.length) return found.sort((a, b) => b.at - a.at)[0];
  (function walk(d, depth) {
    if (depth > 2 || !fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1); else if (e.name.endsWith('.json')) found.push({ file: p, at: fs.statSync(p).mtime });
    }
  })(evidence, 0);
  for (const r of found.sort((a, b) => b.at - a.at)) {
    let report = null;
    try { report = JSON.parse(fs.readFileSync(r.file, 'utf8')); } catch { continue; }
    if (Array.isArray(report) && report.some((f) => typeof f?.uri === 'string' && Array.isArray(f.elements))) return { ...r, report };
  }
  return null;
}

const RANK = ['passed', 'skipped', 'pending', 'undefined', 'ambiguous', 'failed'];
const worst = (a, b) => (RANK.indexOf(b) > RANK.indexOf(a) ? b : a);

/**
 * A feature file's results in a Cucumber JSON report (the file's path ends in the report's `uri`):
 * Map(scenario line → { status, steps: Map(step line → { status, error }) }), a scenario's
 * background steps included; null when the report does not cover the file.
 */
export function scenarioResults(report, featurePath) {
  if (!Array.isArray(report)) return null;
  const target = featurePath.replace(/\\/g, '/').toLowerCase();
  const entry = report.find((f) => typeof f?.uri === 'string' && target.endsWith(f.uri.replace(/\\/g, '/').toLowerCase().replace(/^\.\//, '')));
  if (!entry || !Array.isArray(entry.elements)) return null;
  const scenarios = new Map();
  let background = null;
  for (const el of entry.elements) {
    const steps = (el.steps || []).filter((s) => !s.hidden && typeof s.line === 'number').map((s) => [s.line, { status: s.result?.status || 'undefined', error: s.result?.error_message }]);
    const status = steps.reduce((acc, [, r]) => worst(acc, r.status), 'passed');
    if (el.type === 'background') { background = { status, steps }; continue; }
    const previous = scenarios.get(el.line);
    scenarios.set(el.line, { status: worst(previous?.status || 'passed', worst(background?.status || 'passed', status)), steps: new Map([...(background?.steps || []), ...steps]) });
    background = null;
  }
  return scenarios;
}

/**
 * What a scenario claims to do, by its tags alone (no step phrasing is read: tests are the agent's
 * claims, judged honest by the Audit): each `@<entity>.<operation>` it performs, refused when it is
 * tagged `@refusal`, through the pages when `@e2e`; each `@page:<page>` it uses. Returns
 * [{ entity, operation, refusal, surface, page }] (entity and operation as their tags spell them).
 */
export function scenarioActs(tags = []) {
  const surface = tags.includes('@e2e') ? 'ui' : 'api';
  const refusal = tags.includes('@refusal');
  const out = [];
  for (const t of tags) {
    const op = t.match(/^@([a-z0-9-]+)\.([a-z0-9-]+)$/i);
    if (op) out.push({ entity: op[1], operation: op[2], refusal, surface, page: null });
    const page = t.match(/^@page:(.+)$/);
    if (page) out.push({ entity: null, operation: null, refusal: false, surface: 'ui', page: page[1] });
  }
  return out;
}

/** Every scenario under the App area with its last status: passed, failed (or another Cucumber status), or not-run. */
export function scenariosWithResults(project, manifest = {}) {
  const app = path.resolve(project, manifest.app || 'app');
  const last = latestReport(project, manifest);
  const byFile = new Map();
  return {
    at: last?.at ?? null,
    scenarios: featureFiles(app).flatMap((file) => {
      if (!byFile.has(file)) byFile.set(file, last ? scenarioResults(last.report, file) : null);
      const results = byFile.get(file);
      return scenariosIn(file).map((s) => ({ ...s, status: results?.get(s.line)?.status ?? 'not-run' }));
    }),
  };
}

/**
 * The features the latest report names that no feature file under the App area matches (its `uri`
 * points at a path that doesn't exist, often after a file moved): their scenarios are counted
 * nowhere, so `mde verify` reports them instead of passing over them in silence.
 * { report: the report's path, or null; missing: [{ uri, scenarios }] }
 */
export function unmatchedReportFeatures(project, manifest = {}) {
  const app = path.resolve(project, manifest.app || 'app');
  const last = latestReport(project, manifest);
  if (!last) return { report: null, missing: [] };
  const norm = (p) => p.split('\\').join('/').toLowerCase().replace(/^\.\//, '');
  const files = featureFiles(app).map((f) => norm(f));
  const missing = last.report
    .filter((f) => typeof f?.uri === 'string' && !files.some((t) => t.endsWith(norm(f.uri))))
    .map((f) => ({ uri: f.uri.split('\\').join('/'), scenarios: (f.elements || []).filter((e) => e.type !== 'background').length }));
  return { report: last.file, missing };
}

// Every tag in the App area's tests: Gherkin tags, and tags written in test names.
export function scenarioTags(appDir) {
  const tags = new Set();
  (function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'build'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      // A Gherkin scenario's tags, or a tag in a test's name (`it("adds a customer @add-customer")`).
      else if (/\.feature$|\.(test|spec)\.[cm]?[jt]sx?$/.test(e.name)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/(?:^|[\s"'`(])@([a-z][a-z0-9-]*(?:[.:][a-z][a-z0-9-]*)?)/gm)) tags.add(m[1]);
    }
  })(appDir);
  return tags;
}
