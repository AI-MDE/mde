// Project registry: the list of application folders this Workbench process (or a previous one on
// this machine) has ever served, so a picker page can list them and `?folder=`/the project cookie
// can resolve a short id back to a real path. One JSONL file per project id under a shared
// registry folder; the last line of each file wins on read.
//
// Storage location: ~/.mdex/registry/ (MDEX_REGISTRY_DIR overrides it; the name predates MDE and
// is kept so existing registrations survive) — per machine, independent of any one project, since
// a project can live anywhere (see safe-path.ts's multi-root support).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface RegisteredProject {
  id: string;
  name: string;
  path: string;       // absolute path to the project's mde.json
  lastSeen: string;   // ISO 8601
}

function registryRoot(): string {
  const override = process.env.MDEX_REGISTRY_DIR;
  return override ? path.resolve(override) : path.join(os.homedir(), ".mdex", "registry");
}

function slugify(text: string): string {
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || "project";
}

// Millisecond precision (unlike registry.py's whole-second ISO timestamps): "lastSeen" is used to
// order the picker's project list, and two registrations can legitimately happen within the same
// second (e.g. registerProject called twice in quick succession) — truncating to whole seconds
// would make those two events compare equal and leave their relative order to object/file
// iteration order instead of when they actually happened.
function timestamp(): string {
  return new Date().toISOString();
}

function registryFileFor(id: string): string {
  return path.join(registryRoot(), `${id}.jsonl`);
}

// Reads every *.jsonl file in the registry root, taking only the LAST line of each (an
// append-only history of that one id's registrations — only the most recent matters for
// resolution/listing). A file that fails to parse, or a line that isn't valid JSON, is skipped
// rather than aborting the whole listing — one corrupt entry must not hide every other project.
//
// Every request resolves its project, so the listing is cached: re-read only when the registry
// folder changes (a registration replaces its file by rename, which changes the folder's mtime).
let listingCache: { root: string; mtimeMs: number; projects: RegisteredProject[] } | null = null;
export function listRegisteredProjects(): RegisteredProject[] {
  const root = registryRoot();
  const mtimeMs = fs.statSync(root, { throwIfNoEntry: false })?.mtimeMs;
  if (mtimeMs === undefined) return [];
  if (listingCache && listingCache.root === root && listingCache.mtimeMs === mtimeMs) return listingCache.projects.map((p) => ({ ...p }));
  const projects = readRegisteredProjects(root);
  listingCache = { root, mtimeMs, projects };
  return projects.map((p) => ({ ...p }));
}

function readRegisteredProjects(root: string): RegisteredProject[] {
  const results: RegisteredProject[] = [];
  for (const entry of fs.readdirSync(root)) {
    if (!entry.endsWith(".jsonl")) continue;
    try {
      const lines = fs.readFileSync(path.join(root, entry), "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) continue;
      const item = JSON.parse(lines[lines.length - 1]);
      if (!item || typeof item !== "object" || !item.id || !item.path) continue;
      results.push({ id: String(item.id), name: String(item.name || path.basename(String(item.path))), path: String(item.path), lastSeen: String(item.lastSeen || "") });
    } catch { /* skip a corrupt entry, keep the rest */ }
  }
  return results.sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
}

// Writes a registration as its file's one line, replacing the file by rename: a concurrent
// register from another process never sees a half-written file, and the file stays one line
// (it was append-only, and grew by a line per request, to megabytes read on every request).
// Reading still takes a file's last line, so files written the old way read the same.
function appendRegistration(project: RegisteredProject): void {
  const file = registryFileFor(project.id);
  fs.mkdirSync(registryRoot(), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(project) + "\n");
  fs.renameSync(tmp, file);
  listingCache = null;
}

// Registers appConfigPath (an absolute path to an mde.json) under a stable id derived from its
// folder name, disambiguated if that slug is already taken by a DIFFERENT path (two projects
// both named "demo" in different folders both need to resolve distinctly). Calling this again
// for a path already registered just refreshes lastSeen — "duplicate projects are not added
// repeatedly," per registry.py's own contract.
export function registerProject(appConfigPath: string): RegisteredProject {
  const resolvedPath = path.resolve(appConfigPath);
  const projectDir = path.dirname(resolvedPath);
  const existing = listRegisteredProjects().find((p) => path.resolve(p.path) === resolvedPath);
  if (existing) {
    const refreshed: RegisteredProject = { ...existing, lastSeen: timestamp() };
    appendRegistration(refreshed);
    return refreshed;
  }
  const baseSlug = slugify(path.basename(projectDir));
  const taken = new Set(listRegisteredProjects().map((p) => p.id));
  let id = baseSlug, n = 2;
  while (taken.has(id)) id = `${baseSlug}-${n++}`;
  const project: RegisteredProject = { id, name: path.basename(projectDir), path: resolvedPath, lastSeen: timestamp() };
  appendRegistration(project);
  return project;
}

// A registered project's folder still has something worth browsing — either a real mde.json
// (the common case), or, per main.ts's own isEffectivelyEmpty() (browsing a manifest-less folder
// with real content is a legitimate, intentionally-registered project, not a broken one), the
// folder itself still exists with more than just dotfiles in it. Only a folder that's genuinely
// gone or emptied out no longer counts.
function stillHasContent(appConfigPath: string): boolean {
  if (fs.existsSync(appConfigPath)) return true;
  const dir = path.dirname(appConfigPath);
  let entries: string[];
  try { entries = fs.readdirSync(dir); } catch { return false; }
  return entries.some((name) => !name.startsWith("."));
}

// Resolves a "?folder=" / cookie token to a registered project. The token may be either a
// registered id (the common case, once a project has been visited once) OR a raw filesystem path
// (the first time a path is passed in, before it's been registered) — in the latter case this
// also auto-registers it, per this session's "auto-register on first successful resolution"
// decision, so the caller never has to register explicitly before resolving.
export function resolveRegisteredProject(token: string | null | undefined, allows: (project: string) => boolean = () => true): RegisteredProject | null {
  if (!token) return null;
  const byId = listRegisteredProjects().find((p) => p.id === token);
  if (byId) return allows(byId.path) ? byId : null;
  // Not a known id — treat it as a path, but ONLY if it actually looks like one (has a path
  // separator or a drive letter): a short, bare token with neither (e.g. a stale/unknown id, or a
  // typo) must return null outright, never silently resolve via path.resolve()'s cwd-joining as
  // "the current working directory happens to be a real, non-empty folder" — that's an accident of
  // where this process was launched from, not a real project reference (regression test: an
  // unknown id like "not-a-real-id-and-not-a-path" must stay null, not resolve to cwd).
  if (!/[/\\]/.test(token) && !/^[a-zA-Z]:/.test(token)) return null;
  let candidate = path.resolve(token);
  if (!allows(candidate)) return null;
  const stat = fs.statSync(candidate, { throwIfNoEntry: false });
  if (stat?.isDirectory()) candidate = path.join(candidate, "mde.json");
  // Neither a folder nor a manifest's path: nothing to open (its parent folder having content
  // must not make a missing folder look like a project).
  else if (!stat && path.basename(candidate).toLowerCase() !== "mde.json") return null;
  // stillHasContent, not a bare fs.existsSync(candidate): a manifest-less folder with real
  // content (main.ts's own "browse as-is" case) must resolve here too, the same as a real
  // mde.json — otherwise main.ts's defaultProject fallback (resolveRegisteredProject(defaultProject),
  // where defaultProject IS such a not-yet-existing mde.json path) can never resolve it, and every
  // request 404s despite the project having already been registered at startup.
  if (!allows(candidate) || !stillHasContent(candidate)) return null;
  // A path already registered resolves without writing: every request names its project, and
  // lastSeen (the picker's order) needs refreshing only now and then, not per request.
  const resolved = path.resolve(candidate);
  const known = listRegisteredProjects().find((p) => path.resolve(p.path) === resolved);
  if (known && Date.now() - Date.parse(known.lastSeen) < LAST_SEEN_REFRESH_MS) return known;
  return registerProject(candidate);
}
const LAST_SEEN_REFRESH_MS = 5 * 60_000;

// Startup hygiene ("on startup, if a registered project is missing, remove it from the
// registry" — registry.py's own stated contract): drops entries whose mde.json no longer exists
// AND whose folder is gone/emptied too (see stillHasContent), so a picker page never lists a
// stale, broken link, while a manifest-less-but-real project (registered by main.ts when a
// pointed-at folder has content but no mde.json yet) survives. Returns the surviving list.
export function pruneMissingProjects(): RegisteredProject[] {
  const projects = listRegisteredProjects();
  const survivors = projects.filter((p) => stillHasContent(p.path));
  if (survivors.length !== projects.length) {
    const root = registryRoot();
    const keep = new Set(survivors.map((p) => `${p.id}.jsonl`));
    if (fs.existsSync(root)) {
      for (const entry of fs.readdirSync(root)) {
        if (entry.endsWith(".jsonl") && !keep.has(entry)) fs.unlinkSync(path.join(root, entry));
      }
    }
  }
  return survivors;
}
