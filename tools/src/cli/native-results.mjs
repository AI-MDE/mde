// Readers for what test runners and coverage tools write themselves (method/architecture/formats.md),
// so `mde verify` counts from the runners' own output rather than from a summary the build writes:
//
//   - TRX (dotnet test --logger trx: xUnit, NUnit, MSTest, Reqnroll): each test and its outcome;
//   - Cobertura XML (coverlet, "XPlat Code Coverage"): lines and branches, per file;
//   - LCOV (c8, Istanbul, Playwright's V8 coverage converted): lines and branches, per file.
//
// Playwright's and Cucumber's JSON reports are read where they always were (evidence-facts.mjs,
// countsFrom). No XML library: these formats are flat enough for attribute matching.
import fs from 'node:fs';
import path from 'node:path';

const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]));
const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const pct = (covered, total) => (total ? Math.round((1000 * covered) / total) / 10 : 100);

/** A TRX file's tests: { kind: 'tests', runner: 'trx', passed, failed, skipped, tests: [{ name, outcome }] }, or null. */
export function parseTrx(xml) {
  if (!/<TestRun\b/.test(xml)) return null;
  const tests = [...xml.matchAll(/<UnitTestResult\b[^>]*>/g)].map((m) => {
    const a = attrs(m[0]);
    return { name: decode(a.testName || ''), outcome: a.outcome || 'Unknown' };
  });
  const counters = xml.match(/<Counters\b[^>]*>/);
  const c = counters ? attrs(counters[0]) : null;
  const passed = c ? Number(c.passed || 0) : tests.filter((t) => t.outcome === 'Passed').length;
  const failed = c ? Number(c.failed || 0) + Number(c.error || 0) + Number(c.timeout || 0) + Number(c.aborted || 0) : tests.filter((t) => ['Failed', 'Error', 'Timeout', 'Aborted'].includes(t.outcome)).length;
  const total = c ? Number(c.total || tests.length) : tests.length;
  return { kind: 'tests', runner: 'trx', passed, failed, skipped: Math.max(0, total - passed - failed), tests };
}

/** A Cobertura report's coverage, in the shape of an Istanbul coverage-summary.json, or null. */
export function parseCobertura(xml) {
  const root = xml.match(/<coverage\b[^>]*>/);
  if (!root) return null;
  const files = new Map(); // filename -> { lines: Map(number -> hits), branches: { covered, total } }
  for (const cls of xml.matchAll(/<class\b([^>]*)>([\s\S]*?)<\/class>/g)) {
    const a = attrs(`<x ${cls[1]}>`);
    const name = decode(a.filename || a.name || '');
    if (!files.has(name)) files.set(name, { lines: new Map(), branches: { covered: 0, total: 0 } });
    const f = files.get(name);
    for (const line of cls[2].matchAll(/<line\b[^>]*>/g)) {
      const l = attrs(line[0]);
      const n = Number(l.number);
      f.lines.set(n, Math.max(f.lines.get(n) || 0, Number(l.hits || 0)));
      const cond = String(l['condition-coverage'] || '').match(/\((\d+)\/(\d+)\)/);
      if (cond) { f.branches.covered += Number(cond[1]); f.branches.total += Number(cond[2]); }
    }
  }
  const sources = [...xml.matchAll(/<source>([^<]*)<\/source>/g)].map((m) => decode(m[1]).trim());
  const summary = { total: { lines: { covered: 0, total: 0 }, branches: { covered: 0, total: 0 } } };
  for (const [name, f] of files) {
    const covered = [...f.lines.values()].filter((h) => h > 0).length;
    const key = sources.length && !path.isAbsolute(name) ? path.join(sources[0], name) : name;
    summary[key] = { lines: { covered, total: f.lines.size, pct: pct(covered, f.lines.size) }, branches: { ...f.branches, pct: pct(f.branches.covered, f.branches.total) } };
    summary.total.lines.covered += covered; summary.total.lines.total += f.lines.size;
    summary.total.branches.covered += f.branches.covered; summary.total.branches.total += f.branches.total;
  }
  for (const k of ['lines', 'branches']) summary.total[k].pct = pct(summary.total[k].covered, summary.total[k].total);
  return summary;
}

/** An LCOV file's coverage, in the shape of an Istanbul coverage-summary.json, or null. */
export function parseLcov(text) {
  if (!/^SF:/m.test(text)) return null;
  const summary = { total: { lines: { covered: 0, total: 0 }, branches: { covered: 0, total: 0 } } };
  for (const record of text.split(/^end_of_record\s*$/m)) {
    const sf = record.match(/^SF:(.+)$/m)?.[1].trim();
    if (!sf) continue;
    const num = (k) => Number(record.match(new RegExp(`^${k}:(\\d+)`, 'm'))?.[1] || 0);
    const lines = { covered: num('LH'), total: num('LF') };
    const branches = { covered: num('BRH'), total: num('BRF') };
    summary[sf] = { lines: { ...lines, pct: pct(lines.covered, lines.total) }, branches: { ...branches, pct: pct(branches.covered, branches.total) } };
    summary.total.lines.covered += lines.covered; summary.total.lines.total += lines.total;
    summary.total.branches.covered += branches.covered; summary.total.branches.total += branches.total;
  }
  for (const k of ['lines', 'branches']) summary.total[k].pct = pct(summary.total[k].covered, summary.total[k].total);
  return summary;
}

/** Every file under `dir` (to `depth`), newest first. */
function filesUnder(dir, depth = 4) {
  const out = [];
  (function walk(d, n) {
    if (n > depth) return;
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, n + 1); else out.push(p);
    }
  })(dir, 0);
  return out;
}

/** The TRX suites under `dir`: [{ suite, file, ...counts }]. */
export function trxSuites(dir) {
  return filesUnder(dir).filter((f) => f.toLowerCase().endsWith('.trx')).sort().flatMap((f) => {
    let xml = '';
    try { xml = fs.readFileSync(f, 'utf8'); } catch { return []; }
    const counts = parseTrx(xml);
    return counts ? [{ suite: path.basename(f, '.trx'), file: f, ...counts }] : [];
  });
}

/** The raw coverage reports under `dir`: [{ name, file, summary }], each a Cobertura or LCOV file. */
export function rawCoverage(dir) {
  return filesUnder(dir).sort().flatMap((f) => {
    const lower = f.toLowerCase();
    let text = '';
    if (lower.endsWith('.cobertura.xml') || path.basename(lower) === 'cobertura.xml' || path.basename(lower) === 'coverage.xml') {
      try { text = fs.readFileSync(f, 'utf8'); } catch { return []; }
      const summary = parseCobertura(text);
      return summary ? [{ name: path.basename(path.dirname(f)), file: f, tool: 'cobertura', summary }] : [];
    }
    if (lower.endsWith('lcov.info') || lower.endsWith('.lcov')) {
      try { text = fs.readFileSync(f, 'utf8'); } catch { return []; }
      const summary = parseLcov(text);
      return summary ? [{ name: path.basename(path.dirname(f)), file: f, tool: 'lcov', summary }] : [];
    }
    return [];
  });
}
