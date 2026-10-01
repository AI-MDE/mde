// The Method baseline: a record, kept inside an application's own copy of the Method
// (method/.mde-method.json), of which MDE version the copy came from and the hash of every file
// exactly as it was installed. `mde update-app` uses it to tell apart, per file, "upstream changed
// it" (safe to update), "the application changed it" (keep) and "both changed it" (review) —
// without depending on git history.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const BASELINE_FILE = '.mde-method.json';
const SKIP_DIRS = new Set(['node_modules', '.git']);

/** A Method's own version, from its VERSION.md (the first x.y.z found), or null when it has none. */
export function methodVersion(methodDir) {
  try {
    const m = /\b(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)\b/.exec(fs.readFileSync(path.join(methodDir, 'VERSION.md'), 'utf8'));
    return m ? m[1] : null;
  } catch { return null; }
}

// Line endings are normalized before hashing: a checkout with autocrlf must not make every file
// look modified.
export function hashFile(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(text).digest('hex');
}

/** Files under `dir` as sorted POSIX-style relative paths, excluding the baseline file itself. */
export function listMethodFiles(dir) {
  const out = [];
  const walk = (current, prefix) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(path.join(current, entry.name), `${prefix}${entry.name}/`);
      } else if (entry.isFile() && !(prefix === '' && entry.name === BASELINE_FILE)) {
        out.push(`${prefix}${entry.name}`);
      }
    }
  };
  if (fs.existsSync(dir)) walk(dir, '');
  return out.sort();
}

/** The recorded baseline of an application's Method copy, or null when there is none (or it is unreadable). */
export function readBaseline(methodDir) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(methodDir, BASELINE_FILE), 'utf8'));
    if (parsed && typeof parsed.files === 'object' && parsed.files) return { version: String(parsed.version ?? 'unknown'), files: parsed.files };
  } catch { /* none */ }
  return null;
}

export function writeBaseline(methodDir, version, files) {
  const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(path.join(methodDir, BASELINE_FILE), JSON.stringify({ version, files: sorted }, null, 2) + '\n');
}

/** Records the Method at `methodDir` exactly as it is now (called right after it is copied in). */
export function snapshotBaseline(methodDir, version) {
  const files = {};
  for (const rel of listMethodFiles(methodDir)) files[rel] = hashFile(path.join(methodDir, ...rel.split('/')));
  writeBaseline(methodDir, version, files);
}
