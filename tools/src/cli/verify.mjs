// `mde verify`: run an application's own build and tests and keep the evidence, so "it builds and
// the tests pass" is a recorded result rather than a claim. It runs the app's `mde:build` and
// `mde:test` scripts (the role contract in method/features/server/app-runtime-scripts.md), checks
// that rendered diagrams are current, and writes the results into the Evidence area (evidence/):
// the Test Report (tests/mde-test.md, logs beside it) and the Evidence Package (README.md).
// It starts nothing: if the tests need the running app, `mde:test` (or the user) handles that.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderDiagrams } from './render-diagrams.mjs';

export const ROLES = ['mde:build', 'mde:test'];
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const NL = '\n';

/** The folder whose package.json declares the mde: scripts: the project root first, then the App area. */
export function findScriptsDir(project, manifest) {
  const candidates = [project, path.resolve(project, manifest.app || 'app')];
  for (const dir of candidates) {
    const pkg = path.join(dir, 'package.json');
    if (!isFile(pkg)) continue;
    try {
      const scripts = JSON.parse(fs.readFileSync(pkg, 'utf8')).scripts || {};
      if (ROLES.some((role) => scripts[role])) return { dir, scripts };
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

  const ok = checks.every((c) => c.status === 'passed');
  const commit = headCommit(project);
  const at = new Date().toISOString();
  const provenance = (type) => ['---', `type: ${type}`, `commit: ${commit ?? 'none'}`, 'produced-by: mde verify', `produced-at: ${at}`, '---', '', ''].join(NL);
  const fromTests = (relPath) => path.relative(testsDir, path.join(project, relPath)).split(path.sep).join('/');

  // Test Report: this run's checks, with their logs.
  const reportPath = path.join(testsDir, 'mde-test.md');
  fs.writeFileSync(reportPath, provenance('test-report') + [
    '# Test report — mde:build and mde:test',
    '',
    `Result: **${ok ? 'passed' : 'not passed'}**${commit ? ` on commit \`${commit}\` (plus any uncommitted changes)` : ''}.`,
    '',
    '| Check | Result | Detail | Log |',
    '|---|---|---|---|',
    ...checks.map((c) => `| \`${c.check}\` | ${c.status} | ${c.detail} | ${c.log ? `[${path.basename(c.log)}](${fromTests(c.log)})` : ''} |`),
    '',
    'A missing, skipped, or failed check is not a pass.',
    '',
  ].join(NL), 'utf8');

  // Evidence Package: one status line per kind of evidence, from what exists in evidence/.
  const statusOf = (relPath) => {
    const file = path.join(evidenceDir, ...relPath.split('/'));
    if (!fs.existsSync(file)) return 'missing';
    const recorded = /^commit:\s*(\S+)/m.exec(fs.readFileSync(file, 'utf8'))?.[1];
    return recorded && commit && recorded !== commit ? `stale (describes ${recorded})` : 'present';
  };
  const summaryPath = path.join(evidenceDir, 'README.md');
  fs.writeFileSync(summaryPath, provenance('evidence-package') + [
    '# Evidence',
    '',
    `Evidence for commit \`${commit ?? 'none'}\` (plus any uncommitted changes), produced by \`mde verify\` at ${at}. Generated parts come from this run; the guides and the architecture review narrative are written.`,
    '',
    '| Evidence | Status | Where |',
    '|---|---|---|',
    `| Test report | ${ok ? 'passed' : 'not passed'} | [tests/mde-test.md](tests/mde-test.md) |`,
    `| Test coverage | ${statusOf('coverage/tests.md')} | coverage/tests.md |`,
    `| Code coverage | ${statusOf('coverage/code.md')} | coverage/code.md |`,
    `| User guide | ${statusOf('docs/user-guide.md')} | docs/user-guide.md |`,
    `| Admin guide | ${statusOf('docs/admin-guide.md')} | docs/admin-guide.md |`,
    `| Operations guide | ${statusOf('docs/operations-guide.md')} | docs/operations-guide.md |`,
    `| Architecture review | ${statusOf('architecture/review.md')} | architecture/review.md |`,
    `| Findings | ${statusOf('findings.md')} | findings.md |`,
    '',
    'Missing or stale evidence does not count. The kinds of evidence are defined in `method/metamodel/evidence/`.',
    '',
  ].join(NL), 'utf8');

  return { ok, code: ok ? 0 : 1, checks, summaryPath: rel(summaryPath), reportPath: rel(reportPath), scriptsDir: found ? rel(found.dir) || '.' : null, commit };
}
