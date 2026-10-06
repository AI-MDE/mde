// The Reuse check of `mde verify` (method feature engineering-for-reuse): the application's code
// grows with what is specific to the business, not with the number of entities.
//
//   - every design term the application applies (the catalog's defaults, and every term a
//     capability design applies) is implemented: its `implementedBy` names a file that exists;
//   - duplicated code in the backend stays under a threshold: a block of DUP_LINES consecutive
//     code lines (blank lines, comments, and imports left out) that appears more than once;
//   - backend lines per entity, as evidence of how code grows.
//
// Before the backend exists there is nothing to check.
import fs from 'node:fs';
import path from 'node:path';
import { readCatalog, readDesigns, readEntities } from './design-model.mjs';

export const DUP_LINES = 6;
export const DUP_THRESHOLD = 5; // percent of code lines inside a duplicated block
const SOURCE = /\.(ts|js|mjs|cjs|tsx|jsx)$/;
const SKIP = new Set(['node_modules', 'dist', 'build', 'generated', 'coverage', '.git']);

function sourceFiles(dir) {
  const out = [];
  (function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (SOURCE.test(e.name) && !/\.(test|spec)\./.test(e.name) && !e.name.endsWith('.d.ts')) out.push(p);
    }
  })(dir);
  return out.sort();
}

// The code lines of a file: trimmed, without blank lines, comments, imports, and lone braces.
function codeLines(text) {
  const lines = [];
  let inBlock = false;
  text.replace(/\r\n/g, '\n').split('\n').forEach((raw, i) => {
    let line = raw.trim();
    if (inBlock) { if (line.includes('*/')) { inBlock = false; line = line.slice(line.indexOf('*/') + 2).trim(); } else return; }
    if (line.startsWith('/*')) { if (!line.includes('*/')) { inBlock = true; return; } line = line.slice(line.indexOf('*/') + 2).trim(); }
    if (!line || line.startsWith('//') || /^import\s/.test(line) || /^[{}()[\];,]+$/.test(line)) return;
    lines.push({ text: line.replace(/\s+/g, ' '), at: i + 1 });
  });
  return lines;
}

/** Duplicated blocks across the files: { codeLines, duplicatedLines, percent, blocks: [{ lines, places: [file:line] }] }. */
export function duplication(files, root) {
  const perFile = files.map((file) => ({ file, lines: codeLines(fs.readFileSync(file, 'utf8')) }));
  const windows = new Map(); // block text -> [{ file, index }]
  for (const { file, lines } of perFile) {
    for (let i = 0; i + DUP_LINES <= lines.length; i++) {
      const key = lines.slice(i, i + DUP_LINES).map((l) => l.text).join('\n');
      if (!windows.has(key)) windows.set(key, []);
      windows.get(key).push({ file, index: i });
    }
  }
  const covered = new Map(perFile.map(({ file }) => [file, new Set()]));
  const blocks = [];
  for (const [key, places] of windows) {
    if (places.length < 2) continue;
    for (const { file, index } of places) for (let k = 0; k < DUP_LINES; k++) covered.get(file).add(index + k);
    blocks.push({ text: key, places });
  }
  const total = perFile.reduce((n, f) => n + f.lines.length, 0);
  const dup = [...covered.values()].reduce((n, s) => n + s.size, 0);
  // One block per run of overlapping windows: keep the first window of each run, by its first place.
  const seen = new Set();
  const runs = [];
  for (const b of blocks.sort((x, y) => y.places.length - x.places.length)) {
    const first = b.places[0];
    const id = `${first.file}:${first.index}`;
    if ([...Array(DUP_LINES).keys()].some((k) => seen.has(`${first.file}:${first.index - k}`))) continue;
    seen.add(id);
    const rel = (f) => path.relative(root, f).split(path.sep).join('/');
    const lineOf = (p) => perFile.find((f) => f.file === p.file).lines[p.index].at;
    runs.push({ lines: b.text.split('\n'), places: b.places.map((p) => `${rel(p.file)}:${lineOf(p)}`) });
  }
  return { codeLines: total, duplicatedLines: dup, percent: total ? Math.round((1000 * dup) / total) / 10 : 0, blocks: runs };
}

/** The Reuse check over a project. Returns { status, detail, terms: [{ id, implementedBy, ok }], duplication, perEntity }. */
export function analyzeReuse({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const app = path.resolve(project, manifest.app || 'app');
  const backend = [path.join(app, 'backend', 'src'), path.join(app, 'server', 'src'), path.join(app, 'src')].find((d) => fs.existsSync(d));
  if (!backend) return { status: 'passed', detail: 'no backend yet', terms: [], duplication: null, perEntity: null };
  const catalog = readCatalog(specs);
  const designs = readDesigns(specs);
  const applied = new Set(Object.values(catalog?.defaults || {}).flat());
  for (const d of designs) for (const e of Object.values(d.entities || {})) {
    for (const id of Object.keys(e?.terms || {})) applied.add(id);
    for (const ops of Object.values(e?.operations || {})) for (const id of Object.keys(ops || {})) applied.add(id);
  }
  const terms = [...applied].sort().map((id) => {
    const by = catalog?.terms?.[id]?.implementedBy;
    const ok = Boolean(by) && fs.existsSync(path.resolve(project, by));
    return { id, implementedBy: by || null, ok };
  });
  const dup = duplication(sourceFiles(backend), project);
  const entities = readEntities(specs).size;
  const perEntity = entities ? Math.round(dup.codeLines / entities) : null;
  const missing = terms.filter((t) => !t.ok);
  const tooMuch = dup.percent > DUP_THRESHOLD;
  const parts = [];
  if (missing.length) parts.push(`${missing.length} of ${terms.length} applied terms not implemented`);
  if (tooMuch) parts.push(`${dup.percent}% duplicated code (over ${DUP_THRESHOLD}%)`);
  return {
    status: missing.length || tooMuch ? 'failed' : 'passed',
    detail: parts.join('; ') || `${terms.length} terms implemented; ${dup.percent}% duplicated code; ${perEntity ?? '–'} lines per entity`,
    terms, duplication: dup, perEntity, backend,
  };
}

/** Runs the Reuse check and writes its report. */
export function checkReuse({ project, manifest, reportFile }) {
  const r = analyzeReuse({ project, manifest });
  if (!r.duplication) return { status: r.status, detail: r.detail, report: null };
  const d = r.duplication;
  const lines = [
    '# Reuse — terms implemented once, no repeated code', '',
    `**${r.status === 'passed' ? 'Agrees' : 'Disagrees'}.** ${r.detail}.`, '',
    '## Design terms', '',
    'Every term the application applies (the catalog\'s defaults, and the terms its capability designs apply) is implemented once, by the component its `implementedBy` names.', '',
    '| Term | Implemented by |', '|---|---|',
    ...r.terms.map((t) => `| \`${t.id}\` | ${t.ok ? `✅ \`${t.implementedBy}\`` : t.implementedBy ? `❌ \`${t.implementedBy}\` does not exist` : '❌ no `implementedBy`'} |`), '',
    '## Duplicated code', '',
    `${d.codeLines} code lines in the backend (blank lines, comments, and imports left out); ${d.duplicatedLines} of them (${d.percent}%) are inside a block of ${DUP_LINES} lines that appears more than once. The threshold is ${DUP_THRESHOLD}%. Lines per entity: ${r.perEntity ?? '–'}.`, '',
    ...(d.blocks.length ? d.blocks.slice(0, 10).flatMap((b) => [`- ${b.places.map((p) => `\`${p}\``).join(', ')}`, '', '  ```', ...b.lines.map((l) => `  ${l}`), '  ```', '']) : ['No duplicated blocks.', '']),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return { status: r.status, detail: r.detail, report: reportFile };
}
