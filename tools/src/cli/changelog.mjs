// The Method's CHANGELOG, by entry: what an agent reads after `mde update-app`, only the entries it
// has not reconciled yet, never the whole file (method/commands/update.md).
//
//   mde changes [project] [--since <version>]   the entries after <version> (default: the version
//                                               work/current/status.md records as reconciled)
import fs from 'node:fs';
import path from 'node:path';

const cmp = (a, b) => {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};

/** The entries of a CHANGELOG ("<date> — <version> — <title>", then its lines): [{ version, text }], newest first. */
export function changelogEntries(text) {
  const out = [];
  let cur = null;
  for (const line of String(text || '').replace(/\r\n/g, '\n').split('\n')) {
    const m = line.match(/^\d{4}-\d{2}-\d{2}\s+—\s+(\d+(?:\.\d+)+)\s+—/);
    if (m) { cur = { version: m[1], lines: [line] }; out.push(cur); continue; }
    if (cur) cur.lines.push(line);
  }
  return out.map((e) => ({ version: e.version, text: e.lines.join('\n').trim() }));
}

/** The entries after `since` and up to `upto` (when given), newest first. */
export function changesSince(text, since, upto = null) {
  return changelogEntries(text).filter((e) => (!since || cmp(e.version, since) > 0) && (!upto || cmp(e.version, upto) <= 0));
}

/** The version work/current/status.md says the application was reconciled to ("Method reconciled to <version>"), or null. */
export function reconciledVersion(project, manifest = {}) {
  try {
    const text = fs.readFileSync(path.resolve(project, manifest.work || 'work', 'current', 'status.md'), 'utf8');
    const all = [...text.matchAll(/reconciled to\s+v?(\d+(?:\.\d+)+)/gi)].map((m) => m[1]);
    return all.sort(cmp).at(-1) || null;
  } catch { return null; }
}

/** The application's Method CHANGELOG entries after `since` (default: the reconciled version). */
export function methodChanges({ project, manifest = {}, since = null }) {
  const file = path.resolve(project, manifest.method || 'method', 'CHANGELOG.md');
  let text = null;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return { file, since, entries: [], error: `no ${path.relative(project, file)}` }; }
  const from = since || reconciledVersion(project, manifest);
  return { file, since: from, entries: from ? changesSince(text, from) : changelogEntries(text).slice(0, 1) };
}
