// NavigationService: builds the sidebar tree from app.json's navigation config, and answers
// /navigation, /features, and /api/search. Extracted from routes.js's inline /api/tree,
// /navigation, /features, /api/search handlers, plus the SSE live-reload watchers that used to sit at
// module scope in routes.js (they're a navigation concern: what changed on disk that the
// tree/current document need to refresh for). Reshapes app.json's "navigation" config into the
// node shape app.js's loadTree() expects, and resolves the dynamic "kind:name" pseudo-paths
// (entity:Employee, use-case:X, page:<id>, roles:<name>) that have no file on disk.
import fs from "node:fs";
import { CAPABILITY_RESERVED_FOLDERS } from "@omnibuilder/runtime/meta";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { isArtifactJson } from "../../public/workbench/markdown.js";
import type { ContentSearch, ContentHit } from "./ContentSearch.ts";
import { NavigationModel, ItemKind, type NavModel, type TreeSection } from "./navigation/NavigationModel.ts";

interface Entity { tags?: string[]; }
interface UseCase { tags?: string[]; }
interface Page { id: string; name?: string; tags?: string[]; }
interface RolesArtifact { sourceFiles?: Map<string, string>; }

export interface NavigationServiceContext {
  appConfigDir: string;
  entities: Map<string, Entity> & { sourceFiles?: Map<string, string> };
  useCases: Map<string, UseCase> & { sourceFiles?: Map<string, string> };
  pages?: { pages: Page[] };
  roles?: RolesArtifact;
  navigation: Record<string, unknown>;
  // Folder names never descended into (workbench.json "exclude", e.g. node_modules).
  exclude?: string[];
  // The project's concept files (project-relative POSIX path -> declared type and name), and each
  // type's icon: the tree marks its concept files with them, and the tree filter offers the types.
  concepts?: () => Map<string, { type: string; name: string; description?: string }>;
  typeIcons?: () => Map<string, string>;
  typeDescriptions?: () => Map<string, string>;
  views: Record<string, string>;
  featureCatalog?: unknown;
  // The left panel's navigation file (navigation.yaml): when in force, it draws the tree.
  navigationModel?: NavigationModel;
}

type TreeFile = { path: string; label: string; type?: string; title?: string; description?: string; icon?: string; typeDescription?: string; primary?: boolean };
// `tab`: the navigation file's tab it is in (absent when workbench.json's own navigation draws the
// tree); `leaf_file`: a section that is one file.
type TreeNode = { name: string; label: string; path?: string; files: TreeFile[]; folders: TreeNode[]; type?: string; icon?: string; tab?: string; leaf_file?: boolean };

const MAX_TREE_DEPTH = 6;
const MAX_SEARCH_DEPTH = 8;
const MAX_SEARCH_RESULTS = 50;

function isDynamicLeaf(v: unknown): v is { source: string } { return Boolean(v) && typeof v === "object" && typeof (v as any).source === "string"; }
function isToolLeaf(v: unknown): boolean { return Boolean(v) && typeof v === "object" && typeof (v as any).tool === "string"; }

// The folders a navigation value names (its string leaves; dynamic and tool leaves name none).
function collectStringLeaves(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object" && !(value as any).source && !(value as any).tool) return Object.values(value as object).flatMap(collectStringLeaves);
  return [];
}

type SearchRow = { type: string; file: string; label: string } | ContentHit;
export interface SearchAnswer {
  results: SearchRow[];
  /** Content search is still building its first index: content hits may be missing. */
  indexing: boolean;
  /** The configured content search ("memory", "disk", "off"). */
  contentSearch: string;
}

// Folders the project's git ignores (build output, dependencies, logs), as absolute paths. Asked
// once per loaded project: git takes about a second on a large tree, too slow for every request.
// Not a git repository (or no git): nothing, and only the configured "exclude" names apply.
export function gitIgnoredFolders(projectDir: string): Set<string> {
  try {
    const out = execFileSync("git", ["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"], { cwd: projectDir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15_000, maxBuffer: 16 * 1024 * 1024 });
    return new Set(out.split("\0").filter((p) => p.endsWith("/")).map((p) => path.resolve(projectDir, p.slice(0, -1))));
  } catch { return new Set(); }
}

export class NavigationService {
  private readonly context: NavigationServiceContext;
  private ignored?: Set<string>;
  private contentSearch: ContentSearch | null = null;
  constructor(context: NavigationServiceContext) { this.context = context; }

  /** Content search (ContentSearch.ts), which reads the folders searchRoots() names. */
  attachContentSearch(contentSearch: ContentSearch): void { this.contentSearch = contentSearch; }

  /** Every folder the navigation names (absolute): what search, by name or content, covers. */
  searchRoots(): string[] {
    const model = this.modelInForce();
    const leaves = model
      ? this.context.navigationModel!.treeSections(model).filter((s) => s.kind === ItemKind.Folder).map((s) => s.path)
      : collectStringLeaves(this.context.navigation || {});
    return leaves.map((leaf) => path.resolve(this.context.appConfigDir, leaf));
  }

  /** The tree's rule for a folder it does not show: dot folders, "exclude" names, git-ignored. */
  skipsFolder(name: string, absPath: string): boolean {
    if (name.startsWith(".") || (this.context.exclude || []).includes(name)) return true;
    this.ignored ??= gitIgnoredFolders(this.context.appConfigDir);
    return this.ignored.has(path.resolve(absPath));
  }

  features() { return this.context.featureCatalog; }
  navigation() { return { navigation: this.context.navigation }; }

  // Display label only — the tree's own `path` (used for fetches/navigation) always keeps the
  // real extension. ".md" is always stripped; ".json" is only stripped when the file's own
  // `type` field has a registered viewer (a "known type") — an arbitrary JSON file (data.json,
  // seed.json, a config) keeps its extension since there's no type badge implying what it is.
  private treeFileLabel(absFilePath: string, name: string): string {
    if (/\.mdx?$/i.test(name)) return name.replace(/\.mdx?$/i, "");
    if (/\.json$/i.test(name)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(absFilePath, "utf8"));
        if (isArtifactJson(parsed)) return name.replace(/\.json$/i, "");
      } catch { /* unreadable or invalid JSON — keep the extension, don't guess */ }
    }
    return name;
  }

  private walkDirectory(name: string, label: string, absPath: string, relPath: string, depth: number): TreeNode {
    if (depth > MAX_TREE_DEPTH) return { name, label, path: relPath, files: [], folders: [] };
    let entries;
    try { entries = fs.readdirSync(absPath, { withFileTypes: true }); }
    catch { return { name, label, path: relPath, files: [], folders: [] }; }
    const files: { path: string; label: string }[] = [], folders: TreeNode[] = [];
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith(".")) continue;
      const childRel = relPath ? relPath + "/" + entry.name : entry.name;
      const childAbs = path.join(absPath, entry.name);
      if (entry.isDirectory() && this.skipsFolder(entry.name, childAbs)) continue;
      if (entry.isDirectory()) folders.push(this.walkDirectory(entry.name, entry.name, childAbs, childRel, depth + 1));
      else files.push({ path: childRel, label: this.treeFileLabel(childAbs, entry.name) });
    }
    return { name, label, path: relPath, files, folders };
  }

  private dynamicSourceNode(name: string, label: string, source: string): TreeNode {
    const { entities, useCases, pages, roles } = this.context;
    if (source === "entities") return { name, label, files: [...entities.keys()].sort().map(n => ({ path: `entity:${n}`, label: n })), folders: [] };
    if (source === "use-cases") return { name, label, files: [...useCases.keys()].sort().map(n => ({ path: `use-case:${n}`, label: n })), folders: [] };
    if (source === "pages") return { name, label, files: (pages?.pages || []).map(p => ({ path: `page:${p.id}`, label: p.name || p.id })), folders: [] };
    // Per-role directory form (roles.sourceFiles): one tree leaf per actor, keyed
    // "roles:<name>" so FileService can find that actor's own file. Legacy single-file form
    // (no sourceFiles) keeps the one combined "Roles" leaf it always had.
    if (source === "roles") return roles?.sourceFiles
      ? { name, label, files: [...roles.sourceFiles.keys()].sort().map(n => ({ path: `roles:${n}`, label: n })), folders: [] }
      : { name, label, files: [{ path: "roles:", label: "Roles" }], folders: [] };
    if (source === "notes") return { name, label, files: [{ path: "notes:", label: "Notes" }], folders: [] };
    return { name, label, files: [], folders: [] };
  }

  private buildNode(label: string, value: unknown): TreeNode | null {
    if (typeof value === "string") return this.walkDirectory(label, label, path.resolve(this.context.appConfigDir, value), value, 0);
    if (isDynamicLeaf(value)) return this.dynamicSourceNode(label, label, value.source);
    if (isToolLeaf(value)) return null;
    const folders = Object.entries(value as Record<string, unknown>).map(([childLabel, childValue]) => this.buildNode(childLabel, childValue)).filter((n): n is TreeNode => Boolean(n));
    return { name: label, label, files: [], folders };
  }

  // The navigation file's model when it draws the tree (not a workbench.json "navigation"), else null.
  private modelInForce(): NavModel | null {
    const model = this.context.navigationModel;
    return model?.active ? model.read().model : null;
  }

  // One section of the navigation file: a folder read from disk, its children in its `order`, or
  // one file; tagged with its tab.
  private sectionNode(section: TreeSection): TreeNode {
    if (section.kind === ItemKind.File) {
      const file = { path: section.path, label: section.label };
      return { name: section.id, label: section.label, files: [file], folders: [], leaf_file: true, tab: section.tab };
    }
    const node = this.buildNode(section.label, section.path) as TreeNode;
    node.folders = NavigationModel.ordered(node.folders, (f) => f.name, section.order);
    node.files = NavigationModel.ordered(node.files, (f) => path.posix.basename(f.path), section.order);
    node.tab = section.tab;
    return node;
  }

  tree() {
    const { appConfigDir, navigation, views } = this.context;
    const model = this.modelInForce();
    const tree = model
      ? this.context.navigationModel!.treeSections(model).map((section) => this.sectionNode(section))
      : Object.entries(navigation || {}).map(([label, value]) => this.buildNode(label, value)).filter((n): n is TreeNode => Boolean(n));
    // Only entries whose target actually exists become real — a stale/typo'd app.json "views"
    // entry silently drops the feature for that label rather than 404ing when clicked, same
    // behavior as the reference Workbench's project_views().
    const resolvedViews: Record<string, string> = {};
    for (const [label, rel] of Object.entries(views || {})) {
      if (typeof rel !== "string" || !rel.trim()) continue;
      const resolved = path.resolve(appConfigDir, rel);
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) continue;
      // Built-in views arrive as absolute paths (context.ts), but getFile() treats every requested
      // path as relative to appConfigDir (safe-path.ts strips a leading "/"), so on POSIX an
      // absolute "/…/views/design.md" became "<appConfigDir>/…/views/design.md" and 404'd. Send
      // it relative to appConfigDir instead; keep it absolute only when no relative path exists
      // (another Windows drive), where "C:/…" already resolves as-is.
      const relative = path.isAbsolute(rel) ? path.relative(appConfigDir, resolved) : rel;
      resolvedViews[label] = path.isAbsolute(relative) ? rel : relative.replace(/\\/g, "/");
    }
    // Concept files carry their type, title (the concept's name), and the type's icon; `types` lists
    // the types present in this tree, with their icons and counts, for the tree filter.
    const concepts = this.context.concepts?.() ?? new Map();
    const icons = this.context.typeIcons?.() ?? new Map();
    const present = new Map<string, number>();
    const annotate = (node: TreeNode) => {
      for (const file of node.files) {
        const concept = concepts.get(file.path.replace(/^\.\//, "").replace(/\\/g, "/"));
        if (!concept) continue;
        file.type = concept.type;
        file.title = concept.name;
        if (concept.description) file.description = concept.description; // shown on hover
        const icon = icons.get(concept.type);
        if (icon) file.icon = icon;
        const typeDescription = this.context.typeDescriptions?.().get(concept.type);
        if (typeDescription) file.typeDescription = typeDescription; // the type icon's hover
        present.set(concept.type, (present.get(concept.type) || 0) + 1);
      }
      // An entity's folder (Method 0.7.0, Entity, Location): a folder under a capability folder, at any
      // depth (capabilities/<capability>/<entity>/...), other than the capability's own use-cases/,
      // business-rules/, events/, workflows/: the entity's spec and its parts'. A folder has no type; the
      // entity it is named after is listed first, marked as the folder's owner.
      const relative = node.path?.replace(/\\/g, "/").match(/(?:^|\/)requirements\/capabilities\/[^/]+\/(.+)$/)?.[1];
      const named = relative?.split("/").pop();
      if (relative && named && !CAPABILITY_RESERVED_FOLDERS.has(relative.split("/")[0].toLowerCase()) && named.toLowerCase() !== "events") {
        const at = node.files.findIndex((f) => f.type === "entity" && path.posix.basename(f.path, ".md").toLowerCase() === named.toLowerCase());
        if (at >= 0) {
          const [owner] = node.files.splice(at, 1);
          owner.primary = true;
          node.files.unshift(owner);
        }
      }
      node.folders.forEach(annotate);
    };
    tree.forEach(annotate);
    const types = [...present].sort(([a], [b]) => a.localeCompare(b)).map(([type, count]) => ({ type, count, icon: icons.get(type) || null }));
    // The panel's parts, tabs and buttons, when the navigation file draws the tree.
    const layout = model ? this.context.navigationModel!.clientLayout(model) : null;
    return { version: 1, indexing: false, tree, views: resolvedViews, types, ...(layout ? { layout } : {}) };
  }

  private walkForSearch(absPath: string, relPath: string, depth: number, q: string, results: { type: string; file: string; label: string }[]) {
    if (depth > MAX_SEARCH_DEPTH || results.length >= MAX_SEARCH_RESULTS) return;
    let entries;
    try { entries = fs.readdirSync(absPath, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.name.startsWith(".") || results.length >= MAX_SEARCH_RESULTS) continue;
      const childRel = relPath ? relPath + "/" + entry.name : entry.name;
      if (entry.isDirectory() && this.skipsFolder(entry.name, path.join(absPath, entry.name))) continue;
      if (entry.isDirectory()) this.walkForSearch(path.join(absPath, entry.name), childRel, depth + 1, q, results);
      else if (entry.name.toLowerCase().includes(q)) results.push({ type: "file", file: childRel, label: entry.name });
    }
  }

  // Header search box: substring match over every filesystem path reachable from app.json's
  // navigation config plus entity/use-case names, case-insensitive, then (content search on) the
  // files whose text holds it. `scope` narrows by path prefix when it maps to one of navigation's
  // own top-level group labels (lowercased); "all" and any unrecognized scope search everything.
  search(q: string, scope: string): SearchAnswer {
    const { appConfigDir, navigation, entities, useCases } = this.context;
    const query = q.trim().toLowerCase();
    const answer = (results: SearchRow[]): SearchAnswer => ({ results, indexing: this.contentSearch?.indexing ?? false, contentSearch: this.contentSearch?.mode ?? "off" });
    if (!query) return answer([]);
    const results: { type: string; file: string; label: string }[] = [];

    const normalizedScope = (scope || "all").toLowerCase();
    const groups = normalizedScope === "all" ? Object.entries(navigation || {}) : Object.entries(navigation || {}).filter(([label]) => label.toLowerCase().replace(/\s+/g, "-") === normalizedScope); // "MDE Docs" is scope "mde-docs"
    const searchIn = groups.length ? groups : Object.entries(navigation || {});
    for (const [, value] of searchIn) {
      for (const leaf of collectStringLeaves(value)) this.walkForSearch(path.resolve(appConfigDir, leaf), leaf, 0, query, results);
    }
    // Entity/use-case matches are reported as type: "file" (with their own source file as
    // `file`) so the client's existing search-result click handler (loadFile) can open them
    // directly, rather than needing a separate object-inspector endpoint.
    for (const [name, file] of entities.sourceFiles || []) {
      if (results.length < MAX_SEARCH_RESULTS && name.toLowerCase().includes(query)) results.push({ type: "file", file: path.relative(appConfigDir, file).split(path.sep).join("/"), label: name });
    }
    for (const [name, file] of useCases.sourceFiles || []) {
      if (results.length < MAX_SEARCH_RESULTS && name.toLowerCase().includes(query)) results.push({ type: "file", file: path.relative(appConfigDir, file).split(path.sep).join("/"), label: name });
    }
    const named = results.slice(0, MAX_SEARCH_RESULTS);
    // Content hits in the same folders, after the name matches, leaving out files already listed.
    const folders = searchIn.flatMap(([, value]) => collectStringLeaves(value))
      .map((leaf) => path.relative(appConfigDir, path.resolve(appConfigDir, leaf)).split(path.sep).join("/"));
    const listed = new Set(named.map((row) => row.file.replace(/^\.\//, "")));
    const content = (this.contentSearch?.search(q, folders, MAX_SEARCH_RESULTS) ?? [])
      .filter((hit) => !listed.has(hit.file))
      .slice(0, MAX_SEARCH_RESULTS - named.length);
    return answer([...named, ...content]);
  }
}
