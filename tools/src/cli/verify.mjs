// `mde verify`: run an application's own build and tests and keep the evidence, so "it builds and
// the tests pass" is a recorded result rather than a claim. It runs the app's `mde:build` and
// `mde:test` scripts (the role contract in method/features/server/app-runtime-scripts.md), checks
// that rendered diagrams are current, and writes the results into the Evidence area (evidence/):
// the Evidence Package (README.md), the one page a reviewer reads, with a status table linking to
// the details (this run's report and logs under tests/, coverage, the architecture review, the
// guides in the App area's docs/) and the open findings from work/current/findings.md.
// It starts nothing: if the tests need the running app, `mde:test` (or the user) handles that.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderDiagrams } from './render-diagrams.mjs';
import { checkSchema } from './schema-check.mjs';
import { checkUi } from './ui-check.mjs';
import { checkUseCases } from './authorization.mjs';
import { checkDesign } from './design-model.mjs';
import { checkReuse } from './reuse-check.mjs';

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
export async function verify({ project, timeoutMs = 10 * 60_000 }) {
  project = path.resolve(project);
  const manifestPath = path.join(project, 'mde.json');
  if (!isFile(manifestPath)) return { ok: false, code: 2, error: `no mde.json in ${project} — this is not an MDE application.` };
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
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
  for (const role of ROLES) {
    const name = role.replace(/^mde:/, '');
    const log = path.join(logDir, `${name}.log`);
    if (!found || !found.scripts[role]) {
      checks.push({ check: role, status: 'missing', detail: `no "${role}" script in package.json (project root or ${manifest.app || 'app'}/)` });
      continue;
    }
    if (role === 'mde:test' && buildFailed) {
      checks.push({ check: role, status: 'skipped', detail: 'build failed' });
      continue;
    }
    const run = runRole(role, found.dir, timeoutMs);
    const status = run.exitCode === 0 ? 'passed' : 'failed';
    if (role === 'mde:build' && status !== 'passed') buildFailed = true;
    const header = [`# ${role}`, `# command: npm run ${role}`, `# cwd: ${found.dir}`, `# exit: ${run.timedOut ? 'timed out' : run.exitCode}  time: ${run.seconds}s  at: ${new Date().toISOString()}`, '', ''].join(NL);
    fs.writeFileSync(log, header + run.output, 'utf8'); // UTF-8, no BOM
    checks.push({ check: role, status, detail: run.timedOut ? `timed out after ${Math.round(timeoutMs / 1000)}s` : `exit ${run.exitCode}, ${run.seconds}s`, log: rel(log) });
  }

  const diagrams = await renderDiagrams({ project, check: true });
  const behind = diagrams.diagrams.filter((d) => d.status !== 'current');
  checks.push(diagrams.diagrams.length
    ? { check: 'diagrams', status: behind.length ? 'failed' : 'passed', detail: behind.length ? `${behind.length} of ${diagrams.diagrams.length} SVGs ${behind.map((d) => `${d.svg} ${d.status}`).join(', ')} — run mde render-diagrams` : `${diagrams.diagrams.length} SVGs current` }
    : { check: 'diagrams', status: 'passed', detail: 'no DOT diagrams' });

  // The capability designs apply only terms the design catalog defines, to real entities and operations (design-model.mjs).
  const design = checkDesign({ project, manifest, reportFile: path.join(evidenceDir, 'design', 'report.md') });
  checks.push({ check: 'design', status: design.status, detail: design.detail, report: design.report ? rel(design.report) : null });

  // Every applied design term implemented once, and no repeated code in the backend (reuse-check.mjs).
  const reuse = checkReuse({ project, manifest, reportFile: path.join(evidenceDir, 'reuse', 'report.md') });
  checks.push({ check: 'reuse', status: reuse.status, detail: reuse.detail, report: reuse.report ? rel(reuse.report) : null });

  // Entities, their Storage Views, and the real database must agree (schema-check.mjs).
  const schema = await checkSchema({ project, manifest, reportFile: path.join(evidenceDir, 'schema', 'report.md') });
  checks.push({ check: 'schema', status: schema.status, detail: schema.detail, report: schema.report ? rel(schema.report) : null });

  // Every use case is proven by a test scenario (ui-check.mjs).
  const ui = checkUi({ project, manifest, reportFile: path.join(evidenceDir, 'ui', 'report.md') });
  checks.push({ check: 'ui', status: ui.status, detail: ui.detail, report: ui.report ? rel(ui.report) : null });

  // Each use case is more than one operation, and authorization.json is the one they derive (authorization.mjs).
  const useCases = checkUseCases({ project, manifest, reportFile: path.join(evidenceDir, 'use-cases', 'report.md') });
  checks.push({ check: 'use-cases', status: useCases.status, detail: useCases.detail, report: useCases.report ? rel(useCases.report) : null });

  const ok = checks.every((c) => c.status === 'passed');
  const commit = headCommit(project);
  const dirty = commit ? hasUncommittedChanges(project) : false;
  const at = new Date().toISOString();
  const fromTests = (relPath) => path.relative(testsDir, path.join(project, relPath)).split(path.sep).join('/');

  // Test report for this run's checks, with their logs. A detail of the Evidence Package, so it
  // carries no provenance of its own.
  const reportPath = path.join(testsDir, 'mde-test.md');
  fs.writeFileSync(reportPath, [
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

  // The Evidence Package (metamodel/evidence/evidence-package.md): the one page a reviewer reads.
  const summaryPath = path.join(evidenceDir, 'README.md');
  const workDir = path.resolve(project, manifest.work || 'work');
  const findings = readFindings(path.join(workDir, 'current', 'findings.md'));
  const findingsLink = posixRelative(evidenceDir, path.join(workDir, 'current', 'findings.md'));
  const blockingOpen = findings.open.filter((f) => f.blocking);
  const verdict = !ok ? 'Failed' : blockingOpen.length ? 'Partial' : 'Passed';
  const byCheck = Object.fromEntries(checks.map((c) => [c.check, c]));
  const logLink = (c) => (c?.log ? `[log](${posixRelative(evidenceDir, path.join(project, c.log))})` : '');
  const docsDir = path.resolve(project, manifest.app || 'app', 'docs'); // the guides ship with the product (metamodel/documentation.md)
  const guides = isDir(docsDir) ? fs.readdirSync(docsDir).filter((n) => /guide.*\.md$/i.test(n)).sort() : [];
  const present = (relPath) => fs.existsSync(path.join(evidenceDir, ...relPath.split('/')));
  const lineCoverage = readLineCoverage(path.join(evidenceDir, 'coverage'));
  const icon = { passed: '✅ Passed', failed: '❌ Failed', missing: '➖ Missing', skipped: '⏭️ Skipped', present: '📄 Present' };
  const row = (name, status, result, details) => `| ${name} | ${icon[status] || status} | ${result} | ${details} |`;
  const build = byCheck['mde:build'], tests = byCheck['mde:test'], diagramCheck = byCheck.diagrams, schemaCheck = byCheck.schema, uiCheck = byCheck.ui, useCaseCheck = byCheck['use-cases'], designCheck = byCheck.design, reuseCheck = byCheck.reuse;

  fs.writeFileSync(summaryPath, [
    '---', 'type: evidence-package', `commit: ${commit ?? 'none'}`, 'produced-by: mde verify', `produced-at: ${at}`, '---', '',
    '# Evidence',
    '',
    `**${verdict}${verdict === 'Passed' ? '' : ' — not release-ready'}.** ${!ok ? 'A check failed or is missing.' : blockingOpen.length ? `All checks pass; ${blockingOpen.length} blocking finding${blockingOpen.length === 1 ? ' is' : 's are'} open.` : 'All checks pass and no blocking finding is open.'}`,
    '',
    `Produced by \`mde verify\` at ${at}${commit ? `, commit \`${commit}\`${dirty ? ' plus uncommitted changes' : ''}` : ', not in a Git repository'}.`,
    '',
    '| Check | Status | Result | Details |',
    '|---|---|---|---|',
    row('Build', build.status, build.detail, logLink(build)),
    row('Tests', tests.status, tests.detail, [`[report](tests/mde-test.md)`, logLink(tests)].filter(Boolean).join(' · ')),
    row('Diagrams', diagramCheck.status, diagramCheck.detail, ''),
    row('Design', designCheck.status, designCheck.detail, designCheck.report ? `[catalog and capability designs](${posixRelative(evidenceDir, path.join(project, designCheck.report))})` : ''),
    row('Reuse', reuseCheck.status, reuseCheck.detail, reuseCheck.report ? `[terms implemented, duplicated code](${posixRelative(evidenceDir, path.join(project, reuseCheck.report))})` : ''),
    row('Schema', schemaCheck.status, schemaCheck.detail, schemaCheck.report ? `[entities, Storage Views, database](${posixRelative(evidenceDir, path.join(project, schemaCheck.report))})` : ''),
    row('UI', uiCheck.status, uiCheck.detail, uiCheck.report ? `[use cases, tests](${posixRelative(evidenceDir, path.join(project, uiCheck.report))})` : ''),
    row('Use cases', useCaseCheck.status, useCaseCheck.detail, useCaseCheck.report ? `[operations, authorization](${posixRelative(evidenceDir, path.join(project, useCaseCheck.report))})` : ''),
    row('Test coverage', present('coverage/tests.md') ? 'present' : 'missing', present('coverage/tests.md') ? 'Requirements proven by tests' : 'Not produced', present('coverage/tests.md') ? '[by requirement](coverage/tests.md)' : ''),
    row('Code coverage', present('coverage/code.md') || lineCoverage != null ? 'present' : 'missing', lineCoverage != null ? `${lineCoverage}% lines` : present('coverage/code.md') ? 'Measured' : 'Not produced', present('coverage/code.md') ? '[by file](coverage/code.md)' : ''),
    row('Architecture review', present('architecture/review.md') ? 'present' : 'missing', present('architecture/review.md') ? 'Written review' : 'Not written', present('architecture/review.md') ? '[review](architecture/review.md)' : ''),
    row('Documentation', guides.length ? 'present' : 'missing', guides.length ? guides.map((g) => g.replace(/\.md$/, '')).join(', ') : `No guides in ${posixRelative(project, docsDir)}/`, guides.map((g) => `[${g.replace(/\.md$/, '')}](${posixRelative(evidenceDir, path.join(docsDir, g))})`).join(' · ')),
    '',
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
      : [`No findings recorded (\`${posixRelative(project, path.join(workDir, 'current', 'findings.md'))}\`).`]),
    '',
  ].join(NL), 'utf8');

  return { ok, code: ok ? 0 : 1, verdict, checks, summaryPath: rel(summaryPath), reportPath: rel(reportPath), scriptsDir: found ? rel(found.dir) || '.' : null, commit };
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

/** Total line coverage from an Istanbul/V8 coverage-summary.json anywhere under evidence/coverage/. */
function readLineCoverage(coverageDir) {
  if (!isDir(coverageDir)) return null;
  const stack = [coverageDir];
  while (stack.length) {
    const dir = stack.pop();
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(p);
      else if (e.name === 'coverage-summary.json') {
        try { const pct = JSON.parse(fs.readFileSync(p, 'utf8')).total?.lines?.pct; if (typeof pct === 'number') return Math.round(pct * 10) / 10; } catch { /* unreadable: keep looking */ }
      }
    }
  }
  return null;
}
