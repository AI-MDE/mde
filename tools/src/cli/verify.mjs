// `mde verify`: run an application's own build and tests and keep the evidence, so "it builds and
// the tests pass" is a recorded result rather than a claim. It runs the app's `mde:build` and
// `mde:test` scripts (the role contract in method/features/server/app-runtime-scripts.md), checks
// that rendered diagrams are current, and writes the results into the Evidence area (evidence/):
// the Evidence Package (README.md), the one page a reviewer reads, with a status table linking to
// the details (this run's report and logs under tests/, coverage, the audits, the
// guides in the App area's docs/) and the open findings from work/current/findings.md.
// It starts nothing: if the tests need the running app, `mde:test` (or the user) handles that.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { renderDiagrams } from './render-diagrams.mjs';
import { evidenceFingerprint } from './evidence-fingerprint.mjs';
import { unmatchedReportFeatures } from './scenarios.mjs';
import { evidenceOutline, evidenceBoard, targetOfItem, evidenceRows, STAGES } from './evidence-outline.mjs';
import { stampTargets } from './work-targets.mjs';
import { packageRoot } from '../paths.mjs';

// The tools' version, stamped on the Evidence Package it writes.
const toolsVersion = (() => { try { return JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8')).version || ''; } catch { return ''; } })();
import { checkSchema } from './schema-check.mjs';
import { checkUi } from './ui-check.mjs';
import { checkUseCases } from './authorization.mjs';
import { checkDesign, readEntities } from './design-model.mjs';
import { checkReuse } from './reuse-check.mjs';
import { checkFeatures } from './features-check.mjs';
import { writeApiCoverage, writePagesCoverage } from './coverage-report.mjs';
import { checkRequirements } from './requirements-check.mjs';
import { checkArchitecture } from './architecture-check.mjs';
import { checkOkf } from './okf-check.mjs';
import { checkSource } from './source-checks.mjs';
import { testCounts, buildParts, storageChecked, diagramInventory, architectureDecisions, auditedDecisions, architectureAuditFile, auditReports, auditSummary, guideWants, hasDatabase, hasUserInterface, screenshotScenarios, projectEnv, hasOwnBackend, runtimeCallers, migrationRun, seedCoverage } from './evidence-facts.mjs';

export const ROLES = ['mde:build', 'mde:test'];
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const NL = '\n';

/** The folder whose package.json declares the mde: scripts (any of `roles`): the project root first, then the App area. */
export function findScriptsDir(project, manifest, roles = ROLES) {
  const candidates = [project, path.resolve(project, manifest.app || 'app')];
  for (const dir of candidates) {
    const pkg = path.join(dir, 'package.json');
    if (!isFile(pkg)) continue;
    try {
      const scripts = JSON.parse(fs.readFileSync(pkg, 'utf8')).scripts || {};
      if (roles.some((role) => scripts[role])) return { dir, scripts };
    } catch { /* unreadable package.json: keep looking */ }
  }
  return null;
}

function headCommit(project) {
  const r = spawnSync('git', ['-C', project, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', timeout: 10_000 });
  return r.status === 0 ? r.stdout.trim() : null;
}

// The test suites each Target's evidence comes from, for the agent's loop: when the application
// declares `mde:test:<suite>` for each (method/features/server/app-runtime-scripts.md), the loop
// runs only those, so checking the API does not run the browser. A Target not listed, or a suite
// not declared, runs the full `mde:test`.
export const SUITES_OF = { api: ['api'], persistence: ['api'], server: ['unit', 'api'], 'run-app': ['api'], 'web-ui': ['ui'], prototype: ['ui'] };

/** The suites the loop runs for these Targets: { suites, missing } when every one maps, else null (the full suite). */
export function loopSuites(targetIds, scripts = {}) {
  const lists = targetIds.map((id) => SUITES_OF[id]);
  if (!lists.length || lists.some((l) => !l)) return null;
  const suites = [...new Set(lists.flat())];
  return { suites, missing: suites.filter((s) => !scripts[`mde:test:${s}`]) };
}

// What the loop remembers between runs (evidence/tests/loop.json): the sources of the last passing
// build, so an unchanged application is not rebuilt, and what each Target last failed, so the same
// failure again is said.
const loopFile = (evidenceDir) => path.join(evidenceDir, 'tests', 'loop.json');
const readLoop = (evidenceDir) => { try { return JSON.parse(fs.readFileSync(loopFile(evidenceDir), 'utf8')); } catch { return {}; } };
const writeLoop = (evidenceDir, data) => { try { fs.writeFileSync(loopFile(evidenceDir), JSON.stringify(data, null, 2) + NL, 'utf8'); } catch { /* best effort */ } };

// Folders a build or a test run writes, never its sources.
const NOT_SOURCES = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', '.git', '.next', '.nuxt', '.vite', '.turbo', '.cache', 'test-results', 'playwright-report', 'evidence', 'logs', 'tmp']);
/** A fingerprint of the application's sources (the App area and the root package.json): paths, sizes, and times. */
export function sourceFingerprint(project, manifest) {
  const hash = createHash('sha1');
  const walk = (dir) => {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!NOT_SOURCES.has(e.name)) walk(p); continue; }
      try { const s = fs.statSync(p); hash.update(`${path.relative(project, p)}\0${s.size}\0${s.mtimeMs}\n`); } catch { /* gone */ }
    }
  };
  walk(path.resolve(project, manifest.app || 'app'));
  for (const f of ['package.json', 'package-lock.json']) { try { const s = fs.statSync(path.join(project, f)); hash.update(`${f}\0${s.size}\0${s.mtimeMs}\n`); } catch { /* none */ } }
  return hash.digest('hex');
}

function runRole(role, dir, timeoutMs) {
  const started = Date.now();
  // npm is a .cmd shim on Windows, so it needs a shell there; the role is one of the fixed ROLES.
  const options = { cwd: dir, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 };
  const result = process.platform === 'win32'
    ? spawnSync(`npm run ${role}`, { ...options, shell: true })
    : spawnSync('npm', ['run', role], options);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const timedOut = result.error?.code === 'ETIMEDOUT';
  const exitCode = timedOut ? null : result.status;
  return { exitCode, timedOut, seconds, output: `${result.stdout || ''}${result.stderr || ''}${result.error && !timedOut ? `${NL}${result.error.message}` : ''}` };
}

/**
 * @param {object} opts
 * @param {string} opts.project - the application folder (contains mde.json)
 * @param {number} [opts.timeoutMs] - per script (default 10 minutes)
 */
export async function verify({ project, timeoutMs = 10 * 60_000, target = null, current = false }) {
  project = path.resolve(project);
  const manifestPath = path.join(project, 'mde.json');
  if (!isFile(manifestPath)) return { ok: false, code: 2, error: `no mde.json in ${project} — this is not an MDE application.` };
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  // In the agent's loop (generate, verify, fix): `--current` verifies the Targets in progress in the
  // current slice, as work/targets.json says (its stage reached, not yet completed); `--target <id>`
  // one Target. Their boxes and Checks are reported, and nothing else: the Evidence Package keeps
  // the last full run. Targets whose output is Specs (stages before the skeleton) do not need the
  // application's build and tests.
  let chosen = null;
  if (target || current) {
    const outlineNow = evidenceOutline(project, manifest);
    if (target) {
      const def = outlineNow.targets.find((t) => t.id === target);
      if (!def) return { ok: false, code: 2, error: `no Target \`${target}\` in this application's outline (see work/targets.json and method/targets/).` };
      chosen = [def];
    } else {
      // In progress: started in work/targets.json, not completed. Without records (an application
      // from before work/targets.json), the current stage's Targets.
      chosen = outlineNow.dated ? outlineNow.targets.filter((t) => t.state === 'in-progress')
        : outlineNow.targets.filter((t) => t.state === 'due' && t.stage === outlineNow.stage);
      if (!outlineNow.dated && !outlineNow.stage) return { ok: false, code: 2, error: 'no current stage recorded (work/targets.json), so no Target is in progress: name one with --target <id>.' };
      if (!chosen.length) return { ok: true, code: 0, verdict: 'Nothing in progress', targets: [], checks: [], nothing: outlineNow.dated
        ? 'No Target is started and not completed in work/targets.json: nothing is in progress. A full `mde verify` grades the completed ones.'
        : `No Target of the ${outlineNow.stage} stage is kept for this Goal.` };
    }
  }
  const chosenIds = chosen ? new Set(chosen.map((t) => t.id)) : null;
  const target_ = chosen ? chosen.map((t) => t.id).join(', ') : null;
  const specsOnly = Boolean(chosen) && chosen.every((t) => STAGES.indexOf(t.stage) >= 0 && STAGES.indexOf(t.stage) < STAGES.indexOf('skeleton'));
  // Results go to the Evidence area (metamodel/evidence/): logs and the Test Report under tests/,
  // and the Evidence Package (README.md) as the reviewer's entry page.
  const evidenceDir = path.resolve(project, manifest.evidence || 'evidence');
  const testsDir = path.join(evidenceDir, 'tests');
  const logDir = path.join(testsDir, 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const rel = (p) => path.relative(project, p).split(path.sep).join('/');

  const found = findScriptsDir(project, manifest);
  const checks = [];
  let buildFailed = false;
  const loop = readLoop(evidenceDir);
  // In the loop: only the suites the Targets need, when the application declares them; a full run tests everything.
  const suitesNow = chosen && !specsOnly ? loopSuites(chosen.map((t) => t.id), found?.scripts) : null;
  const loopHint = suitesNow?.missing.length ? `declare ${suitesNow.missing.map((s) => `"mde:test:${s}"`).join(' and ')} so a check of ${target_} runs only its tests` : null;
  const run1 = (role, check = role) => {
    const log = path.join(logDir, `${role.replace(/^mde:/, '').replace(/:/g, '-')}.log`);
    const run = runRole(role, found.dir, timeoutMs);
    const status = run.exitCode === 0 ? 'passed' : 'failed';
    const header = [`# ${role}`, `# command: npm run ${role}`, `# cwd: ${found.dir}`, `# exit: ${run.timedOut ? 'timed out' : run.exitCode}  time: ${run.seconds}s  at: ${new Date().toISOString()}`, '', ''].join(NL);
    fs.writeFileSync(log, header + run.output, 'utf8'); // UTF-8, no BOM
    return { check, status, detail: run.timedOut ? `timed out after ${Math.round(timeoutMs / 1000)}s` : `exit ${run.exitCode}, ${run.seconds}s`, log: rel(log) };
  };
  for (const role of ROLES) {
    if (specsOnly) { checks.push({ check: role, summary: true, status: 'skipped', detail: `not needed for ${target_}` }); continue; }
    if (!found || !found.scripts[role]) {
      checks.push({ check: role, status: 'missing', detail: `no "${role}" script in package.json (project root or ${manifest.app || 'app'}/)` });
      continue;
    }
    if (role === 'mde:test' && buildFailed) {
      checks.push({ check: role, status: 'skipped', detail: 'build failed' });
      continue;
    }
    if (role === 'mde:build') {
      // In the loop, sources unchanged since the last passing build are not built again.
      const before = sourceFingerprint(project, manifest);
      if (chosen && loop.build?.fingerprint === before) { checks.push({ check: role, status: 'passed', detail: `not rebuilt: the sources are unchanged since the build at ${loop.build.at}` }); continue; }
      const c = run1(role);
      if (c.status === 'passed') loop.build = { fingerprint: sourceFingerprint(project, manifest), at: new Date().toISOString() };
      else { buildFailed = true; delete loop.build; }
      checks.push(c);
      continue;
    }
    if (suitesNow && !suitesNow.missing.length) {
      // The Targets' own suites, each its script; the check is mde:test's, passing when every one passes.
      const runs = suitesNow.suites.map((s) => run1(`mde:test:${s}`));
      checks.push({ check: role, status: runs.every((r) => r.status === 'passed') ? 'passed' : 'failed', detail: `only ${runs.map((r) => `${r.check.replace(/^mde:test:/, '')} (${r.detail})`).join(', ')}, for ${target_}`, log: runs[0].log });
      continue;
    }
    checks.push(run1(role));
  }
  writeLoop(evidenceDir, loop);

  // Conformance checks, each with its report under evidence/checks/ (metamodel/evidence/README.md).
  const checksDir = path.join(evidenceDir, 'checks');

  // Diagrams: the ones the Method requires of these Specs, delivered or not (evidence-facts.mjs),
  // and every DOT source rendered and current.
  const diagrams = await renderDiagrams({ project, check: true });
  const behind = diagrams.diagrams.filter((d) => d.status !== 'current');
  const inventory = diagramInventory(project, manifest);
  const missingDiagrams = inventory.filter((d) => !d.exists);
  const byKind = (list) => [...list.reduce((m, d) => m.set(d.kind, (m.get(d.kind) || 0) + 1), new Map())].map(([k, n]) => `${n} ${k.toLowerCase()}`).join(', ');
  const diagramParts = [
    inventory.length ? `${inventory.length - missingDiagrams.length} of ${inventory.length} required diagrams delivered (${Math.round((100 * (inventory.length - missingDiagrams.length)) / inventory.length)}%)${missingDiagrams.length ? `; to do: ${byKind(missingDiagrams)}` : ''}` : 'no diagrams required yet',
    behind.length ? `${behind.length} of ${diagrams.diagrams.length} rendered SVGs out of date (run mde render-diagrams)` : '',
  ].filter(Boolean);
  const diagramsReport = path.join(checksDir, 'diagrams.md');
  fs.mkdirSync(checksDir, { recursive: true });
  fs.writeFileSync(diagramsReport, [
    '# Diagrams — required, delivered, current', '',
    `**${diagramParts.join('; ')}.** The Method requires a conceptual data model, a logical data model per ABE, the use-case diagram, a behavior diagram per use case, a state diagram per entity with business states, and, once there is a design, the physical data model.`, '',
    '| Diagram | Of | File | Delivered |', '|---|---|---|---|',
    ...inventory.map((d) => `| ${d.kind} | ${d.name} | \`${d.file}\` | ${d.exists ? '✅' : '❌ missing'} |`), '',
    ...(diagrams.diagrams.length ? ['## Rendered from DOT', '', '| SVG | Status |', '|---|---|', ...diagrams.diagrams.map((d) => `| \`${d.svg}\` | ${d.status === 'current' ? '✅ current' : `❌ ${d.status}`} |`), ''] : []),
  ].join(NL), 'utf8');
  checks.push({ check: 'diagrams-all', summary: true, status: behind.length ? 'failed' : missingDiagrams.length ? 'partial' : 'passed', detail: diagramParts.join('; '), report: rel(diagramsReport) });
  // One row per Target that owns diagrams: each judged on its own diagrams, never on another
  // stage's (an architecture is not short for a navigation diagram Design has yet to draw). A
  // rendered SVG belongs to the row of the diagram beside it.
  const rowOfSvg = (svg) => {
    const p = String(svg).replace(/\\/g, '/');
    if (p.includes('/architecture/')) return 'architecture-diagrams';
    if (p.includes('/design/')) return /navigation/i.test(p) ? 'navigation-diagram' : 'physical-data-model';
    return 'diagrams';
  };
  const diagramRows = {};
  for (const id of ['diagrams', 'architecture-diagrams', 'navigation-diagram', 'physical-data-model']) {
    const want = inventory.filter((d) => d.row === id), missing = want.filter((d) => !d.exists);
    const stale = behind.filter((d) => rowOfSvg(d.svg) === id);
    if (!want.length && !stale.length) continue;
    const detail = [want.length ? `${want.length - missing.length} of ${want.length} delivered${missing.length ? `; to do: ${byKind(missing)}` : ''}` : '', stale.length ? `${stale.length} rendered SVG${stale.length === 1 ? '' : 's'} out of date (run mde render-diagrams)` : ''].filter(Boolean).join('; ');
    diagramRows[id] = { status: stale.length ? 'failed' : missing.length ? 'partial' : 'passed', detail, report: rel(diagramsReport), have: want.length - missing.length, want: want.length };
  }
  let featuresCount = null;
  // The Terms check's report, from before the unified Feature: the Features check replaces it.
  if (isFile(path.join(checksDir, 'terms.md'))) fs.rmSync(path.join(checksDir, 'terms.md'));
  const conformance = [
    // The capability designs apply only terms the design catalog defines, to real entities and operations (design-model.mjs).
    ['design', () => checkDesign({ project, manifest, reportFile: path.join(checksDir, 'design.md') })],
    // Every optional Feature applied: allowed where applied, realized, implemented once, its promises proven on each object (features-check.mjs).
    ['features', () => { const r = checkFeatures({ project, manifest, reportFile: path.join(checksDir, 'features.md') }); featuresCount = r.count; return r; }],
    // No repeated code in the backend (reuse-check.mjs).
    ['reuse', () => checkReuse({ project, manifest, reportFile: path.join(checksDir, 'reuse.md') })],
    // Entities, their Storage Views, and the real database must agree (schema-check.mjs).
    ['schema', () => checkSchema({ project, manifest, reportFile: path.join(checksDir, 'schema.md') })],
    // Every use case and business rule is proven by a scenario (ui-check.mjs).
    ['scenarios', () => checkUi({ project, manifest, reportFile: path.join(checksDir, 'scenarios.md') })],
    // Each use case is more than one operation, and authorization.json is the one they derive (authorization.mjs).
    ['use-cases', () => checkUseCases({ project, manifest, reportFile: path.join(checksDir, 'use-cases.md') })],
  ];
  for (const [id, run] of conformance) {
    const r = await run();
    checks.push({ check: id, status: r.status, detail: r.detail, report: r.report ? rel(r.report) : null });
  }
  // What a script can prove about the Specs and the source, Target by Target: the requirements,
  // the architecture, the server's code, running the application, and the development setup
  // (requirements-check.mjs, architecture-check.mjs, source-checks.mjs). Each is a row of its own.
  const specChecks = [];
  const area = (name, results, report) => {
    for (const r of results) specChecks.push({ ...r, report: `${rel(report)}#${r.id}` });
    const bad = results.filter((r) => ['failed', 'partial', 'missing'].includes(r.status));
    // Shown in the run's summary; the verdict counts its rows on the board, where a later stage's do not count.
    checks.push({ check: name, summary: true, status: results.some((r) => r.status === 'failed') ? 'failed' : bad.length ? 'partial' : 'passed', detail: `${results.length - bad.length} of ${results.length} checks agree${bad.length ? `; short: ${bad.map((r) => r.title).join(', ')}` : ''}`, report: rel(report) });
  };
  { const r = checkRequirements({ project, manifest, reportFile: path.join(checksDir, 'requirements.md') }); area('requirements', r.results, r.report); }
  { const r = checkArchitecture({ project, manifest, reportFile: path.join(checksDir, 'architecture.md') }); area('architecture', r.results, r.report); }
  // OKF compliance of the Specs, a row per output (okf-check.mjs).
  { const r = checkOkf({ project, manifest, reportFile: path.join(checksDir, 'okf.md') }); area('okf', r.results, r.report); }
  { const r = checkSource({ project, manifest, reportDir: checksDir });
    for (const [target, name] of [['server', 'server-code'], ['run-app', 'run-app'], ['dev-setup', 'dev-setup']]) area(name, r.results.filter((x) => x.target === target), r.reports[target]); }
  // The layout before evidence/checks/: one folder per check holding a report.md. Gone, so no stale report stays beside a new one.
  for (const old of ['design', 'terms', 'reuse', 'schema', 'ui', 'use-cases']) {
    const dir = path.join(evidenceDir, old);
    const file = path.join(dir, 'report.md');
    if (isFile(file)) fs.rmSync(file);
    if (isDir(dir) && !fs.readdirSync(dir).length) fs.rmdirSync(dir);
  }

  // Storage tested: which entities' writes passing tests read back from the migrated database
  // (tests tagged @storage, evidence-facts.mjs). A row of its own: Schema is the Specs against the
  // database, and stays that.
  const specEntities = [...readEntities(path.resolve(project, manifest.specs || 'specs')).keys()];
  const storageTested = (() => {
    if (!specEntities.length || !hasDatabase(project, manifest)) return null;
    const storage = storageChecked(project, manifest);
    const key = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const checked = specEntities.filter((e) => storage.checked.has(key(e))), failing = specEntities.filter((e) => storage.failing.has(key(e)));
    const missing = specEntities.filter((e) => !checked.includes(e) && !failing.includes(e));
    const status = failing.length ? 'failed' : !checked.length ? 'failed' : missing.length ? 'partial' : 'passed';
    const detail = failing.length ? `a test finds the stored record differs for ${failing.join(', ')}`
      : `${checked.length} of ${specEntities.length} entities read back from the database by a passing test${checked.length ? ` (${checked.join(', ')})` : ''}${missing.length ? `; not yet: ${missing.join(', ')}` : ''}`;
    return { status, detail, have: checked.length, want: specEntities.length };
  })();

  // A test report that names feature files that don't exist (a file moved, a converter writing an
  // old path) is matched to nothing: its scenarios are counted nowhere. Said, and failed, rather than
  // passed over in silence (scenarios.mjs unmatchedReportFeatures).
  const scenariosCheck = checks.find((c) => c.check === 'scenarios');
  const unmatched = unmatchedReportFeatures(project, manifest);
  if (scenariosCheck && unmatched.missing.length) {
    const report = path.basename(unmatched.report);
    const lost = unmatched.missing.reduce((n, m) => n + m.scenarios, 0);
    scenariosCheck.status = 'failed';
    scenariosCheck.detail = `${report} names ${unmatched.missing.map((m) => m.uri).join(', ')}, which ${unmatched.missing.length === 1 ? "doesn't" : "don't"} exist: ${unmatched.missing.length === 1 ? (lost === 1 ? 'its scenario is' : `its ${lost} scenarios are`) : `their ${lost} scenarios are`} not counted. Fix the path the report is written with, then run the tests again. ${scenariosCheck.detail}`;
  }

  // Coverage by surface, built and tested together: the Specs, the current work's scope, the
  // application's implementation map, the test reports and the instrumented runs (coverage-report.mjs).
  const apiCoverage = writeApiCoverage({ project, manifest, reportFile: path.join(evidenceDir, 'coverage', 'api.md') });
  const pagesCoverage = writePagesCoverage({ project, manifest, reportFile: path.join(evidenceDir, 'coverage', 'pages.md') });
  for (const old of ['code.md', 'tests.md', 'implementation.md']) if (isFile(path.join(evidenceDir, 'coverage', old))) fs.rmSync(path.join(evidenceDir, 'coverage', old)); // the layouts before api.md and pages.md

  // What the build produced, and how many tests each suite ran (evidence-facts.mjs).
  const buildCheck = checks.find((c) => c.check === 'mde:build');
  if (buildCheck?.status === 'passed') {
    const parts = buildParts(project, manifest);
    buildCheck.detail += parts ? ` · built ${parts.map((p) => `${p.name}${p.output ? ` (${p.output}${p.files ? `, ${p.files} files` : ''})` : ''}`).join(', ')}` : ' · the build does not say what it built (tests/raw/build.json)';
  }
  const testCheck = checks.find((c) => c.check === 'mde:test');
  const counts = testCounts(project, manifest);
  if (testCheck && counts.length) {
    testCheck.detail += ` · ${counts.map((s) => `${s.passed} of ${s.passed + s.failed + s.skipped} ${s.kind} passed${s.failed ? `, ${s.failed} failed` : ''}${s.skipped ? `, ${s.skipped} skipped` : ''} (${s.suite})`).join(' · ')}`;
  }

  const ok = checks.every((c) => c.summary || c.status === 'passed' || c.status === 'partial');
  const partialChecks = checks.filter((c) => !c.summary && c.status === 'partial');
  const commit = headCommit(project);
  const dirty = commit ? hasUncommittedChanges(project) : false;
  const at = new Date().toISOString();
  const fromTests = (relPath) => path.relative(testsDir, path.join(project, relPath)).split(path.sep).join('/');

  // Test report for this run's checks, with their logs. A detail of the Evidence Package, so it
  // carries no provenance of its own.
  const reportPath = path.join(testsDir, 'mde-test.md');
  if (!specsOnly) fs.writeFileSync(reportPath, [
    '# Test report — mde:build and mde:test',
    '',
    `Result: **${ok ? 'passed' : 'not passed'}**.`,
    '',
    '| Check | Result | Detail | Log |',
    '|---|---|---|---|',
    ...checks.map((c) => `| \`${c.check}\` | ${c.status} | ${c.detail} | ${c.log ? `[${path.basename(c.log)}](${fromTests(c.log)})` : ''} |`),
    '',
    'A missing, skipped, or failed check is not a pass.',
    '',
  ].join(NL), 'utf8');

  // The Evidence Package (metamodel/evidence/evidence-package.md): the one page a reviewer reads,
  // as README.md for people and package.json for the Workbench's Evidence dashboard. Every item
  // says, in plain words, what it proves.
  const summaryPath = path.join(evidenceDir, 'README.md');
  const workDir = path.resolve(project, manifest.work || 'work');
  const findingsFile = path.join(workDir, 'current', 'findings.md');
  const findings = readFindings(findingsFile);
  const blockingOpen = findings.open.filter((f) => f.blocking);
  let verdict = !ok ? 'Failed' : blockingOpen.length || partialChecks.length ? 'Partial' : 'Passed'; // final once every item is known, below
  const byCheck = Object.fromEntries(checks.map((c) => [c.check, c]));
  const docsDir = path.resolve(project, manifest.app || 'app', 'docs'); // the guides ship with the product (metamodel/documentation.md)
  const guides = isDir(docsDir) ? fs.readdirSync(docsDir).filter((n) => /guide.*\.md$/i.test(n)).sort() : [];
  const inEvidence = (relPath) => (fs.existsSync(path.join(evidenceDir, ...relPath.split('/'))) ? rel(path.join(evidenceDir, ...relPath.split('/'))) : null);
  // Test suite reports the application's runs write (tests/<suite>.md: api, e2e), besides this run's own.
  const suites = isDir(testsDir) ? fs.readdirSync(testsDir).filter((n) => n.endsWith('.md') && n !== 'mde-test.md').sort() : [];
  // Every item states its count: what is wanted (from the Specs and the Method), what there is, and
  // the share. The card shows the count; its report lists the details.
  const pctOf = (have, want) => (want ? Math.round((100 * have) / want) : 0);
  const count = (have, want, unit) => (!want ? null : have == null ? `not reported (want ${want} ${unit})` : `${have} of ${want} ${unit} (${pctOf(have, want)}%)`);
  const share = (pct, want) => (pct == null ? `not measured (want ${want}%)` : `${Math.round(pct)}% of its lines (want ${want}%)`);
  const graded = (have, want) => (!want || have == null ? 'missing' : have >= want ? 'passed' : 'partial');
  const threshold = Number(manifest.coverage?.threshold) || 80;
  const counted = testCounts(project, manifest);
  const testsWant = counted.reduce((n, s) => n + s.passed + s.failed + s.skipped, 0), testsHave = counted.reduce((n, s) => n + s.passed, 0);
  const parts = buildParts(project, manifest);
  const decisions = architectureDecisions(project, manifest), audited = Math.min(auditedDecisions(project, manifest), decisions.length);
  const archAudit = architectureAuditFile(project, manifest), audits = auditReports(project, manifest);
  const wantedGuides = guideWants(project, manifest), guidesHave = wantedGuides.filter((g) => g.exists);
  // A row of the Evidence Package: its title and what it proves are the Method's (each Target's
  // `## Evidence` table, evidenceRows); this run gives only its result.
  const rows = evidenceRows(project, manifest);
  const row = (id) => rows.get(id) || { title: id, proves: '' };
  const item = (id, c, extra = {}) => ({ id, title: row(id).title, proves: row(id).proves, status: c?.status || 'missing', detail: c?.detail || 'Not run', report: c?.report || null, log: c?.log || null, ...extra });
  // An application with a user interface proves its pages in the browser: every page operation
  // performed by a passing end-to-end scenario, with screenshots (end-to-end-tests). Nothing tested
  // there, or no page inventory, is a failure, not a shortfall.
  const withUi = hasUserInterface(project, manifest);
  // With a database: the last migration run, and what the last seed loaded against the entities of
  // the Specs in the Goal's scope (runnable-migrate-seed), as the application reports them.
  const withDb = hasDatabase(project, manifest);
  const goalScope = evidenceOutline(project, manifest).goal.scope;
  const migration = migrationRun(project, manifest);
  const seed = seedCoverage(project, manifest, goalScope === 'whole' ? null : new Set(goalScope.capabilities), readEntities(path.resolve(project, manifest.specs || 'specs')));
  const migrationsItem = !migration.exists ? { status: 'missing', detail: 'No migration log (tests/logs/migrate.log)' }
    : migration.exit !== 0 ? { status: 'failed', detail: migration.exit == null ? 'The log does not say how the run ended' : `The last run exited ${migration.exit}` }
    : migration.runs > 1 ? { status: 'partial', detail: `The last run passed, but the log holds ${migration.runs} runs: each run replaces it`, report: rel(migration.file) }
    : { status: 'passed', detail: 'The last run passed', report: rel(migration.file) };
  const seedItem = !seed.reported ? { status: 'missing', detail: 'Not reported by the application (built/seed.json)' }
    : { status: graded(seed.seeded.length, seed.want.length), detail: seed.empty.length ? `Empty: ${seed.empty.join(', ')}` : `Every entity seeded${seed.producedAt ? `, ${seed.producedAt}` : ''}`, report: rel(seed.file) };
  // Where the pages get their data (server/env-contract): .env's SERVER_SOURCE, and what the
  // frontend's code actually calls. With the application's own backend, it must be `api`, and no
  // frontend code may call the MDE runtime; a prototype may use the runtime.
  const env = projectEnv(project), ownBackend = hasOwnBackend(project, manifest);
  const source = (env.SERVER_SOURCE || '').toLowerCase() || null;
  const callers = withUi ? runtimeCallers(project, manifest).files : [];
  const callersText = callers.slice(0, 3).map((c) => `${c.file} ${c.why}`).join('; ') + (callers.length > 3 ? `; and ${callers.length - 3} more` : '');
  const serverSource = !withUi ? null
    : ownBackend && callers.length ? { status: 'failed', detail: `the application has its own backend, but its frontend calls the MDE runtime: ${callersText}` }
    : ownBackend && source !== 'api' ? { status: 'failed', detail: source ? `SERVER_SOURCE=${source} in .env, but the application has its own backend: it must be api` : 'SERVER_SOURCE is not declared in .env (api, with the application\'s own backend)' }
    : source === 'api' && callers.length ? { status: 'failed', detail: `SERVER_SOURCE=api in .env, but the frontend calls the MDE runtime: ${callersText}` }
    : !source ? { status: 'partial', detail: 'SERVER_SOURCE is not declared in .env (api, or runtime for a prototype)' }
    : { status: 'passed', detail: `SERVER_SOURCE=${source}${env.API_BASE ? `, API_BASE=${env.API_BASE}` : ''}; ${callers.length ? `the prototype reads the MDE runtime (${callers.length} file${callers.length === 1 ? '' : 's'})` : 'no frontend code calls the MDE runtime'}` };
  // The intended page set, a Design Spec (specs/design/page-set.md), is what the pages built are
  // measured against. One still in its earlier place (a section of specs/architecture/ui.md) counts
  // as partial, with where it belongs.
  const specsDir = path.resolve(project, manifest.specs || 'specs');
  const pageSetFile = path.join(specsDir, 'design', 'page-set.md'), oldPageSet = path.join(specsDir, 'architecture', 'ui.md');
  const pageSet = !withUi ? null
    : fs.existsSync(pageSetFile) ? { status: 'present', detail: 'recorded in specs/design/page-set.md', report: rel(pageSetFile) }
    : fs.existsSync(oldPageSet) && /page set/i.test(fs.readFileSync(oldPageSet, 'utf8')) ? { status: 'partial', detail: 'recorded in specs/architecture/ui.md; it belongs in specs/design/page-set.md', report: rel(oldPageSet) }
    : { status: 'missing', detail: 'not recorded: no specs/design/page-set.md' };
  const shots = screenshotScenarios(project, manifest);
  const browserScenarios = counted.filter((s) => s.browser).reduce((n, s) => n + s.passed + s.failed + s.skipped, 0);
  const groups = [
    { name: 'Build and tests', items: [
      item('build', byCheck['mde:build'], parts ? { count: count(byCheck['mde:build']?.status === 'passed' ? parts.length : 0, parts.length, parts.length === 1 ? 'part built' : 'parts built') } : {}),
      item('tests', byCheck['mde:test'], { report: rel(reportPath), ...(counted.length ? { count: count(testsHave, testsWant, 'tests passed') } : {}) }),
      ...suites.map((n) => {
        const suite = n.replace(/\.md$/, '');
        const head = fs.readFileSync(path.join(testsDir, n), 'utf8').match(/\*\*([^*]+)\*\*/)?.[1] || 'Report present';
        return { id: `suite-${suite}`, title: `${row('suite').title}: ${suite}`, proves: row('suite').proves, status: 'present', detail: head, report: rel(path.join(testsDir, n)), log: null };
      }),
    ] },
    { name: 'Built and tested', items: [
      ...(withDb ? [
        item('migrations', migrationsItem),
        ...(storageTested ? [item('storage-tested', { status: storageTested.status, detail: storageTested.detail, report: inEvidence('checks/schema.md') }, { count: count(storageTested.have, storageTested.want, 'entities') })] : []),
        item('seed-data', seedItem, seed.reported ? { count: count(seed.seeded.length, seed.want.length, 'entities seeded') } : {}),
      ] : []),
      item('api-built', { status: graded(apiCoverage.built, apiCoverage.want), detail: apiCoverage.detail, report: inEvidence('coverage/api.md') }, { count: count(apiCoverage.built, apiCoverage.want, 'requirements') }),
      item('api-tested', { status: apiCoverage.status, detail: apiCoverage.detail, report: inEvidence('coverage/api.md') }, { count: count(apiCoverage.tested, apiCoverage.want, 'requirements') }),
      item('backend-exercised', { status: graded(apiCoverage.exercised, threshold), detail: share(apiCoverage.exercised, threshold), report: inEvidence('coverage/api.md') }, { count: share(apiCoverage.exercised, threshold) }),
      ...(pageSet ? [item('page-set', pageSet)] : []),
      item('pages-built', { status: !pagesCoverage.mapped ? 'missing' : graded(pagesCoverage.built, pagesCoverage.listed), detail: pagesCoverage.detail, report: inEvidence('coverage/pages.md') }, { count: pagesCoverage.mapped ? count(pagesCoverage.built, pagesCoverage.listed, 'pages on the real API') : 'not reported by the application' }),
      item('specs-on-pages', { status: !pagesCoverage.mapped ? 'missing' : pagesCoverage.entities.on === pagesCoverage.entities.want && pagesCoverage.operations.on === pagesCoverage.operations.want && pagesCoverage.useCases.on === pagesCoverage.useCases.want ? 'passed' : 'partial', detail: pagesCoverage.detail, report: inEvidence('coverage/pages.md') }, { count: pagesCoverage.mapped ? [count(pagesCoverage.entities.on, pagesCoverage.entities.want, 'entities'), count(pagesCoverage.operations.on, pagesCoverage.operations.want, 'operations'), count(pagesCoverage.useCases.on, pagesCoverage.useCases.want, 'use cases')].filter(Boolean).join(' · ') : 'not reported by the application' }),
      item('pages-tested', { status: !pagesCoverage.mapped ? 'missing' : graded(pagesCoverage.tested, pagesCoverage.listed), detail: pagesCoverage.detail, report: inEvidence('coverage/pages.md') }, { count: pagesCoverage.mapped ? count(pagesCoverage.tested, pagesCoverage.listed, 'pages') : 'not reported by the application' }),
      item('page-operations', { status: graded(pagesCoverage.operations.tested, pagesCoverage.operations.want), detail: pagesCoverage.detail, report: inEvidence('coverage/pages.md') }, { count: count(pagesCoverage.operations.tested, pagesCoverage.operations.want, 'operations') }),
      item('frontend-exercised', { status: graded(pagesCoverage.exercised, threshold), detail: share(pagesCoverage.exercised, threshold), report: inEvidence('coverage/pages.md') }, { count: share(pagesCoverage.exercised, threshold) }),
      ...(withUi ? [item('screenshots', { status: browserScenarios ? graded(shots.scenarios, browserScenarios) : 'failed', detail: `${shots.images} screenshots from ${shots.scenarios} scenarios`, report: inEvidence('tests/e2e.md') }, { count: browserScenarios ? count(shots.scenarios, browserScenarios, 'browser scenarios with screenshots') : 'no browser scenarios ran' })] : []),
    ] },
    { name: 'Conformance', items: [
      ...(serverSource ? [item('server-source', serverSource)] : []),
      item('design', byCheck.design),
      item('features', byCheck.features, featuresCount ? { count: count(featuresCount.have, featuresCount.want, 'promises proven') } : {}),
      item('scenarios', byCheck.scenarios),
      item('use-cases', byCheck['use-cases']),
      item('schema', byCheck.schema),
      item('reuse', byCheck.reuse),
      item('documentation', wantedGuides.length
        ? { status: graded(guidesHave.length, wantedGuides.length), detail: guidesHave.map((g) => g.name).join(', ') || `No guides in ${posixRelative(project, docsDir)}/`, report: guidesHave[0]?.file || null }
        : guides.length ? { status: 'present', detail: guides.map((g) => g.replace(/\.md$/, '')).join(', '), report: rel(path.join(docsDir, guides[0])) } : { status: 'missing', detail: `No guides in ${posixRelative(project, docsDir)}/` }, wantedGuides.length ? { count: count(guidesHave.length, wantedGuides.length, 'guides') } : {}),
      ...Object.entries(diagramRows).map(([id, r]) => item(id, r, r.want ? { count: count(r.have, r.want, 'diagrams') } : {})),
    ] },
    { name: 'Specs and source', items: specChecks.map((r) => item(r.id, { status: r.status, detail: r.detail, report: r.report })) },
    { name: 'Audit', items: [
      item('architecture', decisions.length
        ? { status: graded(audited, decisions.length), detail: `${audited} of ${decisions.length} decisions audited${audited ? '' : `: not audited yet; say \`mde audit\` to the agent (a sub-agent or a new session audits)`}`, report: archAudit && rel(archAudit) }
        : archAudit ? { status: 'present', detail: 'Written audit', report: rel(archAudit) } : { status: 'missing', detail: 'Not audited yet: say `mde audit` to the agent (a sub-agent or a new session audits)' }, decisions.length ? { count: count(audited, decisions.length, 'decisions audited') } : {}),
      ...audits.map((a) => {
        const total = a.genuine == null ? null : a.genuine + a.fake + a.notExercised;
        const status = total == null ? 'present' : a.fake ? 'failed' : a.notExercised ? 'partial' : 'passed';
        const detail = total == null ? 'Audit report without its summary counts' : `${a.genuine} genuine · ${a.fake} fake · ${a.notExercised} not exercised`;
        // One per audited Target: the `audit` row's words, titled by its Target.
        return { ...item(`audit-${a.target}`, { status, detail, report: rel(a.file) }, total ? { count: count(a.genuine, total, 'concerns genuine') } : {}), title: `${row('audit').title}: ${a.target}`, proves: row('audit').proves };
      }),
    ] },
  ];
  // With a user interface, pages nobody tested in the browser, or no page inventory, fail: a page
  // operation is proven by a passing end-to-end scenario, never assumed (end-to-end-tests).
  if (withUi) {
    for (const g of groups) for (const i of g.items) {
      if (!['pages-built', 'specs-on-pages', 'pages-tested', 'page-operations'].includes(i.id)) continue;
      const nothing = !pagesCoverage.mapped || (i.id === 'pages-tested' && !pagesCoverage.tested) || (i.id === 'page-operations' && !pagesCoverage.operations.tested);
      if (nothing) i.status = 'failed';
    }
  }
  // The outline (evidence-outline.mjs): the Targets the Goal's Strategy keeps from the architecture,
  // each due (completed in the current slice), in progress, or later by its stage, with this run's
  // results placed in their boxes by id. The verdict counts every box that is due, not only the
  // checks: a box that failed fails the run, and one short of what is wanted (partial, missing, or
  // never measured) keeps it from passing. Boxes of a Target in progress are shown, not counted; those
  // of a later stage, or of a Target the Strategy does not keep, neither.
  for (const g of groups) for (const i of g.items) i.target = targetOfItem(i.id, rows);
  const outline = evidenceOutline(project, manifest);
  const board = evidenceBoard(outline, { groups });
  // A completed Target whose evidence all passes is verified now (`verified` on its completed records in work/targets.json). Its
  // audit is not part of it: the audit has its own date, written by `mde audit`.
  const isAudit = (b) => b.id === 'architecture' || b.id.startsWith('audit-');
  const clean = board.targets.filter((t) => t.state === 'due' && outline.dated && (!chosenIds || chosenIds.has(t.id))
    && t.boxes.filter((b) => !isAudit(b)).every((b) => ['passed', 'present', 'waived', 'skipped'].includes(b.state))
    && t.claims.every((c) => ['passed', 'waived', 'not-applicable'].includes(c.state)));
  if (stampTargets(project, manifest, clean.map((t) => t.id), 'verified', at).length) {
    const dated = new Map(evidenceOutline(project, manifest).targets.map((t) => [t.id, t]));
    for (const t of [...outline.targets, ...board.targets]) if (dated.has(t.id)) Object.assign(t, { dates: dated.get(t.id).dates, stale: dated.get(t.id).stale });
  }
  const failedItems = board.failed;
  const shortItems = board.short;
  // Each Check of a Target due is a claim of its own: one failed fails the run; one not run (no row
  // measures it and no @check scenario proves it) keeps it from passing; waived and not applicable don't count.
  const { claimsFailed, claimsNotRun } = board;
  // With the work's dates (work/targets.json), the verdict is the completed Targets' alone: a raw
  // check (the build, the tests, a spec check) counts through the boxes it fills, so a check of a
  // Target in progress or later does not fail the run. Without them, every check counts, as before.
  const gateOk = outline.dated || ok, gatePartial = outline.dated ? [] : partialChecks;
  verdict = !gateOk || failedItems.length || claimsFailed.length ? 'Failed' : blockingOpen.length || gatePartial.length || shortItems.length || claimsNotRun.length ? 'Partial' : 'Passed';
  const base = gatePartial.length ? `All checks ran; ${gatePartial.length === 1 ? 'one is' : `${gatePartial.length} are`} incomplete (${gatePartial.map((c) => c.check).join(', ')})` : outline.dated ? 'Every completed Target was measured' : 'All checks pass';
  const names = (list) => list.map((i) => i.title).join(', ');
  // The lead says what the verdict rests on: a check, a row, or a Check that failed; else one short; else
  // all passing. Never "all checks pass" beside a failed row.
  const failing = failedItems.length || claimsFailed.length, shortOf = shortItems.length || claimsNotRun.length;
  const lead = !gateOk ? 'A check failed or is missing'
    : failing ? 'Evidence failed'
    : gatePartial.length ? base
    : shortOf ? 'Evidence is short of what is wanted'
    : outline.dated ? 'Every completed Target passes' : 'All checks pass';
  const summary = (blockingOpen.length ? `${lead}; ${blockingOpen.length} blocking finding${blockingOpen.length === 1 ? ' is' : 's are'} open.`
    : `${lead}${failing || shortOf || !gateOk || gatePartial.length ? '' : ', and no blocking finding is open'}.`)
    + (failedItems.length ? ` Failed: ${names(failedItems)}.` : '')
    + (shortItems.length ? ` Short of what is wanted: ${names(shortItems)}.` : '')
    + (claimsFailed.length ? ` Checks failed: ${claimsFailed.map((c) => c.id).join(', ')}.` : '')
    + (claimsNotRun.length ? ` ${claimsNotRun.length} Check${claimsNotRun.length === 1 ? '' : 's'} not run.` : '');
  // Nothing completed in the slice: nothing is graded, so the run neither passes nor fails.
  const nothingDue = outline.dated && !board.targets.some((t) => t.state === 'due');
  if (nothingDue) verdict = 'Pending';
  const audit = auditSummary(project, manifest);
  const pkg = {
    type: 'evidence-package', producedBy: 'mde verify', producedAt: at, commit, dirty, verdict, summary: nothingDue ? 'No Target is completed yet (work/targets.json), so nothing is graded; those in progress are measured below.' : summary, groups,
    // The outline this run was measured against; the Workbench builds its own, live, and places these results in it.
    outline: { goal: outline.goal, strategy: { id: outline.strategy.id, verification: outline.strategy.verification }, stage: outline.stage, fallback: outline.fallback, slice: outline.slice, targets: outline.targets.map(({ id, title, stage, state, why, dates, stale }) => ({ id, title, stage, state, why, dates, stale })) },
    // Each Check of each Target kept, as a claim: its state, why (not applicable, waived), and its witness.
    claims: board.targets.flatMap((t) => t.claims),
    findings: { file: rel(findingsFile), exists: findings.exists, open: findings.open, closed: findings.closed.length },
    // The audit, summed: what the second agent judged, across every report (evidence-facts.mjs auditSummary).
    audit: { ...audit, reports: audit.reports.map((r) => ({ ...r, file: rel(r.file) })), fakes: audit.fakes.map((f) => ({ ...f, file: rel(f.file) })) },
  };
  const icon ={ passed: '✅ Passed', failed: '❌ Failed', partial: '⚠️ Partial', missing: '➖ Missing', skipped: '⏭️ Skipped', present: '📄 Present' };
  const link = (p, text) => (p ? `[${text}](${posixRelative(evidenceDir, path.join(project, p))})` : '');
  const findingsLink = posixRelative(evidenceDir, findingsFile);
  const boxStatus = (s) => ({ pending: '⏳ Pending', later: '🕒 Later', waived: '🤝 Waived' })[s] || icon[s] || s;
  // Where a Target stands, from its records (work/targets.json).
  const day = (d) => String(d).slice(0, 10);
  const standing = (t) => t.state === 'later' ? (outline.dated ? ' (later: not started)' : ` (later: the ${t.stage} stage)`)
    : t.state === 'in-progress' ? ' (in progress: shown, not graded)'
    : t.dates?.completed ? ` (completed ${day(t.dates.completed)}; ${t.stale?.verify ? (t.dates.verified ? `verified ${day(t.dates.verified)}, before it was completed` : 'not verified since') : `verified ${day(t.dates.verified)}`}; ${t.stale?.audit ? (t.dates.audited ? `audited ${day(t.dates.audited)}, before it was completed` : 'not audited since') : `audited ${day(t.dates.audited)}`})` : '';
  const claimStatus = (s) => ({ 'not-run': '⏳ Not run', 'not-applicable': '◻️ Not applicable', waived: '🤝 Waived', later: '🕒 Later' })[s] || icon[s] || s;
  const claimTally = (claims) => [['passed', 'passed'], ['failed', 'failed'], ['not-run', 'not run'], ['waived', 'waived'], ['not-applicable', 'not applicable'], ['later', 'later']]
    .map(([s, label]) => [claims.filter((c) => c.state === s || (s === 'not-run' && ['partial', 'missing'].includes(c.state))).length, label]).filter(([n]) => n).map(([n, label]) => `${n} ${label}`).join(' · ');
  const claimWitness = (c) => c.witness?.boxes ? c.witness.boxes.map((b) => link(b.report, b.title) || b.title).join(', ')
    : c.witness?.scenarios ? c.witness.scenarios.map((s) => `${link(s.file, `${path.basename(s.file)}:${s.line}`)}`).join(', ')
    : c.why ? c.why.replace(/\|/g, '\\|') : '—';
  const readme = [
    '---', 'type: evidence-package', `commit: ${commit ?? 'none'}`, `produced-by: mde verify ${toolsVersion}`, `produced-at: ${at}`, '---', '',
    '# Evidence',
    '',
    `**${verdict}${verdict === 'Passed' ? '' : ' — not release-ready'}.** ${pkg.summary}`,
    '',
    `Produced by \`mde verify\` at ${at}${commit ? `, commit \`${commit}\`${dirty ? ' plus uncommitted changes' : ''}` : ', not in a Git repository'}.`,
    '',
    `For: ${outline.goal.scope === 'whole' ? 'the whole application' : `the capabilities ${outline.goal.scope.capabilities.join(', ')}`}, ${outline.strategy.id ? `under the ${outline.strategy.title} Strategy` : 'with no Strategy selected'}${outline.stage ? `, at the ${outline.stage} stage` : ''}${outline.strategy.verification === 'optional' ? ' (verification optional: information, not a gate)' : ''}.${outline.fallback ? ' No architecture Targets are recorded, so every Target is shown.' : ''}${outline.goalTargets.outOfStep ? ` **The Goal is out of step with its Strategy and architecture**${outline.goalTargets.extra.length ? `: it holds ${outline.goalTargets.extra.join(', ')}, which they no longer give` : ''}${outline.goalTargets.missing.length ? `${outline.goalTargets.extra.length ? ';' : ':'} they give ${outline.goalTargets.missing.join(', ')}, which it neither keeps nor leaves out` : ''}. Review \`work/targets.json\`.` : outline.goalTargets.recorded ? ' The Targets are those the Goal records.' : ' The Goal does not record its Targets yet; they come from the Strategy and the architecture.'}${outline.slice && outline.dated ? ` Slice **${outline.slice.id}**${outline.slice.scope ? ` (${[...(outline.slice.scope.capabilities || []), ...(outline.slice.scope.useCases || [])].join(', ')})` : ''}: only the Targets completed in it are graded; those in progress are shown.` : ''}`,
    '',
    // The audit, summed, before the Targets: what a second agent judged genuine and fake.
    '## Audit', '',
    ...(audit.reports.length ? [
      `**${audit.genuine} genuine · ${audit.fake} fake · ${audit.notExercised} not exercised**, judged by a second agent (\`mde audit\`) across ${audit.reports.length} reports.`, '',
      '| Target | Genuine | Fake | Not exercised |', '|---|---|---|---|',
      ...audit.reports.map((r) => `| ${link(rel(r.file), r.target)} | ${r.genuine ?? '—'} | ${r.fake ?? '—'} | ${r.notExercised ?? '—'} |`), '',
      ...(audit.fakes.length ? ['Most severe fakes (each report lists them all, with its witness):', '',
        ...audit.fakes.slice(0, 10).map((f) => `- **${f.severity || 'unrated'}** · ${f.target}: ${f.concern.replace(/\|/g, '/')}${f.fix ? ` — ${f.fix.replace(/\|/g, '/')}` : ''}`),
        ...(audit.fakes.length > 10 ? [`- … and ${audit.fakes.length - 10} more.`] : []), ''] : []),
    ] : ['Not audited yet: say `mde audit` to the agent; a sub-agent, or a new session, judges every Target in scope.', '']),
    // One section per Target the Goal's Strategy keeps, in the order the architecture lists them.
    ...board.targets.filter((t) => t.boxes.length || t.claims.length).flatMap((t) => [
      `## ${t.title}${standing(t)}`, '',
      ...(t.boxes.length ? [
        '| Evidence | Status | Result | Rule |', '|---|---|---|---|',
        ...t.boxes.map((b) => {
          const i = groups.flatMap((g) => g.items).find((x) => x.id === b.id);
          return `| ${(i && link(i.report, i.title)) || b.title}${i?.log ? ` · ${link(i.log, 'log')}` : ''} | ${boxStatus(b.state)} | ${b.state === 'waived' ? b.detail : i ? (i.count || i.detail) : '—'} | ${String(b.proves || '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')} |`;
        }),
        '',
      ] : []),
      ...(t.claims.length ? [
        `Checks: ${claimTally(t.claims)}`, '',
        '| Check | Status | Witness | Claim |', '|---|---|---|---|',
        ...t.claims.map((c) => `| \`${c.id}\` | ${claimStatus(c.state)} | ${claimWitness(c)} | ${c.text.replace(/\|/g, '\\|')} |`),
        '',
      ] : []),
    ]),
    ...(board.notKept.length ? [`Not kept for this Goal: ${board.notKept.map((t) => `${t.title} (${t.why})`).join(', ')}.`, ''] : []),
    '## Open findings',
    '',
    ...(findings.exists
      ? [
        findings.open.length
          ? [...findings.open].sort((a, b) => Number(b.blocking) - Number(a.blocking)).map((f) => `- ${f.blocking ? '**Blocking** ' : ''}[${f.id}](${findingsLink}#${f.id.toLowerCase()}) — ${f.topic}${f.disposition ? ` (${f.disposition})` : ''}`).join(NL)
          : 'None open.',
        '',
        `${findings.closed.length ? `${findings.closed.length} more resolved or accepted. ` : ''}All findings: [findings](${findingsLink}).`,
      ]
      : [`No findings recorded (\`${posixRelative(project, findingsFile)}\`).`]),
    '',
  ].join(NL);
  // The Targets in the agent's loop: each its own result, judged as if completed (the loop is how it
  // gets there), and the Evidence Package left as the last full run wrote it.
  if (chosen) {
    const results = chosen.map((def) => {
      const t = board.targets.find((x) => x.id === def.id) || { boxes: [], claims: [] };
      // A Target not yet reached is judged on its latest results, never passed for being later.
      const boxes = t.boxes.filter((b) => !isAudit(b)).map((b) => (b.state === 'later' ? { ...b, state: b.result } : b));
      const claims = (t.claims || []).map((c) => (c.state === 'later' ? { ...c, state: 'not-run' } : c));
      const failed = [...boxes.filter((b) => b.state === 'failed'), ...claims.filter((c) => c.state === 'failed')];
      const short = [...boxes.filter((b) => ['partial', 'missing', 'pending'].includes(b.state)), ...claims.filter((c) => ['not-run', 'partial', 'missing'].includes(c.state))];
      const verdict = def.state === 'not-kept' ? 'Not kept' : failed.length ? 'Failed' : short.length ? 'Partial' : 'Passed';
      // Failed in the last loop run too: a fix did not change it, so it is a Finding, not another round.
      const failing = failed.map((x) => x.id);
      const repeated = failing.filter((id) => (loop.failed?.[def.id] || []).includes(id));
      loop.failed = { ...(loop.failed || {}), [def.id]: failing };
      return { id: def.id, title: def.title, state: def.state, why: def.why, verdict, boxes, claims, repeated, dates: (outline.targets.find((x) => x.id === def.id) || {}).dates || null };
    });
    writeLoop(evidenceDir, loop);
    const all = results.map((r) => r.verdict);
    const loopVerdict = all.includes('Failed') ? 'Failed' : all.some((v) => v !== 'Passed') ? 'Partial' : 'Passed';
    return { ok: true, code: loopVerdict === 'Passed' ? 0 : 1, targets: results, target: results.length === 1 ? results[0] : null, verdict: loopVerdict, checks, hint: loopHint, scriptsDir: found ? rel(found.dir) || '.' : null, commit };
  }
  // The page and its data, written whole, and fingerprinted together: an edit by hand afterwards is
  // told apart from what this run produced (evidence-fingerprint.mjs).
  fs.writeFileSync(summaryPath, readme, 'utf8');
  pkg.toolsVersion = toolsVersion;
  pkg.fingerprint = evidenceFingerprint(readme, pkg);
  fs.writeFileSync(path.join(evidenceDir, 'package.json'), JSON.stringify(pkg, null, 2) + NL, 'utf8');

  // Whether a second agent has audited the work: the reports mde audit leaves.
  const anyAudit = Boolean(archAudit) || audits.length > 0;
  return { ok, code: gateOk && verdict !== 'Failed' ? 0 : 1, verdict, checks, summaryPath: rel(summaryPath), reportPath: rel(reportPath), scriptsDir: found ? rel(found.dir) || '.' : null, commit, audited: anyAudit };
}

const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const posixRelative = (from, to) => path.relative(from, to).split(path.sep).join('/');

function hasUncommittedChanges(project) {
  const r = spawnSync('git', ['-C', project, 'status', '--porcelain'], { encoding: 'utf8', timeout: 20_000 });
  return r.status === 0 && r.stdout.trim().length > 0;
}

/**
 * Findings from the summary table of work/current/findings.md (metamodel/work/finding.md): a table
 * whose header has an ID column and a Disposition (or Status) column. A finding is closed when its
 * disposition starts with fixed, resolved, accepted, or closed; anything else is open.
 */
export function readFindings(file) {
  if (!isFile(file)) return { exists: false, open: [], closed: [] };
  const lines = fs.readFileSync(file, 'utf8').replace(/\r\n?/g, NL).split(NL);
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const open = [], closed = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith('|') || !/^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) continue;
    const header = cells(lines[i]).map((h) => h.toLowerCase());
    const col = (...names) => header.findIndex((h) => names.includes(h));
    const id = col('id'), disp = col('disposition', 'status'), topic = col('topic', 'title', 'finding', 'summary'), sev = col('severity');
    if (id < 0 || disp < 0) continue;
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith('|'); j++) {
      const c = cells(lines[j]);
      if (!c[id]) continue;
      const f = { id: c[id], topic: topic >= 0 ? c[topic] : '', disposition: c[disp], blocking: sev >= 0 && /^blocking/i.test(c[sev]) };
      (/^(fixed|resolved|accepted|closed)\b/i.test(f.disposition) ? closed : open).push(f);
    }
    break;
  }
  return { exists: true, open, closed };
}

