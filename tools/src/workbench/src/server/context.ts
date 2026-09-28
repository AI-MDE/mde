import { packageRoot, knowledgeRoot, repositoryRoot } from '../../../paths.mjs';
// App-config loading + context assembly — extracted from main.js's top-level script body.
// Resolves workbench.json, loads every knowledge artifact (entities/use-cases/architecture/roles/
// features/pages) and design-time state (notes/diagram/layout/entityViews/pageAnnotations),
// and assembles the single `ctx` object every service in src/services/ is constructed from.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadArchitecture, loadRoles, validateArchitecture, loadFeatureCatalog, featuresFor,
  loadEntities, loadUseCases,
  loadNotes, saveNotes as saveNotesFile,
  loadDiagram, saveDiagram as saveDiagramFile,
  loadLayout, saveLayout as saveLayoutFile, loadEntityViews, saveEntityViews as saveEntityViewsFile,
  PageStore,
} from "../../../runtime/meta-model.ts";
import { MemoryStore, PostgresStore, loadSeed, persistenceMode } from "../../../runtime/repository.ts";
import { EntityDesignService } from "../entity-design.ts";

export interface CliArgs { app?: string; project?: string; port?: string; host?: string; [key: string]: unknown; }

export function parseCliArgs(argv: string[]): CliArgs {
  return Object.fromEntries(
    argv.filter((arg) => arg.startsWith("--"))
      .map((arg) => { const eq = arg.indexOf("="); return eq === -1 ? [arg.slice(2), true] : [arg.slice(2, eq), arg.slice(eq + 1)]; }),
  );
}

// Where workbench.json is, or would be, for this invocation — shared by main.ts (to decide whether to
// boot the real app or the setup wizard) and buildContext() below (once it's known to exist).
// --project points at the application FOLDER (workbench.json's own directory) rather than the file
// itself — the natural thing to pass when the folder might not have an workbench.json yet at all
// (the wizard's own use case); --app (or MDE_APP) keeps pointing at workbench.json directly, as
// before. --app wins when both are given.
export function resolveAppConfigPath(cliArgs: CliArgs, root: string): string {
  if (cliArgs.app) return path.resolve(root, cliArgs.app);
  if (process.env.MDE_APP) return path.resolve(root, process.env.MDE_APP);
  if (cliArgs.project) return path.resolve(root, cliArgs.project as string, "mde.json");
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
// slices are actually created.
function resolveSliceDirs(resolveAppPath: (v: string) => string, pattern: string | undefined): string[] {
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

// Merge entities/use-cases across every resolved slice directory into one combined Map, each
// still carrying sourceFiles (and, for entities, appClasses) so downstream code that writes
// back to an artifact's own file keeps working unmodified. A duplicate name across two slices
// throws rather than silently letting the later slice win, since that's a real authoring
// conflict, not something to guess at.
async function loadEntitiesAcrossSlices(directories: string[]) {
  const merged = new Map() as any; merged.sourceFiles = new Map(); merged.appClasses = new Map();
  for (const directory of directories) {
    const loaded = await loadEntities(directory);
    for (const [name, entity] of loaded) {
      if (merged.has(name)) throw new Error(`Entity "${name}" is declared in more than one slice (also found under ${directory})`);
      merged.set(name, entity);
      merged.sourceFiles.set(name, loaded.sourceFiles.get(name));
      if (loaded.appClasses.has(name)) merged.appClasses.set(name, loaded.appClasses.get(name));
    }
  }
  return merged;
}
function loadUseCasesAcrossSlices(directories: string[]) {
  const merged = new Map() as any; merged.sourceFiles = new Map();
  for (const directory of directories) {
    const loaded = loadUseCases(directory);
    for (const [name, useCase] of loaded) {
      if (merged.has(name)) throw new Error(`Use case "${name}" is declared in more than one slice (also found under ${directory})`);
      merged.set(name, useCase);
      merged.sourceFiles.set(name, loaded.sourceFiles.get(name));
    }
  }
  return merged;
}

export async function buildContext(cliArgs: CliArgs, root: string) {
  const packageInfo = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"));
  const instanceId = crypto.randomUUID();
  const startupCounterFile = path.resolve(root, process.env.MDE_STARTUP_COUNTER_FILE || ".server-version");
  const startupNumber = nextStartupNumber(startupCounterFile);
  const persistence = persistenceMode();

  // Every app has its own workbench.json declaring where its knowledge lives, relative to that
  // config file — this is the app's single entry point, so running a second app is "point at
  // its workbench.json", not "set a dozen env vars".
  const manifestPath = resolveAppConfigPath(cliArgs, root);
  const appConfigDir = path.dirname(manifestPath);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (manifest.type !== "mde" || ["specs", "app", "work", "method"].some(key => typeof manifest[key] !== "string" || !manifest[key].trim())) throw new Error("Expected an mde.json manifest with Specs, App, Work, and Method paths");
  const appConfigPath = path.resolve(appConfigDir, manifest.app, "workbench.json");
  const configured = fs.existsSync(appConfigPath) ? JSON.parse(fs.readFileSync(appConfigPath, "utf8")) : {};
  const area = (base: string, child: string) => path.join(base, child);
  const appConfig = {
    ...configured,
    Application: { name: path.basename(appConfigDir), ...configured.Application, specs: {
      entities: area(manifest.specs, "requirements/entities"), useCases: area(manifest.specs, "requirements/use-cases"),
      pages: area(manifest.specs, "design/pages"), roles: area(manifest.specs, "requirements/roles"),
      architecture: area(manifest.specs, "architecture/overview.md"), features: area(manifest.method, "metamodel/features.json"),
      data: area(manifest.app, "data/data.json"), seed: area(manifest.app, "data/seed.json"),
      notes: area(manifest.work, "notes/annotations.jsonl"), ...configured.Application?.specs,
    } },
    navigation: configured.navigation || { Specs: manifest.specs, App: manifest.app, Work: manifest.work, Method: manifest.method },
  };
  const specs = appConfig.Application?.specs || {};

  // Application.ai_agent: { mode: "demo"|"live", access: "none"|"app only"|"full" } — mode
  // "demo" answers with the constructed prompt instead of actually calling a CLI; access
  // "none" disables AI entirely (503). The CLI always runs in this app's own directory; "app
  // only" additionally tells the agent to stay inside it, "full" (default) lets it look beyond.
  const aiAgentConfig = {
    mode: appConfig.Application?.ai_agent?.mode === "demo" ? "demo" : "live",
    access: ["none", "app only", "full"].includes(appConfig.Application?.ai_agent?.access) ? appConfig.Application.ai_agent.access : "full",
  };
  // Application.{specMode,dataMode,designEditorMode}: three independent booleans, each
  // defaulting to true —
  //   specMode         -> the Edit (pencil) and Annotate buttons on a definition/spec document
  //   dataMode         -> the [Live] button and the Details/System right-panel tabs
  //   designEditorMode -> the entity/use-case schema DESIGNER being reachable at all
  const uiModes = {
    specMode: appConfig.Application?.specMode !== false,
    dataMode: appConfig.Application?.dataMode !== false,
    designEditorMode: appConfig.Application?.designEditorMode !== false,
  };

  const resolveAppPath = (value: string | undefined) => (value ? path.resolve(appConfigDir, value) : undefined) as string;
  const knowledgeDirs = resolveSliceDirs(resolveAppPath, specs.entities);
  const useCaseDirs = resolveSliceDirs(resolveAppPath, specs.useCases);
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
  const featureCatalogFile = resolveAppPath(specs.features) || path.join(knowledgeRoot, "method/metamodel/features.json");
  const accessLogFile = resolveAppPath(specs.accessLog) || path.join(appConfigDir, "logs/workbench.log");

  if (!specs.entities) warn("Application.specs.entities is not set in workbench.json; the application has no entities yet");
  else if (!knowledgeDirs.length) warn(`Entities folder not found (${specs.entities}); the application has no entities yet`);
  // The access log is appended on every request, so its folder must exist.
  fs.mkdirSync(path.dirname(accessLogFile), { recursive: true });
  // Configured paths that don't exist are reported (a folder not created yet, or a typo) — the
  // Workbench still starts and simply shows nothing there.
  const configuredPaths: [string, string][] = [];
  const collectPaths = (value: unknown, label: string) => {
    if (typeof value === "string") configuredPaths.push([label, value]);
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) collectPaths(v, `${label} > ${k}`);
  };
  collectPaths(appConfig.navigation, "navigation");
  collectPaths(appConfig.views, "views");
  if (specs.features) configuredPaths.push(["specs > features", specs.features]);
  if (specs.architecture) configuredPaths.push(["specs > architecture", specs.architecture]);
  const missing = configuredPaths.filter(([, value]) => !value.includes("*") && !fs.existsSync(path.resolve(appConfigDir, value)));
  if (missing.length) warn(`workbench.json paths not found (not created yet, or a typo):\n${missing.map(([label, value]) => `    ${label}: ${value}`).join("\n")}`);
  if (!fs.existsSync(notesFile)) console.log(`Notes file not found yet (${notesFile}); it is created on the first note`);
  else console.log("Notes file found: " + notesFile);

  let notes = loadNotes(notesFile);
  const saveNotes = () => saveNotesFile(notesFile, notes);

  // Page-anchored annotations — a different concept from notes.jsonl's entity/use-case-targeted
  // notes above (an element-anchored comment on a rendered page), so it gets its own sibling file.
  const pageAnnotationsFile = path.join(path.dirname(notesFile), "page-annotations.jsonl");
  const annotationScreenshotsDir = resolveAppPath(specs.annotationScreenshots) || path.join(appConfigDir, "work", "notes");
  let pageAnnotations = fs.existsSync(pageAnnotationsFile)
    ? fs.readFileSync(pageAnnotationsFile, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line))
    : [];
  const savePageAnnotations = () => {
    fs.mkdirSync(path.dirname(pageAnnotationsFile), { recursive: true });
    fs.writeFileSync(pageAnnotationsFile, pageAnnotations.map((a) => JSON.stringify(a)).join("\n") + (pageAnnotations.length ? "\n" : ""));
  };

  let diagram = loadDiagram(diagramFile);
  const saveDiagram = () => saveDiagramFile(diagramFile, diagram);
  let applicationLayout = loadLayout(layoutFile);
  const saveLayout = () => saveLayoutFile(layoutFile, applicationLayout);
  let entityViews = loadEntityViews(entityViewsFile);
  const saveEntityViews = () => saveEntityViewsFile(entityViewsFile, entityViews);
  const featureCatalog = loadFeatureCatalog(featureCatalogFile);
  const entityFeatures = featuresFor(featureCatalog, "entity");

  const entities = await loadEntitiesAcrossSlices(knowledgeDirs);
  const useCases = loadUseCasesAcrossSlices(useCaseDirs);
  let architecture = loadArchitecture(architectureFile);
  let roles = loadRoles(rolesFile);
  let architectureFindings = validateArchitecture(architecture, entities, useCases) as { status: string; subject: string; message: string }[];
  const architectureFailures = architectureFindings.filter((x) => x.status === "Fail");
  if (architectureFailures.length) throw new Error("Architecture validation failed: " + architectureFailures.map((x) => x.subject + ": " + x.message).join("; "));

  const store = persistence === "postgres"
    ? await PostgresStore.connect(entities, { connectionString: process.env.DATABASE_URL })
    : new MemoryStore(entities);
  const saveData = () => {
    if (persistence !== "json") return;
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify(store.snapshot(), null, 2));
  };
  if (persistence === "json") {
    if (fs.existsSync(dataFile)) store.hydrate(JSON.parse(fs.readFileSync(dataFile, "utf8")));
    // First run: start from the seed when there is one. With neither file (a new app), start
    // empty and let the first data change create the data file — startup writes nothing.
    else if (fs.existsSync(seedFile)) { loadSeed(store, seedFile); saveData(); }
  }
  console.log(`Persistence: ${persistence}${persistence === "json" ? ` (${dataFile})` : ""}`);

  function entityFromPath(segment: string): string | undefined {
    if (!segment) return undefined;
    const wanted = decodeURIComponent(segment).toLowerCase();
    return [...entities.keys()].find((name: string) => name.toLowerCase() === wanted || `${name.toLowerCase()}s` === wanted);
  }
  function modelObject() { return Object.fromEntries(entities); }

  const entityDesign = new EntityDesignService({ entities, useCases, architecture: () => architecture, roles: () => roles, entityFeatures });
  const pages = new PageStore({ pagesDirectories: pageDirs, entities, getArchitecture: () => architecture });

  return {
    root, appConfigDir, appConfigPath, packageInfo, instanceId, startupNumber, persistence, dataFile, architectureFile, rolesFile, accessLogFile,
    aiAgentConfig, uiModes,
    notesFile, entityViewsFile, pageAnnotationsFile,
    entities, useCases, entityDesign, pages, store, entityFeatures, featureCatalog,
    entityFromPath, modelObject, saveData,
    architecture, roles, architectureFindings,
    notes, saveNotes, diagram, saveDiagram, diagramFile, applicationLayout, saveLayout, layoutFile, entityViews, saveEntityViews,
    pageAnnotations, savePageAnnotations, annotationScreenshotsDir,
    navigation: appConfig.navigation || {},
    // {tree node label: project-relative markdown path} — clicking a matching folder in the
    // tree opens this file instead of (well, in addition to) toggling collapse.
    views: appConfig.views || {},
    // Config-declared files that have their own live editor tool, keyed by absolute path.
    toolFiles: { [diagramFile]: "erd", [layoutFile]: "layout", [rolesFile]: "roles" } as Record<string, string>,
    // Port/host fallbacks read once at startup (main.ts's --port/--host CLI flags and
    // PORT/HOST env vars still win over these).
    appPort: appConfig.port as number | undefined,
    appHost: appConfig.host as string | undefined,
  };
}

export type Ctx = Awaited<ReturnType<typeof buildContext>>;
