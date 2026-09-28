// Project registry: the list of application folders this Workbench process (or a previous one on
// this machine) has ever served, so a picker page can list them and `?folder=`/the project cookie
// can resolve a short id back to a real path. Modeled on workbench.old's registry.py (one JSONL
// file per project id under a shared registry folder, last line of each file wins on read) — see
// that file for the original this ports, and mde/method/README.md's "Migration status" for
// why this repo still carries a retired-system precedent forward rather than reinventing the shape.
//
// Storage location: ~/.mdex/registry/ — a per-machine location independent of any one project or
// repo checkout (this project can itself live anywhere, including outside any git repo — see
// safe-path.ts's multi-root support), matching workbench.old's own "shared install root, not
// inside any project" placement.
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
export function listRegisteredProjects(): RegisteredProject[] {
  const root = registryRoot();
  if (!fs.existsSync(root)) return [];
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

// Appends a registration record (one line) rather than rewriting the file — matches
// registry.py's own append-only per-id file, and means a concurrent register from two processes
// never corrupts an in-progress write the way a read-modify-write-whole-file would.
function appendRegistration(project: RegisteredProject): void {
  fs.mkdirSync(registryRoot(), { recursive: true });
  fs.appendFileSync(registryFileFor(project.id), JSON.stringify(project) + "\n");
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

// Resolves a "?folder=" / cookie token to a registered project. The token may be either a
// registered id (the common case, once a project has been visited once) OR a raw filesystem path
// (the first time a path is passed in, before it's been registered) — in the latter case this
// also auto-registers it, per this session's "auto-register on first successful resolution"
// decision, so the caller never has to register explicitly before resolving.
export function resolveRegisteredProject(token: string | null | undefined): RegisteredProject | null {
  if (!token) return null;
  const byId = listRegisteredProjects().find((p) => p.id === token);
  if (byId) return byId;
  // Not a known id — treat it as a path. Accept either the mde.json file itself or its folder.
  let candidate = path.resolve(token);
  try {
    if (fs.statSync(candidate).isDirectory()) candidate = path.join(candidate, "mde.json");
  } catch { /* doesn't exist yet at all — resolveRegisteredProject can't help; caller decides */ }
  if (!fs.existsSync(candidate)) return null;
  return registerProject(candidate);
}

// Startup hygiene ("on startup, if a registered project is missing, remove it from the
// registry" — registry.py's own stated contract): drops entries whose mde.json no longer exists,
// so a picker page never lists a stale, broken link. Returns the surviving list.
export function pruneMissingProjects(): RegisteredProject[] {
  const projects = listRegisteredProjects();
  const survivors = projects.filter((p) => fs.existsSync(p.path));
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
