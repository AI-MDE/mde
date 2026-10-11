// Shared by the spec and source checks of `mde verify` (requirements-check.mjs, architecture-check.mjs,
// source-checks.mjs): each check is a result { id, title, proves, target, status, detail, problems },
// one row of the Evidence Package, and an area's results are written as one report under
// evidence/checks/, a section per check with its problems.
import fs from 'node:fs';
import path from 'node:path';

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const ICON = { passed: '✅', partial: '⚠️', failed: '❌', missing: '➖', skipped: '◻️' };

/** A result from its problems: passed with none, else failed (or `short` when they only fall short). */
export function result(def, problems, { detail, short = false, skipped = null, missing = null } = {}) {
  if (skipped) return { ...def, status: 'skipped', detail: skipped, problems: [] };
  if (missing) return { ...def, status: 'missing', detail: missing, problems: [] };
  const status = problems.length ? (short ? 'partial' : 'failed') : 'passed';
  return { ...def, status, detail: detail || (problems.length ? `${problems.length} problem${problems.length === 1 ? '' : 's'}: ${problems[0].problem}` : 'agrees'), problems };
}

/** Writes an area's report: its checks, each with its status and problems. Returns the report path. */
export function writeCheckReport(reportFile, title, intro, results, project) {
  const rel = (p) => path.relative(path.dirname(reportFile), path.resolve(project, p)).split(path.sep).join('/');
  const lines = [`# ${title}`, '', intro, '', '| Check | Status | Result |', '|---|---|---|',
    ...results.map((r) => `| [${r.title}](#${r.id}) | ${ICON[r.status] || ''} ${r.status} | ${cell(r.detail)} |`), ''];
  for (const r of results) {
    lines.push(`## ${r.title}`, '', `<a id="${r.id}"></a>${r.proves}`, '');
    if (r.problems.length) {
      lines.push('| Where | Problem |', '|---|---|', ...r.problems.slice(0, 200).map((p) => `| ${p.file ? `[${cell(p.where)}](${rel(p.file)})` : cell(p.where)} | ${cell(p.problem)} |`));
      if (r.problems.length > 200) lines.push('', `… and ${r.problems.length - 200} more.`);
      lines.push('');
    } else lines.push(r.status === 'passed' ? 'No problems.' : r.detail, '');
  }
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return reportFile;
}

/** Every file under a folder with one of the extensions, skipping dependencies, builds, logs and data. */
export function sourceFiles(dir, exts = /\.(m?[jt]sx?|cjs)$/) {
  const out = [];
  const SKIP = new Set(['node_modules', 'dist', 'build', 'coverage', 'logs', '.git', '.vite', 'test-results', 'playwright-report']);
  (function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') && e.name !== '.') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); }
      else if (exts.test(e.name)) out.push(p);
    }
  })(dir);
  return out;
}
