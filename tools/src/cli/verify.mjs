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
import { readEntities } from './design-model.mjs';
import { runFeatureChecks, renderChecks, rowResults } from './feature-checks.mjs';
import { writeApiCoverage, writePagesCoverage } from './coverage-report.mjs';
import { runProbe, writeProbeReport } from './probe.mjs';
import { testCounts, buildParts, diagramInventory, architectureAuditFile, auditReports, auditSummary } from './evidence-facts.mjs';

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

function runRole(role, dir, timeoutMs, env = {}) {
  const started = Date.now();
  // npm is a .cmd shim on Windows, so it needs a shell there; the role is one of the fixed ROLES.
  const options = { cwd: dir, encoding: 'utf8', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...env } };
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
  // Targets whose output is Specs (stages before the skeleton) need no build or tests: those chosen, or, in a full run,
  // every Target whose work has begun (completed or in progress, in work/targets.json): a requirements or design Goal,
  // or a prototype or build whose later Targets are not started yet or delayed.
  const specsStage = (t) => STAGES.indexOf(t.stage) >= 0 && STAGES.indexOf(t.stage) < STAGES.indexOf('skeleton');
  const kept = chosen ?? (() => { const o = evidenceOutline(project, manifest); return o.dated ? o.targets.filter((t) => t.state === 'due' || t.state === 'in-progress') : null; })();
  const specsOnly = Boolean(kept?.length) && kept.every(specsStage);
  // Results go to the Evidence area (metamodel/evidence/): logs and the Test Report under tests/,
  // and the Evidence Package (README.md) as the reviewer's entry page.
  const evidenceDir = path.resolve(project, manifest.evidence || 'evidence');
  const testsDir = path.join(evidenceDir, 'tests');
  const logDir = path.join(testsDir, 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const rel = (p) => path.relative(project, p).split(path.sep).join('/');
  // This run's own results folder (method/architecture/formats.md): emptied, then handed to the
  // application's scripts as MDE_RESULTS_DIR, where its test runners and coverage tools write their
  // own output (TRX, Playwright or Cucumber JSON, Cobertura, LCOV). What is counted from there is
  // this run's, written by the runners; anything else is reported by the application.
  const resultsDir = path.join(testsDir, 'runs', 'latest');
  if (!specsOnly) { fs.rmSync(resultsDir, { recursive: true, force: true }); fs.mkdirSync(resultsDir, { recursive: true }); }
  const runEnv = { MDE_RESULTS_DIR: resultsDir };

  const found = findScriptsDir(project, manifest);
  const checks = [];
  let buildFailed = false;
  const loop = readLoop(evidenceDir);
  // In the loop: only the suites the Targets need, when the application declares them; a full run tests everything.
  const suitesNow = chosen && !specsOnly ? loopSuites(chosen.map((t) => t.id), found?.scripts) : null;
  const loopHint = suitesNow?.missing.length ? `declare ${suitesNow.missing.map((s) => `"mde:test:${s}"`).join(' and ')} so a check of ${target_} runs only its tests` : null;
  const run1 = (role, check = role) => {
    const log = path.join(logDir, `${role.replace(/^mde:/, '').replace(/:/g, '-')}.log`);
    const run = runRole(role, found.dir, timeoutMs, runEnv);
    const status = run.exitCode === 0 ? 'passed' : 'failed';
    const header = [`# ${role}`, `# command: npm run ${role}`, `# cwd: ${found.dir}`, `# exit: ${run.timedOut ? 'timed out' : run.exitCode}  time: ${run.seconds}s  at: ${new Date().toISOString()}`, '', ''].join(NL);
    fs.writeFileSync(log, header + run.output, 'utf8'); // UTF-8, no BOM
    return { check, status, detail: run.timedOut ? `timed out after ${Math.round(timeoutMs / 1000)}s` : `exit ${run.exitCode}, ${run.seconds}s`, log: rel(log) };
  };
  for (const role of ROLES) {
    if (specsOnly) { checks.push({ check: role, summary: true, status: 'skipped', detail: `not needed for ${target_ ?? `a Goal whose Targets are Specs (${kept.map((t) => t.id).join(', ')})`}` }); continue; }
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
  // The application's linter, when it declares `mde:lint`: it writes evidence/tests/lint.sarif, which
  // the Features' `lint` Checks read. Shown, not counted: those Checks' rows are.
  if (!specsOnly && found?.scripts['mde:lint'] && !buildFailed) checks.push({ ...run1('mde:lint'), summary: true });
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
    `**${diagramParts.join('; ')}.** The Method requires a conceptual data model, a logical data model per capability, the use-case diagram, a behavior diagram per use case, a state diagram per entity with business states, and, once there is a design, the physical data model.`, '',
    '| Diagram | Of | File | Delivered |', '|---|---|---|---|',
    ...inventory.map((d) => `| ${d.kind} | ${d.name} | \`${d.file}\` | ${d.exists ? '✅' : '❌ missing'} |`), '',
    ...(diagrams.diagrams.length ? ['## Rendered from DOT', '', '| SVG | Status |', '|---|---|', ...diagrams.diagrams.map((d) => `| \`${d.svg}\` | ${d.status === 'current' ? '✅ current' : `❌ ${d.status}`} |`), ''] : []),
  ].join(NL), 'utf8');
  checks.push({ check: 'diagrams-all', summary: true, status: behind.length ? 'failed' : missingDiagrams.length ? 'partial' : 'passed', detail: diagramParts.join('; '), report: rel(diagramsReport) });
  // The Terms check's report, from before the unified Feature: the Features check replaces it.
  if (isFile(path.join(checksDir, 'terms.md'))) fs.rmSync(path.join(checksDir, 'terms.md'));
  const conformance = [
  ];
  for (const [id, run] of conformance) {
    const r = await run();
    checks.push({ check: id, status: r.status, detail: r.detail, report: r.report ? rel(r.report) : null });
  }
  // The reports of the checks the Features' steps replaced (design, features, schema, use cases): gone, so none stays stale.
  for (const old of ['design.md', 'features.md', 'schema.md', 'use-cases.md', 'requirements.md', 'architecture.md', 'okf.md', 'scenarios.md', 'reuse.md', 'server-code.md', 'run-app.md', 'dev-setup.md']) if (isFile(path.join(checksDir, old))) fs.rmSync(path.join(checksDir, old));
  // The layout before evidence/checks/: one folder per check holding a report.md. Gone, so no stale report stays beside a new one.
  for (const old of ['design', 'terms', 'reuse', 'schema', 'ui', 'use-cases']) {
    const dir = path.join(evidenceDir, old);
    const file = path.join(dir, 'report.md');
    if (isFile(file)) fs.rmSync(file);
    if (isDir(dir) && !fs.readdirSync(dir).length) fs.rmdirSync(dir);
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
    // Where the counts come from: this run's runner output, or reports the application wrote.
    testCheck.detail += counts.some((c) => c.fresh) ? (counts.every((c) => c.fresh) ? " · counted from this run's runner output" : " · partly counted from this run's runner output, partly reported by the application") : ' · reported by the application (no runner output in MDE_RESULTS_DIR)';
  }

  // The acceptance probe (probe.mjs): the running application against its requirements, with checks
  // the builder never writes. Counted when it can run; shown, not counted, when the application is
  // not running or does not expose its operations map yet.
  if (!specsOnly && !buildFailed) {
    const probe = await runProbe({ project, manifest });
    const probeReport = writeProbeReport(probe, path.join(evidenceDir, 'probe', 'authorization.md'));
    checks.push({ check: 'probe', ...(probe.status === 'unavailable' ? { summary: true, status: 'skipped' } : { status: probe.status }), detail: probe.status === 'unavailable' ? `not run: ${probe.detail}` : probe.detail, report: rel(probeReport) });
  }

  // The design as the MDE runtime will judge it at start (runtime-design.ts): on the runtime's stacks, whenever there is
  // a design, during the design as well as after (a Design Goal's ui.json is checked before anything is built on it).
  {
    const stack = evidenceOutline(project, manifest).architecture.stack;
    const specs = path.resolve(project, manifest.specs || 'specs');
    if (/^mde-runtime/.test(String(stack || ''))) {
      const { RuntimeDesign } = await import('./runtime-design.ts');
      const judged = new RuntimeDesign(specs);
      if (judged.present) {
        const { checked, problems } = judged.check();
        checks.push({ check: 'runtime-design', status: problems.length ? 'failed' : 'passed',
          detail: problems.length ? `the runtime would refuse to start: ${problems.length} problem${problems.length === 1 ? '' : 's'} (${problems.slice(0, 3).join('; ')}${problems.length > 3 ? '; …' : ''})` : `the runtime accepts ${checked.join(', ')}`,
          problems });
      }
      // Whether the design reaches every entity (design-coverage.ts): each readable by a role and found from its menu,
      // and every page on a menu one the framework draws. It starts either way; the people using it can't find the rest.
      const { DesignCoverage } = await import('./design-coverage.ts');
      const coverage = new DesignCoverage(specs);
      const found = coverage.present ? coverage.check() : null;
      if (found) {
        const parts = [
          found.unreadable.length && `${found.unreadable.length} no role may read (no use case invokes them: ${found.unreadable.slice(0, 6).join(', ')}${found.unreadable.length > 6 ? ', …' : ''})`,
          found.unreachable.length && `${found.unreachable.length} on no menu of a role that reads them, nor related to one (${found.unreachable.slice(0, 6).join(', ')}${found.unreachable.length > 6 ? ', …' : ''})`,
          found.undrawn.length && `${found.undrawn.length} page${found.undrawn.length === 1 ? '' : 's'} on a menu the framework draws nothing for (${found.undrawn.join(', ')}: a use case is served by its How do I… guide and its entities' pages)`,
          found.mutual.length && `${found.mutual.length} pair${found.mutual.length === 1 ? '' : 's'} of entities each referencing the other with a column of its own (${found.mutual.slice(0, 4).join('; ')}${found.mutual.length > 4 ? '; …' : ''}): one is the other's reverse view; keep the reference on the entity whose table holds the column, the other side's list is derived`,
          found.flatTree.length && `${found.flatTree.length} with a parent kept as a number (${found.flatTree.join(', ')}): make it the parent reference to the entity itself, with the hierarchy Feature, so it is drawn and kept as a tree`,
        ].filter(Boolean);
        checks.push({ check: 'design-coverage', status: parts.length ? 'failed' : 'passed',
          detail: parts.length ? `of ${found.entities} entities, ${parts.join('; ')}` : `every one of ${found.entities} entities is readable and found from a menu`, problems: [...found.unreadable.map((e) => `unreadable: ${e}`), ...found.unreachable.map((e) => `unreachable: ${e}`), ...found.undrawn.map((p) => `undrawn: ${p}`), ...found.mutual.map((p) => `reverse view: ${p}`), ...found.flatTree.map((e) => `parent as a number: ${e}`)] });
      }
      // Built on a prepared environment (bootstrap rule 2): once a Target past the Specs has begun, `mde prepare` has
      // passed. Whatever route the work took (a Requirements Goal turned into a Prototype, a reverse-engineered model),
      // an application that was never prepared has no packages, database or port checked, and nothing else explains why.
      if (!specsOnly) {
        let prepared = null;
        try { prepared = JSON.parse(fs.readFileSync(path.join(evidenceDir, 'prepare', 'prepare.json'), 'utf8')); } catch { /* never prepared */ }
        checks.push({ check: 'prepared', status: prepared?.passed ? 'passed' : 'failed',
          detail: prepared?.passed ? `mde prepare passed ${String(prepared.at).slice(0, 16).replace('T', ' ')} UTC` : prepared ? 'mde prepare did not pass: run it again and fix what it reports (evidence/prepare/prepare.json)' : 'not prepared: run mde prepare (it installs, writes .env, creates the database, checks the port and the design, and dry-runs the application)' });
      }
    }
  }

  // The Features' checks (feature-checks.mjs), each proved as its route says, from the application's
  // own Method: the Evidence rows they measure take their result from them.
  const featureReport = path.join(checksDir, 'feature-checks.md');
  // This run's own scripts are facts too: the build and the tests it just ran.
  const scriptRun = (c) => c && { status: c.status, detail: c.detail, log: c.log || null };
  const { results: featureResults } = await runFeatureChecks({ project, manifest, methodDir: path.resolve(project, manifest.method || 'method'),
    extra: { runs: { script: { 'mde:build': scriptRun(checks.find((c) => c.check === 'mde:build' && !c.summary)) || null, 'mde:test': checks.find((c) => c.check === 'mde:test' && !c.summary) ? { ...scriptRun(checks.find((c) => c.check === 'mde:test')), log: rel(path.join(testsDir, 'mde-test.md')) } : null } } } });
  fs.mkdirSync(checksDir, { recursive: true });
  fs.writeFileSync(featureReport, renderChecks(featureResults));
  const measured = rowResults(featureResults, evidenceRows(project, manifest));
  {
    const run = featureResults.filter((r) => r.route), n = (st) => run.filter((r) => r.status === st).length;
    // Shown, not counted: the rows the checks measure are what the board counts.
    checks.push({ check: 'feature-checks', summary: true, status: n('failed') || n('error') ? 'failed' : run.length ? 'passed' : 'skipped',
      detail: run.length ? `${n('passed')} of ${run.length} Checks hold${n('failed') ? `, ${n('failed')} fail` : ''}${n('error') ? `, ${n('error')} could not run` : ''}${n('partial') ? `, ${n('partial')} short` : ''}${n('missing') ? `, ${n('missing')} missing` : ''}${n('not-applicable') ? `, ${n('not-applicable')} not applicable` : ''}; ${featureResults.length - run.length} not yet proved` : 'no Feature has a Check with a route yet',
      report: rel(featureReport) });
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
  const docsDir = path.resolve(project, manifest.app || 'app', 'docs'); // the guides ship with the product (metamodel/shared/documentation.md)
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
  const audits = auditReports(project, manifest);
  // A row of the Evidence Package: its title and what it proves are the Method's (each Target's
  // `## Evidence` table, evidenceRows); this run gives only its result.
  const rows = evidenceRows(project, manifest);
  const row = (id) => rows.get(id) || { title: id, proves: '' };
  const item = (id, c, extra = {}) => ({ id, title: row(id).title, proves: row(id).proves, status: c?.status || 'missing', detail: c?.detail || 'Not run', report: c?.report || null, log: c?.log || null, ...extra });
  const groups = [
    { name: 'Build and tests', items: [
      item('build', byCheck['mde:build']),
      item('tests', byCheck['mde:test'], { report: rel(reportPath) }),
      ...suites.map((n) => {
        const suite = n.replace(/\.md$/, '');
        const head = fs.readFileSync(path.join(testsDir, n), 'utf8').match(/\*\*([^*]+)\*\*/)?.[1] || 'Report present';
        return { id: `suite-${suite}`, title: `${row('suite').title}: ${suite}`, proves: row('suite').proves, status: 'present', detail: head, report: rel(path.join(testsDir, n)), log: null };
      }),
    ] },
    { name: 'Acceptance probe', items: byCheck.probe ? [{ ...item('probe', byCheck.probe), title: 'Acceptance probe', proves: 'The running application, checked from outside against its requirements: every operation exposed, each role let through or refused as the use cases grant, anonymous callers refused, one error body.' }] : [] },
    { name: 'Built and tested', items: ['migrations', 'storage-tested', 'seed-data', 'api-built', 'api-tested', 'backend-exercised', 'page-set', 'pages-built', 'specs-on-pages', 'pages-tested', 'page-operations', 'frontend-exercised', 'screenshots'].map((id) => item(id, null)) },
    { name: 'Conformance', items: [
      item('server-source', null),
      ...(byCheck['feature-checks'] ? [item('feature-checks', byCheck['feature-checks'])] : []),
      item('scenarios', null),
      item('reuse', null),
    ] },
    { name: 'Specs and source', items: ['entity-placement', 'entity-model', 'requirement-links', 'use-case-references', 'operations-used', 'roles', 'business-rules', 'capabilities', 'domain', 'okf-requirements', 'architecture-overview', 'architecture-decisions', 'okf-architecture', 'okf-design', 'slices-and-layers', 'logging', 'live-slices', 'stack-conformance', 'no-placeholders', 'operation-markers', 'runtime-scripts', 'start-and-health', 'base-path', 'configuration', 'readiness-logs', 'imports-declared'].map((id) => item(id, null)) },
    { name: 'Audit', items: [
      item('architecture', null),
      ...audits.map((a) => {
        const total = a.genuine == null ? null : a.genuine + a.fake + a.notExercised;
        const status = total == null ? 'present' : a.fake ? 'failed' : a.notExercised ? 'partial' : 'passed';
        const detail = total == null ? 'Audit report without its summary counts' : `${a.genuine} genuine · ${a.fake} fake · ${a.notExercised} not exercised`;
        // One per audited Target: the `audit` row's words, titled by its Target.
        return { ...item(`audit-${a.target}`, { status, detail, report: rel(a.file) }, total ? { count: count(a.genuine, total, 'concerns genuine') } : {}), title: `${row('audit').title}: ${a.target}`, proves: row('audit').proves };
      }),
    ] },
  ];
  // Every row the Features' checks measure takes its result from them; one no group lists yet is added.
  {
    const listed = new Set(groups.flatMap((g) => g.items.map((i) => i.id)));
    const asItem = (m) => ({ status: m.status, detail: m.detail, report: m.report || rel(featureReport), ...(m.count ? { count: m.count.text || count(m.count.have, m.count.want, m.count.unit) } : {}) });
    for (const g of groups) for (const i of g.items) if (measured.has(i.id)) Object.assign(i, asItem(measured.get(i.id)));
    const conformance = groups.find((g) => g.name === 'Conformance');
    for (const [id, m] of measured) if (!listed.has(id)) conformance.items.push({ ...item(id, null), ...asItem(m) });
    for (const g of groups) g.items = g.items.filter((i) => measured.has(i.id) || i.status !== 'missing' || i.detail !== 'Not run');
  }
  // The outline (evidence-outline.mjs): the Targets the Goal's Strategy keeps from the architecture,
  // each due (completed in the current slice), in progress, or later by its stage, with this run's
  // results placed in their boxes by id. The verdict counts every box that is due, not only the
  // checks: a box that failed fails the run, and one short of what is wanted (partial, missing, or
  // never measured) keeps it from passing. Boxes of a Target in progress are shown, not counted; those
  // of a later stage, or of a Target the Strategy does not keep, neither.
  for (const g of groups) for (const i of g.items) i.target = targetOfItem(i.id, rows);
  const outline = evidenceOutline(project, manifest);
  // A Check whose rows are not on this board (a later Target's, or none) is shown by its own result.
  outline.checkResults = new Map(featureResults.map((r) => [r.id, r]));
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
    : c.witness?.check ? `its own check${c.witness.check.detail ? `: ${String(c.witness.check.detail).replace(/\|/g, '\\|')}` : ''}`
    : c.why ? c.why.replace(/\|/g, '\\|') : '—';
  const readme = [
    '---', 'type: evidence-package', `commit: ${commit ?? 'none'}`, `produced-by: mde verify ${toolsVersion}`, `produced-at: ${at}`, '---', '',
    '# Evidence',
    '',
    `**${verdict}${verdict === 'Passed' ? '' : ' — not release-ready'}.** ${pkg.summary}`,
    '',
    `Produced by \`mde verify\` at ${at}${commit ? `, commit \`${commit}\`${dirty ? ' plus uncommitted changes' : ''}` : ', not in a Git repository'}.`,
    '',
    `For: ${outline.goal.scope === 'whole' ? 'the whole application' : `the capabilities ${outline.goal.scope.capabilities.join(', ')}`}${outline.goal.result ? ` (a ${outline.goal.result} Goal)` : ''}, ${outline.strategy.id ? `under the ${outline.strategy.title} Strategy` : 'with no Strategy selected'}${outline.stage ? `, at the ${outline.stage} stage` : ''}${outline.strategy.verification === 'optional' ? ' (verification optional: information, not a gate)' : ''}.${outline.fallback ? ' No architecture Targets are recorded, so every Target is shown.' : ''}${outline.goalTargets.outOfStep ? ` **The Goal is out of step with its Strategy and architecture**${outline.goalTargets.extra.length ? `: it holds ${outline.goalTargets.extra.join(', ')}, which they no longer give` : ''}${outline.goalTargets.missing.length ? `${outline.goalTargets.extra.length ? ';' : ':'} they give ${outline.goalTargets.missing.join(', ')}, which it neither keeps nor leaves out` : ''}. Review \`work/targets.json\`.` : outline.goalTargets.recorded ? ' The Targets are those the Goal records.' : ' The Goal does not record its Targets yet; they come from the Strategy and the architecture.'}${outline.slice && outline.dated ? ` Slice **${outline.slice.id}**${outline.slice.scope ? ` (${[...(outline.slice.scope.capabilities || []), ...(outline.slice.scope.useCases || [])].join(', ')})` : ''}: only the Targets completed in it are graded; those in progress are shown.` : ''}`,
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
  const anyAudit = Boolean(architectureAuditFile(project, manifest)) || audits.length > 0;
  return { ok, code: gateOk && verdict !== 'Failed' ? 0 : 1, verdict, checks, summaryPath: rel(summaryPath), reportPath: rel(reportPath), scriptsDir: found ? rel(found.dir) || '.' : null, commit, audited: anyAudit };
}

const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const posixRelative = (from, to) => path.relative(from, to).split(path.sep).join('/');

function hasUncommittedChanges(project) {
  const r = spawnSync('git', ['-C', project, 'status', '--porcelain'], { encoding: 'utf8', timeout: 20_000 });
  return r.status === 0 && r.stdout.trim().length > 0;
}

/**
 * Findings from the summary table of work/current/findings.md (metamodel/work/feedback/finding.md): a table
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

