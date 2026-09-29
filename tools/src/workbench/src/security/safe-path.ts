import path from "node:path";

// The one containment check every file-serving endpoint in routes.js repeated inline
// (resolved !== root && !resolved.startsWith(root + path.sep)) — a request path must resolve
// inside an allowed root before it's touched, so "../../../etc/passwd"-style traversal from a
// client-supplied `path` query param can't escape it.
//
// There can be more than one allowed root: the MDEX repository (framework docs, method, shared
// views) AND the application's own folder, which need not live inside the repository (an app
// kept in its own folder/repo next to it, e.g. C:\mde\sampleNest beside C:\mde\mdex).

type Roots = string | string[];

function sameOrInside(root: string, resolved: string): boolean {
  const a = path.resolve(root), b = path.resolve(resolved);
  // Windows paths are case-insensitive; compare accordingly so C:\mde and c:\mde match.
  const [x, y] = process.platform === "win32" ? [a.toLowerCase(), b.toLowerCase()] : [a, b];
  return y === x || y.startsWith(x.endsWith(path.sep) ? x : x + path.sep);
}

// True when an already-resolved absolute path is contained within any of the roots.
export function isWithin(roots: Roots, resolved: string): boolean {
  return (Array.isArray(roots) ? roots : [roots]).some((root) => root && sameOrInside(root, resolved));
}

// Resolves `requested` against `base`, then checks containment within the allowed root(s).
// Returns the resolved absolute path when contained, or null otherwise.
//
// `requested` must always be treated as relative to `base` — but Node's path.resolve() treats a
// leading "/" (or "\") as root-relative to base's own drive on Windows (path.resolve("C:\\app",
// "/specs/x.md") -> "C:\\specs\\x.md", silently discarding "C:\\app" entirely and jumping to the
// drive root) and as filesystem-absolute on POSIX. A client that ever sends a path with a leading
// slash — e.g. a stray "/" left over from a URL-shaped join — would resolve outside `base`
// entirely and get rejected as if it were a real traversal attempt, or worse, land inside another
// allowed root's own OS-root by coincidence. Stripping every leading slash first guarantees
// path.resolve always treats `requested` as relative to `base`, on every platform.
export function resolveWithin(roots: Roots, base: string, requested: string): string | null {
  const relative = String(requested || "").replace(/^[/\\]+/, "");
  const resolved = path.resolve(base, relative);
  return isWithin(roots, resolved) ? resolved : null;
}
