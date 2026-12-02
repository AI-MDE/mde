import { packageRoot, knowledgeRoot, repositoryRoot, workbenchRoot } from '../../../paths.mjs';
// Startup resolves project configuration and filesystem locations only. Executable
// models, authored runtime catalogs and persistence belong to the lazy runtime plugin.
import fs from "node:fs";
import { runtimeEnvironmentOf } from "@ai-mde/runtime/store";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isWithin } from "../security/safe-path.ts";
import { loadWorkbenchConfig, type WorkbenchConfig } from "./workbench-config.ts";
import { GitHubCloner } from "../services/GitHubWorkspace.ts";
import { FolderViews } from "./folder-views.ts";

export type WorkbenchMode = "knowledge" | "execution";
export interface CliArgs { app?: string; project?: string; port?: string; host?: string; mode?: WorkbenchMode; [key: string]: unknown; }

export function parseCliArgs(argv: string[]): CliArgs {
  return Object.fromEntries(
    argv.filter((arg) => arg.startsWith("--"))
      .map((arg) => { const eq = arg.indexOf("="); return eq === -1 ? [arg.slice(2), true] : [arg.slice(2, eq), arg.slice(eq + 1)]; }),
  );
}

function resolveWorkbenchMode(cliArgs: CliArgs): WorkbenchMode {
  const mode = cliArgs.mode || process.env.MDE_WORKBENCH_MODE || "execution";
  if (mode !== "knowledge" && mode !== "execution") {
    throw new Error(`Workbench mode must be "knowledge" or "execution", received "${mode}"`);
  }
  return mode;
}

// Where workbench.json is, or would be, for this invocation — shared by main.ts (to decide whether to
// boot the real app or the setup wizard) and buildContext() below (once it's known to exist).
// --project points at the application FOLDER (workbench.json's own directory) rather than the file
// itself — the natural thing to pass when the folder might not have an workbench.json yet at all
// (the wizard's own use case); --app (or MDE_APP) keeps pointing at workbench.json directly, as
// before. --app wins when both are given.
export function resolveAppConfigPath(cliArgs: CliArgs, root: string): string {
  if (cliArgs.app) return path.resolve(root, cliArgs.app);
  if (cliArgs.project) return path.resolve(root, cliArgs.project as string, "mde.json");
  if (process.env.MDE_APP) return path.resolve(root, process.env.MDE_APP);
  return path.resolve(process.cwd(), "mde.json");
}

function nextStartupNumber(startupCounterFile: string): number {
  let current = 0;
  try { current = Number.parseInt(fs.readFileSync(startupCounterFile, "utf8").trim(), 10) || 0; }
  catch (error: any) { if (error.code !== "ENOENT") throw error; }
  const next = current + 1, temporary = startupCounterFile + ".tmp";
  fs.writeFileSync(temporary, String(next));
  fs.renameSync(temporary, startupCounterFile);
  return next;
}

// A slice-glob field ("specs/*/entities") resolves to the list of real, existing directories
// matching it — one per slice that actually has that subfolder. A plain field with no "*"
// resolves to itself as a single-element list, so a flat (non-sliced) workbench.json still works
// unchanged. If a "*" pattern's *literal* path also exists on disk (today's flat layout, where
// nothing has been split into slices yet), that literal directory is used as the one implicit
// slice, so adopting the slice-glob shape in workbench.json doesn't require moving any files until
// slices are actually created. Exported: the runtime plugin needs this to resolve its own
// entities/use-cases/pages slice directories the same way core resolves everything else.
export function resolveSliceDirs(resolveAppPath: (v: string) => string, pattern: string | undefined): string[] {
  if (!pattern) return [];
  if (!pattern.includes("*")) { const resolved = resolveAppPath(pattern); return fs.existsSync(resolved) ? [resolved] : []; }
  const starIndex = pattern.indexOf("*");
  const beforeStar = pattern.slice(0, starIndex).replace(/\/$/, "");
  const afterStar = pattern.slice(starIndex + 1).replace(/^\//, "");
  const parentDir = resolveAppPath(beforeStar);
  if (fs.existsSync(parentDir)) {
    const sliceDirs = fs.readdirSync(parentDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(parentDir, entry.name, afterStar))
      .filter((dir) => fs.existsSync(dir));
    if (sliceDirs.length) return sliceDirs;
  }
  const flatFallback = resolveAppPath(path.posix.join(beforeStar, afterStar));
  return fs.existsSync(flatFallback) ? [flatFallback] : [];
}

export async function buildCoreContext(cliArgs: CliArgs, root: string) {
  const packageInfo = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"));
  const instanceId = crypto.randomUUID();
  const startupCounterFile = path.resolve(root, process.env.MDE_STARTUP_COUNTER_FILE || ".server-version");
  const startupNumber = nextStartupNumber(startupCounterFile);
  const workbenchMode = resolveWorkbenchMode(cliArgs);

  // Every app has its own workbench.json declaring where its knowledge lives, relative to that
  // config file — this is the app's single entry point, so running a second app is "point at
  // its workbench.json", not "set a dozen env vars".
  const manifestPath = resolveAppConfigPath(cliArgs, root);
  const appConfigDir = path.dirname(manifestPath);
  // No mde.json at all: this is the "browse an existing folder that hasn't been wrapped in a
  // manifest yet" case (see main.ts's own empty-vs-has-contents split — main.ts only ever reaches
  // buildContext for THIS folder when it already decided the folder is non-empty; an empty one
  // goes to the setup wizard instead and never calls this function). Synthesize a trivial
  // manifest pointing everything at the folder itself, rather than throwing — the tree/viewer/
  // editor/details/search/git-history all work identically against a synthesized manifest, since
  // none of them read `manifest` again after this point, only the `specs`/`navigation`/etc.
  // derived from it below. hasManifest (returned at the bottom of this function) is the one
  // signal the rest of the app needs to know this folder has no REAL mde.json — used only to
  // suppress the metamodel-link badge (specHeaderFor), which would otherwise show for a folder
  // whose "type: entity" .md file just happens to look like a real spec.
  const hasManifest = fs.existsSync(manifestPath);
  const manifest = hasManifest ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : { type: "mde", specs: ".", app: ".", work: ".", method: "." };
  if (hasManifest && (manifest.type !== "mde" || ["specs", "app", "work", "method"].some(key => typeof manifest[key] !== "string" || !manifest[key].trim()))) throw new Error("Expected an mde.json manifest with Specs, App, Work, and Method paths");
  // The project's Workbench settings live at the project root, beside mde.json: they configure
  // the Workbench for the whole project, not the App area. Its paths are relative to the root.
  // An older app may still keep it in the App area (`mde update-app` moves it); that is read too.
  const rootConfigPath = path.join(appConfigDir, "workbench.json");
  const legacyConfigPath = path.resolve(appConfigDir, manifest.app, "workbench.json");
  const appConfigPath = !fs.existsSync(rootConfigPath) && fs.existsSync(legacyConfigPath) ? legacyConfigPath : rootConfigPath;
  if (appConfigPath !== rootConfigPath) console.warn(`[workbench] workbench.json is in the App area (${path.relative(appConfigDir, legacyConfigPath)}); move it to the project root, beside mde.json (mde update-app does this)`);
  const configured = fs.existsSync(appConfigPath) ? JSON.parse(fs.readFileSync(appConfigPath, "utf8")) : {};

  // The Workbench's own built-in workbench.json (views/*.md next to it) — generic, shared derived
  // views (Requirements/Design/Architecture) every project gets for free, the same way a project
  // gets default navigation/specs paths below even with no workbench.json of its own at all. Its
  // "views" entries are relative to workbenchRoot, NOT appConfigDir (an app's own views are, and
  // that's the only base NavigationService.tree()/FileService.getFile() ever resolve a views entry
  // against) — resolved to absolute paths here, once, so they carry their own base with them from
  // this point on: path.resolve(appConfigDir, <absolute path>) returns that absolute path
  // unchanged regardless of appConfigDir, so nothing downstream needs to know these came from a
  // different folder than the project's own views do. A project's own "views" entry for the same
  // label overrides this built-in one (object spread order below), same override rule as every
  // other configured.* fallback in this function.
  const builtInConfigPath = path.join(workbenchRoot, "workbench.json");
  const builtIn = fs.existsSync(builtInConfigPath) ? JSON.parse(fs.readFileSync(builtInConfigPath, "utf8")) : {};
  // "views" keys are matched against a tree node's own path (see NavigationService.tree()/the
  // client's renderTreeNode) — normalized the same way here (no "./" prefix, no trailing slash) so
  // a project's own workbench.json can write either "specs/requirements" or "./specs/requirements"
  // for the same effect, and so the built-in catalog's own keys (below) compare correctly too.
  const normalizeViewKey = FolderViews.normalizeKey;
  // The built-in keys name the areas by their default folders (specs/…, app, work); a project's
  // mde.json may put an area elsewhere, so the key's first segment follows the manifest.
  const areaKey = (key: string) => {
    const [first, ...rest] = normalizeViewKey(key).split("/");
    const area = hasManifest && ["specs", "app", "work"].includes(first) ? normalizeViewKey(manifest[first]) : first;
    return [area, ...rest].filter(Boolean).join("/");
  };
  const builtInViews = Object.fromEntries(
    Object.entries(builtIn.views || {})
      .filter(([, rel]) => typeof rel === "string" && rel.trim())
      .map(([label, rel]) => [areaKey(label), path.resolve(workbenchRoot, rel as string)]),
  );
  const configuredViews = FolderViews.ownOf(configured);

  // MDE's own documentation (mde/docs), shown in every project's tree as "MDE Docs": the
  // checkout's live folder when running from a source checkout (beside mde/method), else the
  // package's snapshot of it. Only when the Workbench may read it (inside the repository or the
  // project), and not when the project is MDE itself, whose own Docs section already shows it.
  const mdeDocsDir = fs.existsSync(path.resolve(packageRoot, "..", "method", "bootstrap.md"))
    ? path.resolve(packageRoot, "..", "docs") : path.join(knowledgeRoot, "docs");
  const ownDocsDir = path.join(appConfigDir, "docs");
  const mdeDocs = fs.existsSync(mdeDocsDir) && isWithin([root, appConfigDir], mdeDocsDir) && path.resolve(mdeDocsDir) !== path.resolve(ownDocsDir)
    ? { "MDE Docs": path.relative(appConfigDir, mdeDocsDir).split(path.sep).join("/") } : {};

  const area = (base: string, child: string) => path.join(base, child);
  const appConfig = {
    ...configured,
    Application: { name: path.basename(appConfigDir), ...configured.Application, specs: {
      entities: area(manifest.specs, "requirements/entities"), useCases: area(manifest.specs, "requirements/use-cases"),
      pages: area(manifest.specs, "design/pages"), roles: area(manifest.specs, "requirements/roles"),
      architecture: area(manifest.specs, "architecture/overview.md"), features: area(manifest.method, "optional-features/catalog.json"),
      data: area(manifest.app, "data/data.json"), seed: area(manifest.app, "data/seed.json"),
      notes: area(manifest.work, "notes/annotations.jsonl"), ...configured.Application?.specs,
    } },
    // No real manifest: Specs/App/Work/Method would all resolve to "." (the folder itself, see
    // the synthesized manifest above), which would render four identical, redundant tree
    // sections — one plain "Files" section over the whole folder instead.
    // Docs (e.g. docs/diagrams/, which holds the rendered diagram views) appears when it exists;
    // Evidence when the manifest declares it or the folder exists.
    navigation: configured.navigation || (hasManifest
      ? {
          Specs: manifest.specs,
          ...(fs.existsSync(path.join(appConfigDir, "docs")) ? { Docs: "./docs" } : {}),
          App: manifest.app,
          Work: manifest.work,
          ...(typeof manifest.evidence === "string" && manifest.evidence.trim()
            ? { Evidence: manifest.evidence }
            : fs.existsSync(path.join(appConfigDir, "evidence")) ? { Evidence: "./evidence" } : {}),
          Method: manifest.method,
          ...mdeDocs,
        }
      : { Files: ".", ...mdeDocs }),
    views: { ...builtInViews, ...configuredViews },
  };
  const specs = appConfig.Application?.specs || {};

  // Application.ai_agent: { mode: "demo"|"live", access: "none"|"app only"|"full" } — mode
  // "demo" answers with the constructed prompt instead of actually calling a CLI; access
  // "none" disables AI entirely (503). The CLI always runs in this app's own directory; "app
  // only" additionally tells the agent to stay inside it, "full" (default) lets it look beyond.
  // The Workbench's plugins, from its own configuration (workbench-config.ts: workbench.config.json,
  // or the `site` preset), the same for every project it serves:
  //   changedFiles: false -> no file watching: no changed-files list, no live refresh
  //   edit: false         -> read-only: no edit icon, and the server refuses every write but
  //                          annotations, notes, reviews, and AI Assist
  //   aiAssist: "demo"    -> AI Assist answers with the prompt it would send, calling no AI;
  //             "off"     -> no AI Assist
  //   logs: false         -> no log files (the runtime logs to the console instead)
  const workbenchConfig = (cliArgs.workbenchConfig as WorkbenchConfig | undefined) ?? loadWorkbenchConfig(cliArgs);
  const plugins = workbenchConfig.plugins;
  const site = workbenchConfig.site;
  const aiAgentConfig: import("../services/AIService.ts").AiAgentConfig = {
    mode: plugins.aiAssist === "demo" || appConfig.Application?.ai_agent?.mode === "demo" ? "demo" : "live",
    access: plugins.aiAssist === "off" ? "none" : ["none", "app only", "full"].includes(appConfig.Application?.ai_agent?.access) ? appConfig.Application.ai_agent.access : "full",
  };
  // Application.{specMode,dataMode,designEditorMode}: three independent booleans, each
  // defaulting to true —
  //   specMode         -> the Edit (pencil) and Annotate buttons on a definition/spec document
  //   dataMode         -> the [Live] button and the Details/System right-panel tabs
  //   designEditorMode -> the entity/use-case schema DESIGNER being reachable at all
  // (a read-only site keeps Annotate, so it turns `edit` off, not specMode, and closes the designer).
  const uiModes = {
    specMode: appConfig.Application?.specMode !== false,
    dataMode: appConfig.Application?.dataMode !== false,
    designEditorMode: !site && appConfig.Application?.designEditorMode !== false,
    // A read-only clone opened from GitHub (GitHubWorkspace.ts) is read-only whatever the plugin says.
    edit: plugins.edit && !GitHubCloner.isReadOnly(appConfigDir),
    watch: plugins.changedFiles,
    logs: plugins.logs,
    // Content search (ContentSearch.ts): "memory", "disk" or "off".
    searchIndex: plugins.searchIndex,
    aiAssist: aiAgentConfig.access === "none" ? "off" : aiAgentConfig.mode,
    site,
  };

  const resolveAppPath = (value: string | undefined) => (value ? path.resolve(appConfigDir, value) : undefined) as string;
  const requirementsDir = resolveAppPath(area(manifest.specs, "requirements"));
  // Where the entities and use cases are is the runtime's to know (@ai-mde/runtime/meta:
  // specFolders); the Workbench passes on only folders workbench.json configures in its place
  // (null: the runtime's).
  const entityDirs = configured.Application?.specs?.entities ? resolveSliceDirs(resolveAppPath, specs.entities) : null;
  const useCaseDirs = configured.Application?.specs?.useCases ? resolveSliceDirs(resolveAppPath, specs.useCases) : null;
  const pageDirs = resolveSliceDirs(resolveAppPath, specs.pages);
  // A brand-new app may have only workbench.json: missing folders/files mean "nothing authored yet",
  // never a startup failure. Report what's missing and continue with empty knowledge; files are
  // created on first save. Unset paths fall back to the conventional locations.
  const warnings: string[] = [];
  const warn = (message: string) => { warnings.push(message); console.warn(`[workbench] ${message}`); };
  const withDefault = (key: string, fallback: string) => {
    if (specs[key]) return resolveAppPath(specs[key]);
    warn(`Application.specs.${key} is not set in workbench.json; using ${fallback}`);
    return resolveAppPath(fallback);
  };
  const seedFile = withDefault("seed", "data/seed.json");
  const dataFile = withDefault("data", "data/data.json");
  const notesFile = withDefault("notes", "work/notes/annotations.jsonl");
  const architectureFile = resolveAppPath(specs.architecture) || path.join(appConfigDir, "architecture.json");
  // specs.roles may point at a single roles.json OR a directory of one file per role
  // (loadRoles handles both) — resolveAppPath doesn't care which.
  const rolesFile = resolveAppPath(specs.roles) || path.join(appConfigDir, "roles.json");
  const diagramFile = resolveAppPath(specs.diagram) || path.join(appConfigDir, "diagram.json");
  const layoutFile = resolveAppPath(specs.layout) || path.join(appConfigDir, "layout.json");
  const entityViewsFile = resolveAppPath(specs.entityViews) || path.join(appConfigDir, "entity-views.json");
  // The optional Feature catalog (metamodel/shared/feature.md): the application's Method copy, else the one these tools ship.
  const featureCatalogFile = [resolveAppPath(specs.features), path.join(knowledgeRoot, "method/optional-features/catalog.json")].find((f) => f && fs.existsSync(f)) || path.join(knowledgeRoot, "method/optional-features/catalog.json");
  // No log file when logs are off: "" sends the runtime's log lines to the console (logging.js).
  const accessLogFile = uiModes.logs ? resolveAppPath(specs.accessLog) || path.join(appConfigDir, "logs/workbench.log") : "";

  // The access log is appended on every request, so its folder must exist.
  if (accessLogFile) fs.mkdirSync(path.dirname(accessLogFile), { recursive: true });
  // The runtime always keeps a log of its own, beside the application's data (app/logs/runtime.log),
  // whether or not the Workbench's logs are on: every request, operation, and refusal an application
  // makes of the runtime, for the application's evidence and for whoever runs it. Its lines go there
  // alone; the Workbench's access log keeps the Workbench's own.
  const runtimeLogFile = path.join(path.dirname(dataFile), "..", "logs", "runtime.log");
  fs.mkdirSync(path.dirname(runtimeLogFile), { recursive: true });
  // Configured paths that don't exist are reported (a folder not created yet, or a typo) — the
  // Workbench still starts and simply shows nothing there.
  const configuredPaths: [string, string][] = [];
  const collectPaths = (value: unknown, label: string) => {
    if (typeof value === "string") configuredPaths.push([label, value]);
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) collectPaths(v, `${label} > ${k}`);
  };
  collectPaths(appConfig.navigation, "navigation");
  collectPaths(appConfig.views, "views");
  if (configured.Application?.specs?.features) configuredPaths.push(["specs > features", specs.features]);
  if (specs.architecture) configuredPaths.push(["specs > architecture", specs.architecture]);
  const missing = configuredPaths.filter(([, value]) => !value.includes("*") && !fs.existsSync(path.resolve(appConfigDir, value)));
  if (missing.length) warn(`workbench.json paths not found (not created yet, or a typo):\n${missing.map(([label, value]) => `    ${label}: ${value}`).join("\n")}`);

  // Page-anchored annotations — a different concept from notes.jsonl's entity/use-case-targeted
  // notes (an element-anchored comment on a rendered page), so it gets its own sibling file. Both
  // notes.jsonl's OWN content (loadNotes) and page-annotations.jsonl's content stay here in core
  // (not the runtime plugin): they're Workbench-authored review/annotation state, not application
  // knowledge the Dynamic API executes — a Workbench built WITHOUT the runtime plugin still wants
  // annotations to work.
  const pageAnnotationsFile = path.join(path.dirname(notesFile), "page-annotations.jsonl");
  const annotationScreenshotsDir = resolveAppPath(specs.annotationScreenshots) || path.join(appConfigDir, "work", "notes");
  let pageAnnotations = fs.existsSync(pageAnnotationsFile)
    ? fs.readFileSync(pageAnnotationsFile, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line))
    : [];
  const savePageAnnotations = () => {
    fs.mkdirSync(path.dirname(pageAnnotationsFile), { recursive: true });
    fs.writeFileSync(pageAnnotationsFile, pageAnnotations.map((a) => JSON.stringify(a)).join("\n") + (pageAnnotations.length ? "\n" : ""));
  };

  return {
    root, appConfigDir, appConfigPath, packageInfo, instanceId, startupNumber, workbenchMode,
    // The runtime's settings for this project: its own .env over the Workbench's environment.
    runtimeEnvironment: runtimeEnvironmentOf(appConfigDir),
    aiAgentConfig, uiModes, hasManifest,
    // Which plugin families are on (workbench.config.json's "families"; families.ts).
    families: workbenchConfig.families,
    notesFile, entityViewsFile, pageAnnotationsFile, architectureFile, rolesFile, diagramFile, layoutFile, accessLogFile, runtimeLogFile, dataFile, seedFile,
    pageAnnotations, savePageAnnotations, annotationScreenshotsDir,
    navigation: appConfig.navigation || {},
    // The places navigation.yaml names with @ (services/navigation/NavigationModel.ts): the areas
    // mde.json names, and MDE's own documentation when this project may read it. Project-relative.
    areas: {
      specs: hasManifest ? manifest.specs : ".", app: hasManifest ? manifest.app : ".", work: hasManifest ? manifest.work : ".", method: hasManifest ? manifest.method : ".",
      evidence: typeof manifest.evidence === "string" && manifest.evidence.trim() ? manifest.evidence : "./evidence",
      ...(mdeDocs["MDE Docs"] ? { "mde-docs": mdeDocs["MDE Docs"] } : {}),
    } as Record<string, string>,
    // workbench.json writes its own "navigation": the tree is that, until a navigation.yaml is written.
    customNavigation: Boolean(configured.navigation),
    // Folder names the navigation tree and search never descend into, in addition to what the
    // project's git ignores: the built-in workbench.json's "exclude" plus the project's own.
    exclude: [...new Set([...(builtIn.exclude || []), ...(configured.exclude || [])].filter((name: unknown) => typeof name === "string" && name.trim()))] as string[],
    // {folder path (e.g. "specs/requirements"): project-relative markdown path} — clicking a
    // tree folder whose own path matches opens this file instead of (well, in addition to)
    // toggling collapse. Keyed by path, not by whatever label navigation.json happens to display
    // that folder under, so the match holds regardless of a project's own nav casing/nesting/synonyms.
    views: appConfig.views || {},
    // The Workbench's own folder views (absolute pages), under the project's own: the Settings page
    // shows both, and saving the project's own rebuilds views from them (folder-views.ts).
    builtInViews,
    // Config-declared files that have their own live editor tool, keyed by absolute path.
    toolFiles: { [diagramFile]: "erd", [layoutFile]: "layout", [rolesFile]: "roles" } as Record<string, string>,
    // Port/host fallbacks read once at startup (main.ts's --port/--host CLI flags and
    // PORT/HOST env vars still win over these).
    appPort: appConfig.port as number | undefined,
    appHost: appConfig.host as string | undefined,
    // Kept on core ctx for the runtime plugin's own build() to consume (resolving its own
    // entities/use-cases/pages slice dirs, feature catalog, persistence, seed) without core
    // needing to know what any of it means.
    entityDirs, useCaseDirs, pageDirs, featureCatalogFile, requirementsDir,
  };
}

export type CoreCtx = Awaited<ReturnType<typeof buildCoreContext>>;

// Project startup resolves configuration and paths only. Runtime loading belongs
// to LazyRuntimePlugin and is never part of building a browsable project.
export async function buildContext(cliArgs: CliArgs, root: string) {
  return buildCoreContext(cliArgs, root);
}
export type Ctx = CoreCtx;
