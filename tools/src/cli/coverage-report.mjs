// Coverage by surface, built and tested together, for the Evidence Package (method/metamodel/
// evidence/coverage.md), generated, never written:
//
//   - API (evidence/coverage/api.md): every requirement the server realizes, from the Specs (use
//     cases, business rules, entity operations, applied Features), each tested (proven by passing
//     scenarios through the API), built but not tested, deferred to a later slice, or missed;
//     then the backend code the tests exercised.
//   - Pages (evidence/coverage/pages.md): each page the application lists in its implementation
//     map (evidence/coverage/raw/implementation.json), built (it exists and reads the real API)
//     and tested (a passing end-to-end scenario uses it), its operations, the use cases walked in
//     the browser; then the frontend code the tests exercised.
//
// What is deferred comes from the current slice (work/targets.json): outside its scope, or deferred by it. A scenario
// proves a use case, rule or Feature by its tag (@<use-case>, @rule:<rule>, @feature:<id>/<promise>), and an
// operation by its operation tag (@<entity>.<operation>; refused, with @refusal); a scenario tagged
// @e2e acts through the pages, and @page:<page> names a page it uses (scenarios.mjs scenarioActs). Each instrumented
// run leaves an Istanbul coverage summary under evidence/coverage/raw/<run>/, with a run.json.
import fs from 'node:fs';
import path from 'node:path';
import { readCatalog, readDesigns, readEntities, storageFor } from './design-model.mjs';
import { useCaseFiles, readUseCase } from './authorization.mjs';
import { entityFiles } from './entity-files.mjs';
import { scenariosWithResults, scenarioActs } from './scenarios.mjs';
import { readBusinessRules } from './business-rules.mjs';
import { analyzeTerms } from './terms-check.mjs';
import { testCounts, runtimeCallers } from './evidence-facts.mjs';
import { readGoal } from './evidence-outline.mjs';
import { rawCoverage } from './native-results.mjs';

const read = (file) => fs.readFileSync(file, 'utf8');
const readJson = (file) => { try { return JSON.parse(read(file)); } catch { return null; } };
const slug = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const posix = (p) => p.split(path.sep).join('/');

/** A row's status from its scenarios: proven (all passed), failing, not-run, or uncovered. */
function statusOf(scenarios) {
  if (!scenarios.length) return 'uncovered';
  if (scenarios.some((s) => !['passed', 'not-run'].includes(s.status))) return 'failing';
  if (scenarios.some((s) => s.status === 'not-run')) return 'not-run';
  return 'proven';
}
const STATUS = { proven: '✅ proven', failing: '❌ failing', 'not-run': '⏸️ not run', uncovered: '🔴 no scenario' };

/**
 * What the API scenarios prove, per requirement from the Specs: { at, groups: [{ name, rows: [{ key,
 * capability, requirement, ref, scenarios, refusals?, status }] }], counts, ui }. A scenario tagged
 * @e2e, or naming a page (@page:<page>), acts through the pages: it is left out here and returned
 * as `ui`, for the pages' coverage.
 */
export function analyzeTestCoverage({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const rel = (f) => posix(path.relative(project, f));
  const { at, scenarios } = scenariosWithResults(project, manifest);
  const brief = (s) => ({ file: rel(s.file), line: s.line, name: s.name, status: s.status });
  const parsed = scenarios.map((s) => ({ s, steps: scenarioActs(s.tags).map((p) => ({ p })) }));
  const isUi = (x) => x.s.tags.includes('@e2e') || x.steps.some((y) => y.p?.surface === 'ui');
  const api = parsed.filter((x) => !isUi(x));
  const acts = api.map((x) => ({ s: x.s, steps: x.steps.filter((y) => y.p?.entity && y.p.operation) }));
  const tagged = (tag) => api.filter((x) => x.s.tags.includes(tag)).map((x) => brief(x.s));
  const capabilitiesDir = path.join(specs, 'requirements', 'capabilities');
  const capabilityOf = (file) => { const parts = path.relative(capabilitiesDir, file).split(path.sep); return parts.length > 1 && parts[0] !== '..' ? parts[0] : null; };
  const entities = readEntities(specs);

  const groups = [];
  // Use cases, by their file's name.
  const names = new Map();
  for (const file of entityFiles(specs)) names.set(path.resolve(file).toLowerCase(), read(file).match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '') || path.basename(file, '.md'));
  groups.push({ name: 'Use cases', rows: useCaseFiles(specs).map((file) => {
    const uc = readUseCase(file, names);
    const found = tagged(`@${path.basename(file, '.md')}`);
    return { key: `use-case:${path.basename(file, '.md')}`, capability: capabilityOf(file), requirement: uc.title, ref: rel(file), scenarios: found, status: statusOf(found) };
  }) });
  // Business rules, from the requirements: scenarios tagged @rule:<id>.
  groups.push({ name: 'Business rules', rows: readBusinessRules(specs).map((r) => {
    const found = tagged(`@rule:${r.id}`);
    return { key: `rule:${r.id}`, capability: (r.entity && entities.get(r.entity)?.capability) || capabilityOf(r.file), requirement: r.name, ref: rel(r.file), scenarios: found, status: statusOf(found) };
  }) });
  // Entity operations: performed by a scenario tagged with the operation; refused to a role by one also tagged @refusal.
  const opRows = [];
  for (const [entity, e] of entities) for (const op of e.operations) {
    const match = (p) => slug(p.entity) === slug(entity) && slug(p.operation) === slug(op);
    const performing = acts.filter((a) => a.steps.some((x) => !x.p.refusal && match(x.p))).map((a) => brief(a.s));
    const refusing = acts.filter((a) => a.steps.some((x) => x.p.refusal && match(x.p))).map((a) => brief(a.s));
    opRows.push({ key: `operation:${entity}.${op}`, capability: e.capability || null, requirement: `${entity} · ${op}`, entity, operation: op, ref: rel(e.file), scenarios: performing, refusals: refusing, status: statusOf(performing) });
  }
  groups.push({ name: 'Entity operations', rows: opRows });
  // Features: a scenario tagged @feature:<id>/<promise>, for every Feature the designs apply.
  const terms = analyzeTerms({ project, manifest }).terms.filter((t) => t.appliedBy.length);
  groups.push({ name: 'Features', rows: terms.map((t) => ({ key: `feature:${t.id}`, capability: null, requirement: t.id, ref: t.description || '', scenarios: t.scenarios, status: statusOf(t.scenarios) })) });

  const all = groups.flatMap((g) => g.rows);
  const counts = { total: all.length, proven: 0, failing: 0, 'not-run': 0, uncovered: 0 };
  for (const r of all) counts[r.status]++;
  return { at, groups, counts, ui: parsed.filter(isUi).map((x) => ({ ...brief(x.s), tags: x.s.tags, steps: x.steps.map((y) => y.p).filter(Boolean) })) };
}

/** The instrumented runs: each folder under evidence/coverage/ holding a coverage-summary.json. */
function readRuns(coverageDir, project) {
  const runs = [];
  (function walk(dir, depth) {
    if (depth > 3 || !fs.existsSync(dir)) return;
    const summaryFile = path.join(dir, 'coverage-summary.json');
    if (fs.existsSync(summaryFile)) {
      const summary = readJson(summaryFile);
      if (summary?.total) {
        const run = readJson(path.join(dir, 'run.json')) || {};
        const files = Object.entries(summary).filter(([k]) => k !== 'total').map(([file, v]) => ({ file: posix(path.isAbsolute(file) ? path.relative(project, file) : file), lines: v.lines, branches: v.branches }));
        runs.push({ dir, name: run.layer || path.basename(dir), run: run.run || null, tool: run.tool || null, excluded: run.excluded || [], total: summary.total, files, html: fs.existsSync(path.join(dir, 'index.html')) ? path.join(dir, 'index.html') : null });
      }
      return;
    }
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) walk(path.join(dir, e.name), depth + 1);
  })(coverageDir, 0);
  return runs.sort((a, b) => a.name.localeCompare(b.name));
}

const pct = (covered, total) => (total ? Math.round((1000 * covered) / total) / 10 : 100);

/** The code the instrumented runs executed: { runs, overall: { lines, branches } | null, threshold }. */
export function analyzeCodeCoverage({ project, manifest = {} }) {
  const evidence = path.resolve(project, typeof manifest.evidence === 'string' ? manifest.evidence : 'evidence');
  // This run's raw coverage (Cobertura, LCOV) under MDE_RESULTS_DIR first: computed here, from the
  // tools' own output (method/architecture/formats.md); then the summaries under evidence/coverage/.
  const raw = rawCoverage(path.join(evidence, 'tests', 'runs', 'latest')).map((c) => ({
    dir: path.dirname(c.file), name: c.name, run: null, tool: c.tool, excluded: [], fresh: true, total: c.summary.total, html: null,
    files: Object.entries(c.summary).filter(([k]) => k !== 'total').map(([file, v]) => ({ file: posix(path.isAbsolute(file) ? path.relative(project, file) : file), lines: v.lines, branches: v.branches })),
  }));
  const runs = [...raw, ...readRuns(path.join(evidence, 'coverage'), project).filter((r) => !raw.some((x) => x.name === r.name))];
  const threshold = Number(manifest.coverage?.threshold) || 80;
  const sum = (k) => runs.reduce((acc, r) => ({ covered: acc.covered + (r.total[k]?.covered || 0), total: acc.total + (r.total[k]?.total || 0) }), { covered: 0, total: 0 });
  const lines = sum('lines'), branches = sum('branches');
  const overall = runs.length ? { lines: pct(lines.covered, lines.total), branches: pct(branches.covered, branches.total) } : null;
  return { runs, overall, threshold };
}

/**
 * The work's scope (work/targets.json): the slice its records cover (their capabilities and use
 * cases, when no record is for the whole Goal) and what is delayed, each entry { items, until,
 * reason }. An item is a record's scope: a capability's name, "pages" (every page), "page:<name>",
 * "capability:<name>", "use-case:<name>", "operation:<Entity>.<operation>", "rule:<slug>" or
 * "feature:<id>" (by the Feature's id; the retired "term:<id>" delays nothing). Without a slice or
 * anything delayed, everything the Specs state in the Goal's scope is in scope.
 */
export function readScope(project, manifest = {}) {
  // The Goal's scope: a requirement of a capability outside it is out of scope, reported as
  // deferred to another Goal, never as missed. Inside it, one outside the current slice's scope
  // is deferred to a later slice.
  const goal = readGoal(project, manifest);
  const work = goal.work;
  const deferred = work.deferred || [];
  const sliceScope = work.sliceScope;
  const sliceId = sliceScope ? [...(sliceScope.capabilities || []), ...(sliceScope.useCases || []).map((u) => `use-case:${u}`)].join(', ') : work.sliceName || null;
  const inGoal = goal.scope === 'whole' ? null : new Set(goal.scope.capabilities);
  const inSlice = sliceScope?.capabilities ? new Set(sliceScope.capabilities) : null;
  const sliceUseCases = sliceScope?.useCases ? new Set(sliceScope.useCases) : null;
  const outsideGoal = { items: [], until: 'another Goal', reason: 'outside this Goal\'s scope', outOfScope: true };
  const outsideSlice = { items: [], until: 'a later slice', reason: `outside the current slice (${sliceId})` };
  return {
    // Where the deferrals are written: work/targets.json, or work/current/scope.json before it.
    file: posix(path.relative(project, goal.work.legacy ? path.join(path.resolve(project, manifest.work || 'work'), 'current', 'scope.json') : goal.work.file)), exists: goal.work.exists || deferred.length > 0, slice: sliceId, sliceScope: sliceScope || null, deferred, goalScope: goal.scope,
    /** The deferral that covers a requirement (outside the Goal; delayed by its key, its capability, or "pages" for a page; outside the slice), or null. */
    deferralOf: (key, capability, isPage = false) => (inGoal && capability && !inGoal.has(capability) ? outsideGoal : null)
      || deferred.find((d) => d.items.some((i) => i === key || (capability && (i === capability || i === `capability:${capability}`)) || (isPage && i === 'pages')))
      || (inSlice && capability && !inSlice.has(capability) ? outsideSlice : null)
      || (sliceUseCases && key?.startsWith('use-case:') && !sliceUseCases.has(key.slice('use-case:'.length)) ? outsideSlice : null),
  };
}

/**
 * The application's inventory of what is built (evidence/built/inventory.json, or its earlier
 * name evidence/coverage/raw/implementation.json): { requirements, pages }, or null.
 */
function readMap(project, manifest) {
  const evidence = path.resolve(project, typeof manifest.evidence === 'string' ? manifest.evidence : 'evidence');
  const file = [path.join(evidence, 'built', 'inventory.json'), path.join(evidence, 'coverage', 'raw', 'implementation.json')].find((f) => fs.existsSync(f)) || path.join(evidence, 'built', 'inventory.json');
  const map = readJson(file);
  return { file: posix(path.relative(project, file)), requirements: map?.requirements || null, pages: Array.isArray(map?.pages) ? map.pages : null };
}

// A requirement on a surface: tested (built, and proven by passing tests), untested (built, not
// proven), deferred (not built, and the current slice defers it), or missed (not built, in scope).
// A requirement a test proves is built, whatever else says so.
const STATE = { tested: '✅ tested', untested: '⚠️ built, not tested', failing: '❌ tests failing', deferred: '🗓️ deferred', missed: '❌ missed' };
const stateOf = (built, proof, deferral) => (proof === 'proven' ? 'tested' : proof === 'failing' ? 'failing' : built ? 'untested' : deferral ? 'deferred' : 'missed');

/**
 * Coverage by surface, built and tested together: { scope, map, api: { groups, counts, run },
 * pages: { mapped, rows, counts, useCases, run } }.
 */
export function analyzeSurfaces({ project, manifest = {} }) {
  const tests = analyzeTestCoverage({ project, manifest });
  const code = analyzeCodeCoverage({ project, manifest });
  const scope = readScope(project, manifest);
  const map = readMap(project, manifest);
  const exists = (f) => fs.existsSync(path.resolve(project, f));
  const runFor = (...names) => code.runs.find((r) => names.includes(r.name)) || null;

  // API: every requirement the server realizes, proven through the API.
  const apiGroups = tests.groups.map((g) => ({ name: g.name, rows: g.rows.map((row) => {
    const mapped = Object.entries(map.requirements?.[row.key] || {}).filter(([layer]) => layer !== 'ui' && layer !== 'db').flatMap(([, f]) => (Array.isArray(f) ? f : [f])).filter(exists);
    const built = row.status === 'proven' || mapped.length > 0;
    const deferral = scope.deferralOf(row.key, row.capability);
    const proof = row.status === 'proven' ? 'proven' : row.status === 'failing' ? 'failing' : 'none';
    return { ...row, built, files: mapped, deferral, state: stateOf(built, proof, deferral) };
  // Outside the Goal's scope: not wanted by this Goal, so neither counted nor shown as deferred work.
  }).filter((row) => !row.deferral?.outOfScope) })).filter((g) => g.rows.length);
  const tally = (rows) => ({ total: rows.length, ...Object.fromEntries(Object.keys(STATE).map((s) => [s, rows.filter((r) => r.state === s).length])) });

  // Pages: the application reports the pages it generated (its page inventory, the `pages` of its
  // implementation map), since pages are not designed one by one. What the Specs want is that their
  // entities, operations and use cases are on pages: each inventory page says which it covers.
  // A page is built when its file exists and it reads the real API; tested when a passing
  // end-to-end scenario uses it. An operation is tested through the pages when such a scenario
  // performs it through a page; a use case is walked when such a scenario, tagged with it, passes.
  const ui = tests.ui;
  const passingUi = ui.filter((s) => s.status === 'passed');
  const browserTests = testCounts(project, manifest).filter((x) => x.browser).flatMap((x) => x.tests || []);
  const listed = map.pages || [];
  const runtime = runtimeCallers(project, manifest);
  const usesPage = (s, name) => s.steps.some((st) => st.page && slug(st.page) === slug(name));
  const pageRows = listed.map((p) => {
    const name = String(p.page || p.name || p.file || '');
    const file = p.file || null;
    // The data source is what the page's code calls, not what the inventory says: a page that
    // reaches the MDE runtime (itself or through a module it imports) is not built on the real API.
    const dataSource = runtime.reaches(file) ? 'runtime' : (p.dataSource || 'api');
    const built = Boolean(file && exists(file)) && dataSource === 'api';
    const by = passingUi.filter((s) => usesPage(s, name) || (p.useCase && s.tags.includes(`@${p.useCase}`)));
    const deferral = scope.deferralOf(`page:${name}`, p.capability || null, true);
    const proof = by.length ? 'proven' : 'none';
    return { page: name, kind: p.kind || null, entity: p.entity || p.abe || null, useCase: p.useCase || null, file, dataSource, entities: (p.entities || []).map(String), operations: (p.operations || []).map(String), useCases: [p.useCase, ...(p.useCases || [])].filter(Boolean), built, scenarios: by.map(({ steps, tags, ...s }) => s), deferral, state: stateOf(built, proof, deferral) };
  }).filter((row) => !row.deferral?.outOfScope); // pages outside the Goal's scope are not counted
  const specEntities = readEntities(path.resolve(project, manifest.specs || 'specs'));
  const onPages = (pick) => new Set(pageRows.filter((r) => r.built).flatMap(pick));
  const entitiesOn = onPages((r) => r.entities.map(slug));
  const opsOn = onPages((r) => r.operations.map((o) => slug(o.replace('.', ' '))));
  const useCasesOn = onPages((r) => r.useCases);
  const entityRows = [...specEntities.keys()].map((entity) => ({ entity, onPage: entitiesOn.has(slug(entity)), pages: pageRows.filter((r) => r.built && r.entities.map(slug).includes(slug(entity))).map((r) => r.page) }));
  const opRows = [...specEntities].flatMap(([entity, e]) => [...e.operations].map((operation) => {
    const key = slug(`${entity} ${operation}`);
    const by = passingUi.filter((s) => s.steps.some((st) => st.surface === 'ui' && !st.refusal && st.operation && slug(st.entity) === slug(entity) && slug(st.operation) === slug(operation)));
    return { operation: `${entity}.${operation}`, onPage: opsOn.has(key), pages: pageRows.filter((r) => r.built && r.operations.map((o) => slug(o.replace('.', ' '))).includes(key)).map((r) => r.page), tested: by.length > 0, scenarios: by.map(({ steps, tags, ...s }) => s) };
  }));
  const useCaseRows = (tests.groups.find((g) => g.name === 'Use cases')?.rows || []).map((uc) => {
    const id = uc.key.slice('use-case:'.length);
    const walked = ui.filter((s) => s.tags.includes(`@${id}`));
    const browser = browserTests.filter((t) => (t.tags || []).includes(`@${id}`));
    return { ...uc, onPage: useCasesOn.has(id), walked: walked.map(({ steps, tags, ...s }) => s), browser, walkedStatus: statusOf(walked) === 'proven' || browser.some((t) => t.passed) ? 'proven' : statusOf(walked) };
  });
  return {
    scope, map,
    api: { groups: apiGroups, counts: tally(apiGroups.flatMap((g) => g.rows)), run: runFor('backend', 'api', 'server') },
    pages: {
      mapped: Boolean(map.pages), rows: pageRows, counts: tally(pageRows),
      built: pageRows.filter((r) => r.built).length, tested: pageRows.filter((r) => r.state === 'tested').length,
      entities: { want: entityRows.length, on: entityRows.filter((r) => r.onPage).length, rows: entityRows },
      operations: { want: opRows.length, on: opRows.filter((r) => r.onPage).length, tested: opRows.filter((r) => r.tested).length, rows: opRows },
      useCases: { want: useCaseRows.length, on: useCaseRows.filter((r) => r.onPage).length, walked: useCaseRows.filter((r) => r.walkedStatus === 'proven').length, rows: useCaseRows },
      ui, browserTests, run: runFor('frontend', 'ui', 'web'),
    },
    threshold: code.threshold, at: tests.at,
  };
}

const share = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '0%');
function tally(rows) { return { total: rows.length, ...Object.fromEntries(Object.keys(STATE).map((s) => [s, rows.filter((r) => r.state === s).length])) }; }
// "3 deferred to Slice 2", "2 missed": what is not yet tested, named, after what is.
function notYet(counts, rows) {
  const until = [...new Set(rows.filter((r) => r.state === 'deferred').map((r) => r.deferral?.until).filter(Boolean))];
  return [
    counts.untested ? `${counts.untested} built, not tested` : '',
    counts.failing ? `${counts.failing} with failing tests` : '',
    counts.deferred ? `${counts.deferred} deferred${until.length ? ` to ${until.join(', ')}` : ''}` : '',
    counts.missed ? `${counts.missed} missed` : '',
  ].filter(Boolean).join('; ');
}
const statusFrom = (counts) => (!counts.total ? 'missing' : counts.failing || counts.missed ? 'failed' : counts.untested || counts.deferred ? 'partial' : 'passed');
const scopeLine = (scope) => (scope.sliceScope ? `Current slice: ${[...(scope.sliceScope.capabilities || []).map((c) => `capability **${c}**`), ...(scope.sliceScope.useCases || []).map((u) => `use case **${u}**`)].join(', ')}. ` : scope.slice ? `Current slice: **${scope.slice}**. ` : '') + (scope.deferred.length ? `Deferred by the current work (\`${scope.file}\`): ${scope.deferred.map((d) => `${d.items.join(', ')}${d.until ? `, until ${d.until}` : ''}${d.reason ? ` (${d.reason})` : d.until ? '' : ', until a later slice'}`).join('; ')}.` : 'Nothing is deferred: everything the Specs state is in scope.');

/** The API's coverage, measured (no report written): { status, detail, want, built, tested, exercised }. */
export function apiCoverage(r) {
  const c = r.api.counts, rows = r.api.groups.flatMap((x) => x.rows);
  const built = rows.filter((x) => x.built).length, tested = c.tested, exercised = r.api.run ? r.api.run.total.lines.pct : null;
  return { status: statusFrom(c), detail: c.total ? `${tested} of ${c.total} requirements tested (${share(tested, c.total)})` : 'No requirements in the Specs yet', want: c.total, built, tested, exercised, threshold: r.threshold };
}

/** The pages' coverage, measured (no report written): what writePagesCoverage returns, without its report. */
export function pagesCoverage(r) {
  const p = r.pages, listed = p.rows.length, exercised = p.run ? p.run.total.lines.pct : null;
  const complete = p.mapped && p.built === listed && p.entities.on === p.entities.want && p.operations.on === p.operations.want && p.useCases.on === p.useCases.want && p.tested === listed;
  return {
    status: !p.entities.want ? 'missing' : !p.mapped ? 'missing' : complete ? 'passed' : 'partial',
    detail: p.mapped ? `${p.built} of ${listed} pages built on the real API` : 'The application does not report its pages yet',
    mapped: p.mapped, listed, built: p.built, tested: p.tested,
    entities: { want: p.entities.want, on: p.mapped ? p.entities.on : null }, operations: { want: p.operations.want, on: p.mapped ? p.operations.on : null, tested: p.operations.tested },
    useCases: { want: p.useCases.want, on: p.mapped ? p.useCases.on : null, walked: p.useCases.walked }, exercised, threshold: r.threshold,
  };
}

/**
 * The API: evidence/coverage/api.md. Returns { status, detail, report, want, built, tested,
 * exercised }: the requirements wanted, built and tested, and the backend's lines exercised (%).
 */
export function writeApiCoverage({ project, manifest = {}, reportFile }) {
  const r = analyzeSurfaces({ project, manifest });
  const a = r.api, c = a.counts;
  const fromReport = (p) => posix(path.relative(path.dirname(reportFile), path.resolve(project, p)));
  const link = (s) => `[${cell(s.name)}](${fromReport(s.file)}#L${s.line})`;
  const rows = a.groups.flatMap((x) => x.rows);
  const built = rows.filter((x) => x.built).length, tested = c.tested;
  const exercised = a.run ? a.run.total.lines.pct : null;
  const detail = c.total ? `${tested} of ${c.total} requirements tested (${share(tested, c.total)})` : 'No requirements in the Specs yet';
  const lines = [
    '# API — built and tested', '',
    'Everything the server realizes, from the Specs. **Built**: the code for it exists. **Tested**: passing scenarios prove it through the API (a requirement a passing test proves is built). **Exercised**: the share of the backend\'s code lines the tests ran.', '',
    '| | Want | Have | % |', '|---|---|---|---|',
    `| Requirements built | ${c.total} | ${built} | ${share(built, c.total)} |`,
    `| Requirements tested | ${c.total} | ${tested} | ${share(tested, c.total)} |`,
    `| Backend code exercised | ${r.threshold}% of its lines | ${exercised == null ? 'not measured' : `${exercised}%`} | ${exercised == null ? '—' : exercised >= r.threshold ? '✅' : '⚠️'} |`,
    '',
    scopeLine(r.scope), '',
    '| Requirements | Want | Tested | Built, not tested | Failing | Deferred | Missed |', '|---|---|---|---|---|---|---|',
    ...a.groups.map((x) => { const t = tally(x.rows); return `| ${x.name} | ${t.total} | ${t.tested} | ${t.untested} | ${t.failing} | ${t.deferred} | ${t.missed} |`; }),
    '',
    ...a.groups.flatMap((x) => [
      `## ${x.name}`, '',
      '| Requirement | State | Proven by |', '|---|---|---|',
      ...x.rows.map((row) => `| ${cell(row.requirement)} | ${STATE[row.state]}${row.state === 'deferred' && row.deferral?.until ? ` until ${cell(row.deferral.until)}` : ''} | ${row.scenarios.map((s) => `${s.status === 'passed' ? '✅' : '❌'} ${link(s)}`).join('<br>') || '—'} |`),
      '',
    ]),
    ...codeSection(a.run, r.threshold, reportFile, fromReport, 'backend'),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return { status: statusFrom(c), detail, report: reportFile, want: c.total, built, tested, exercised };
}

/**
 * The pages: evidence/coverage/pages.md, from the application's page inventory. Returns { status,
 * detail, report, mapped, listed, built, tested, entities: { want, on }, operations: { want, on,
 * tested }, useCases: { want, on, walked }, exercised }.
 */
export function writePagesCoverage({ project, manifest = {}, reportFile }) {
  const r = analyzeSurfaces({ project, manifest });
  const p = r.pages;
  const fromReport = (f) => posix(path.relative(path.dirname(reportFile), path.resolve(project, f)));
  const link = (s) => `[${cell(s.name)}](${fromReport(s.file)}#L${s.line})`;
  const listed = p.rows.length;
  const exercised = p.run ? p.run.total.lines.pct : null;
  const row = (label, have, want) => `| ${label} | ${want} | ${have == null ? 'not reported' : have} | ${have == null || !want ? '—' : share(have, want)} |`;
  const detail = p.mapped ? `${p.built} of ${listed} pages built on the real API` : 'The application does not report its pages yet';
  const lines = [
    '# Pages — built, and what they cover', '',
    `Pages are not designed one by one: the application reports the pages it generated, in its page inventory (the \`pages\` of \`${r.map.file}\`), and what each covers. What the Specs want is that their entities, operations and use cases are on pages, and tested there. **Built**: the page's file exists and it reads the real API. **Tested**: a passing end-to-end scenario uses it, with a screenshot after each step. **Exercised**: the share of the frontend's code lines the tests ran.`, '',
    '| | Want | Have | % |', '|---|---|---|---|',
    `| Pages built (of those reported) | ${p.mapped ? listed : 'not reported'} | ${p.mapped ? p.built : 'not reported'} | ${p.mapped && listed ? share(p.built, listed) : '—'} |`,
    row('Entities on pages', p.mapped ? p.entities.on : null, p.entities.want),
    row('Operations on pages', p.mapped ? p.operations.on : null, p.operations.want),
    row('Use cases on pages', p.mapped ? p.useCases.on : null, p.useCases.want),
    `| Pages tested | ${p.mapped ? listed : 'not reported'} | ${p.mapped ? p.tested : 'not reported'} | ${p.mapped && listed ? share(p.tested, listed) : '—'} |`,
    row('Operations tested through pages', p.operations.tested, p.operations.want),
    row('Use cases walked in the browser', p.useCases.walked, p.useCases.want),
    `| Frontend code exercised | ${r.threshold}% of its lines | ${exercised == null ? 'not measured' : `${exercised}%`} | ${exercised == null ? '—' : exercised >= r.threshold ? '✅' : '⚠️'} |`,
    '',
    `${scopeLine(r.scope)}${p.mapped ? '' : ` The application does not report its pages yet: until it does, no page, entity, operation or use case can be shown on a page.`}`, '',
  ];
  if (p.mapped) {
    lines.push('## Pages reported', '', '| Page | Kind | Data | Entities | Operations | State | Tested by |', '|---|---|---|---|---|---|---|',
      ...p.rows.map((x) => `| ${x.file ? `[${cell(x.page)}](${fromReport(x.file)})` : cell(x.page)} | ${cell(x.kind || '—')}${x.entity ? ` (${cell(x.entity)})` : x.useCase ? ` (${cell(x.useCase)})` : ''} | ${x.dataSource === 'api' ? 'real API' : `⚠️ ${cell(x.dataSource)}`} | ${x.entities.map(cell).join(', ') || '—'} | ${x.operations.map(cell).join(', ') || '—'} | ${STATE[x.state]}${x.state === 'deferred' && x.deferral?.until ? ` until ${cell(x.deferral.until)}` : ''} | ${x.scenarios.map(link).join('<br>') || '—'} |`), '');
  }
  lines.push('## Entities', '', '| Entity | On a page | Pages |', '|---|---|---|',
    ...p.entities.rows.map((e) => `| ${cell(e.entity)} | ${e.onPage ? '✅' : '❌'} | ${e.pages.map(cell).join(', ') || '—'} |`), '',
    '## Operations', '', '| Operation | On a page | Tested through a page |', '|---|---|---|',
    ...p.operations.rows.map((o) => `| ${cell(o.operation)} | ${o.onPage ? `✅ ${o.pages.map(cell).join(', ')}` : '❌'} | ${o.tested ? o.scenarios.map(link).join('<br>') : '—'} |`), '',
    '## Use cases', '', '| Use case | On a page | Walked in the browser by |', '|---|---|---|',
    ...p.useCases.rows.map((u) => `| ${cell(u.requirement)} | ${u.onPage ? '✅' : '❌'} | ${[...u.walked.map((s) => `${s.status === 'passed' ? '✅' : '❌'} ${link(s)}`), ...u.browser.map((t) => `${t.passed ? '✅' : '❌'} ${cell(t.name)}`)].join('<br>') || '—'} |`), '',
    ...(p.browserTests.length ? ['## Browser tests', '', 'Browser tests outside the end-to-end scenarios (a Playwright suite); tagged with a use case (`@<use-case>`), one walks it.', '', ...p.browserTests.map((t) => `- ${t.passed ? '✅' : '❌'} ${cell(t.name)}${(t.tags || []).length ? ` (${t.tags.join(', ')})` : ' (no use-case tag)'}`), ''] : []),
    ...codeSection(p.run, r.threshold, reportFile, fromReport, 'frontend'));
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  const complete = p.mapped && p.built === listed && p.entities.on === p.entities.want && p.operations.on === p.operations.want && p.useCases.on === p.useCases.want && p.tested === listed;
  const status = !p.entities.want ? 'missing' : !p.mapped ? 'missing' : complete ? 'passed' : 'partial';
  return {
    status, detail, report: reportFile, mapped: p.mapped, listed, built: p.built, tested: p.tested,
    entities: { want: p.entities.want, on: p.mapped ? p.entities.on : null }, operations: { want: p.operations.want, on: p.mapped ? p.operations.on : null, tested: p.operations.tested },
    useCases: { want: p.useCases.want, on: p.mapped ? p.useCases.on : null, walked: p.useCases.walked }, exercised,
  };
}

// One part's code exercised by the tests: its run, its files, and what it left out.
function codeSection(run, threshold, reportFile, fromReport, part) {
  if (!run) return [`## Code exercised by the tests`, '', `Not measured yet: no instrumented run of the ${part} left a coverage summary under \`evidence/coverage/raw/\`.`, ''];
  return [
    '## Code exercised by the tests', '',
    `The tests exercised **${run.total.lines.pct}% of the ${part}'s lines** (${run.total.lines.covered} of ${run.total.lines.total}) and ${run.total.branches.pct}% of its branches, ${run.run ? `in ${cell(run.run)}, ` : ''}measured by ${cell(run.tool || 'its coverage tool')}${run.html ? ` ([detailed report](${posix(path.relative(path.dirname(reportFile), run.html))}))` : ''}. A line counts as exercised when an instrumented test run executed it. The threshold is ${threshold}%${run.total.lines.pct >= threshold ? ', met' : ', not met yet'}.`, '',
    '| File | Lines exercised | Branches exercised |', '|---|---|---|',
    ...[...run.files].sort((a, b) => a.lines.pct - b.lines.pct || a.file.localeCompare(b.file)).map((f) => `| [${cell(f.file)}](${fromReport(f.file)}) | ${f.lines.pct < threshold ? `⚠️ ${f.lines.pct}%` : `${f.lines.pct}%`} (${f.lines.covered} of ${f.lines.total}) | ${f.branches.pct}% |`),
    '', `Not measured: ${run.excluded.length ? run.excluded.map((e) => `\`${cell(e.path)}\` (${cell(e.reason)})`).join('; ') : 'nothing excluded'}.`, '',
  ];
}
