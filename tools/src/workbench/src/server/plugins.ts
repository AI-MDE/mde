// Plugin contracts: a single, central place declaring what each Workbench feature group depends
// on from Ctx, AND how to build it — the "separation of dependency" groundwork for a future
// build-time packaging partition (ship a stripped edition, e.g. a read-only navigator/viewer with
// no AI/Annotations/Design/Diagram/git/history/Review — see the multi-project design discussion's
// Plan B). Each optional group is a self-contained unit: its own `requires` (the Ctx fields it
// may touch, enforced via `pick`) and its own `build(ctx)` (constructs its service(s) and returns
// the one dispatcher function that answers its routes). dispatch.ts imports and composes ALL of
// them, always — there is no edition selection yet; that partition (deciding which groups a given
// build ships) is a later step, not part of this pass.
//
// Deliberately NOT app.json-driven and NOT per-project: which groups exist and what each one
// needs is fixed in code (a build/packaging decision), matching this session's own conclusion
// that plugin activation must not depend on application config.
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Ctx, CoreCtx } from "./context.ts";
import { resolveSliceDirs } from "./context.ts";
import { Annotations } from "../services/Annotations.ts";
import { PageAnnotationsService } from "../services/PageAnnotationsService.ts";
import { ArchitectureService } from "../services/ArchitectureService.ts";
import { RolesService } from "../services/RolesService.ts";
import { DesignService } from "../services/DesignService.ts";
import { DiagramService } from "../services/DiagramService.ts";
import { PagesService } from "../services/PagesService.ts";
import { AIService } from "../services/AIService.ts";
import { ReviewsService } from "../services/ReviewsService.ts";
import { VcsService } from "../services/VcsService.ts";
import { handleDesignRoutes } from "../routes/design.ts";
import { handleAnnotationRoutes } from "../routes/annotations.ts";
import { handleAiRoutes } from "../routes/ai.ts";
import { handlePagesRoutes } from "../routes/pages.ts";
import { handleMiscRoutes } from "../routes/misc.ts";
import { handleReviewsRoutes } from "../routes/reviews.ts";
import {
  loadArchitecture, loadRoles, validateArchitecture, loadFeatureCatalog, featuresFor,
  loadEntities, loadUseCases,
  loadDiagram, saveDiagram as saveDiagramFile,
  loadLayout, saveLayout as saveLayoutFile, loadEntityViews, saveEntityViews as saveEntityViewsFile,
  loadNotes, saveNotes as saveNotesFile,
  PageStore,
} from "../../../runtime/meta-model.ts";
import { MemoryStore, PostgresStore, loadSeed, persistenceMode } from "../../../runtime/repository.ts";
import { EntityDesignService } from "../entity-design.ts";
import { handleVcsRoutes } from "../routes/vcs.ts";

type Dispatcher = (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<boolean>;

// The core group's own contract lives here too, for symmetry, even though core is never excluded
// by a future partition — every edition ships it. Naming it explicitly still documents "this is
// the floor every other group is layered on," which is worth having in one place. Core's own
// construction (Files/FileService/NavigationService/ConceptService/LiveReloadService) stays in
// dispatch.ts rather than gaining a build() here — those four are wired directly into
// handleDesignRequest's own hot path (static asset serving, the SSE endpoint) rather than being
// one more entry in the optional-group dispatch chain, so they don't fit this file's Dispatcher
// shape.
export const CORE_CONTRACT = {
  name: "core",
  description: "Static UI shell, live-reload, file browsing/navigation, concept listing, app metadata — present in every edition.",
  requires: ["appConfigDir", "root", "entities", "useCases", "pages", "navigation", "views", "featureCatalog", "rolesFile", "toolFiles", "accessLogFile", "dataFile", "notesFile", "pageAnnotationsFile", "architectureFile", "diagramFile", "layoutFile", "entityViewsFile", "appConfigPath", "packageInfo", "startupNumber", "instanceId", "uiModes", "hasManifest"] as const,
} as const;

// Runtime is a plugin like any other (see PLUGIN_CONTRACTS below), but a structurally different
// one: every other plugin only ever CONSUMES ctx fields core already built; runtime PRODUCES the
// fields core/other plugins consume (entities, useCases, store, architecture, roles, pages,
// entityDesign, …) — so it has to run before assertContractsSatisfied/pick can make sense of the
// rest, via its own buildRuntimeContext(core) below, called from context.ts's buildContext()
// directly rather than through buildPluginDispatchers()'s ordinary per-request dispatch chain.
//
// A source-level constant (like ACTIVE_EDITION conceptually would be, if this file had one yet —
// see this file's own top header on why plugin activation must not depend on application/project
// config), not app.json-driven: toggling this is a rebuild, matching how every other "is this
// group in this edition" decision in this file works. When false, buildRuntimeContext() still
// returns SAFE EMPTY defaults for every field it would otherwise produce (empty Maps/arrays, a
// MemoryStore with no entities) rather than omitting them — every existing consumer (Navigation/
// Concept/File/Architecture/Roles/Design/Diagram/Pages Service, the Dynamic API composition in
// project-bundle.ts) keeps working unmodified against an empty model instead of needing new
// null-handling for a field that might not exist at all. The one real behavioral difference is in
// project-bundle.ts: the Dynamic API (generic CRUD /data/*, use-case execution) is only composed
// into the request handler when this is true — a build with it false is a pure static/navigation
// Workbench, no live instance data, no execution, by design (see the multi-project design
// discussion's own "runtime as a plugin" conclusion).
export const RUNTIME_ENABLED = true;

// misc.ts's own appMeta shape (version/ui-modes/app-view) plus Architecture/Roles GET+PATCH —
// built once here since "design" needs the exact same ArchitectureService/RolesService instances
// as misc.ts's GET routes (see the "design" contract's own comment below for why these two
// services aren't split by verb at this stage).
function miscAppMeta(ctx: Ctx) {
  return { uiModes: ctx.uiModes, packageInfo: ctx.packageInfo, startupNumber: ctx.startupNumber, instanceId: ctx.instanceId, appConfigPath: ctx.appConfigPath };
}

export const PLUGIN_CONTRACTS = {
  annotations: {
    name: "annotations",
    description: "Entity/use-case notes (Annotations) and page-anchored review comments (PageAnnotationsService).",
    requires: ["notes", "saveNotes", "appConfigDir", "annotationScreenshotsDir", "pageAnnotations", "savePageAnnotations"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const deps = pick(ctx, PLUGIN_CONTRACTS.annotations.requires);
      const notes = new Annotations(deps);
      const pageAnnotations = new PageAnnotationsService(deps);
      return { dispatch: (req, res, url) => handleAnnotationRoutes(req, res, url, pageAnnotations, notes) };
    },
  },
  design: {
    name: "design",
    description: "Entity/use-case schema designer (DesignService) and Architecture/Roles editing (the PATCH halves of misc.ts).",
    requires: ["uiModes", "entityDesign", "useCases", "entities", "architecture", "architectureFindings", "architectureFile", "rolesFile", "roles"] as const,
    // ArchitectureService/RolesService straddle core (their GET routes, surfaced today through
    // misc.ts alongside genuinely core-only endpoints like /api/version) and design (their PATCH
    // routes) — misc.ts itself is not split by verb here (that would be a real route-level
    // breakup, not dependency separation), so this group's dispatch also answers misc.ts's
    // core-ish GETs. A future edition without "design" would need misc.ts split first; until
    // then, dropping "design" from an edition also drops /api/version et al., which is a known,
    // documented limitation of not having done that split yet — not a silent bug.
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const designDeps = pick(ctx, PLUGIN_CONTRACTS.design.requires);
      const designService = new DesignService(designDeps);
      const architectureDeps = [...CORE_CONTRACT.requires, ...PLUGIN_CONTRACTS.design.requires] as const;
      const architectureService = new ArchitectureService(pick(ctx, architectureDeps));
      const rolesService = new RolesService(pick(ctx, PLUGIN_CONTRACTS.design.requires));
      const appMeta = miscAppMeta(ctx);
      return {
        dispatch: async (req, res, url) => {
          if (await handleMiscRoutes(req, res, url, architectureService, rolesService, appMeta)) return true;
          return handleDesignRoutes(req, res, url, designService);
        },
      };
    },
  },
  diagramPages: {
    name: "diagramPages",
    description: "Saved data-view pages, layout, and the ERD diagram (PagesService, DiagramService).",
    requires: ["applicationLayout", "saveLayout", "entityViews", "saveEntityViews", "pages", "entities", "entityFromPath", "diagram", "saveDiagram"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const deps = pick(ctx, PLUGIN_CONTRACTS.diagramPages.requires);
      const diagramService = new DiagramService(deps);
      const pagesService = new PagesService(deps);
      return { dispatch: (req, res, url) => handlePagesRoutes(req, res, url, pagesService, diagramService) };
    },
  },
  ai: {
    name: "ai",
    description: "AI Assist drawer (AIService) — spawns/streams the configured AI agent CLI.",
    requires: ["aiAgentConfig", "appConfigDir"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const aiService = new AIService(pick(ctx, PLUGIN_CONTRACTS.ai.requires));
      return { dispatch: (req, res, url) => handleAiRoutes(req, res, url, aiService) };
    },
  },
  git: {
    name: "git",
    description: "Git status/diff/package actions (VcsService).",
    requires: ["root", "appConfigDir"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const vcsService = new VcsService(pick(ctx, PLUGIN_CONTRACTS.git.requires));
      return { dispatch: (req, res, url) => handleVcsRoutes(req, res, url, vcsService) };
    },
  },
  history: {
    name: "history",
    description: "Review packages and section-diff history (ReviewsService).",
    requires: ["root", "appConfigDir"] as const,
    build(ctx: Ctx): { dispatch: Dispatcher } {
      const reviewsService = new ReviewsService(pick(ctx, PLUGIN_CONTRACTS.history.requires));
      return { dispatch: (req, res, url) => handleReviewsRoutes(req, res, url, reviewsService) };
    },
  },
} as const;

export type PluginName = keyof typeof PLUGIN_CONTRACTS;

// Dispatch order matches this file's own declaration order above (design/misc, annotations,
// diagramPages, ai, history, git) — the same order dispatch.ts tried these groups in before this
// file existed, preserved exactly since a few routes share a path prefix across groups and
// first-match-wins.
const PLUGIN_ORDER: PluginName[] = ["design", "annotations", "diagramPages", "ai", "history", "git"];

// Picks exactly the fields a contract declares off a real Ctx, so a service built from the
// result provably cannot reach into any field outside its own stated contract — the enforcement
// half of "declare a contract," not just documentation. Extra fields on Ctx (there will always be
// some — Ctx is the union of every group's needs) are simply not copied.
export function pick<T extends Record<string, unknown>, K extends readonly (keyof T)[]>(source: T, keys: K): Pick<T, K[number]> {
  const result = {} as Pick<T, K[number]>;
  for (const key of keys) result[key] = source[key];
  return result;
}

// Merge entities/use-cases across every resolved slice directory into one combined Map, each
// still carrying sourceFiles (and, for entities, appClasses) so downstream code that writes
// back to an artifact's own file keeps working unmodified. A duplicate name across two slices
// throws rather than silently letting the later slice win, since that's a real authoring
// conflict, not something to guess at. Moved here from context.ts along with everything else
// runtime-dependent (see RUNTIME_ENABLED's own comment above).
async function loadEntitiesAcrossSlices(directories: string[]) {
  const { loadEntities } = await import("../../../runtime/meta-model.ts");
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
async function loadUseCasesAcrossSlices(directories: string[]) {
  const { loadUseCases } = await import("../../../runtime/meta-model.ts");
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

function emptyMap(): any { const m = new Map(); m.sourceFiles = new Map(); return m; }

// The runtime plugin's own build step — see RUNTIME_ENABLED's header comment for the full
// rationale. Called once from context.ts's buildContext(), before any other plugin, since every
// other plugin/CORE_CONTRACT consumes what this produces (entities, useCases, store,
// architecture, roles, pages, entityDesign, notes, diagram, layout, entityViews, featureCatalog).
// When RUNTIME_ENABLED is false, every field below is still present on the returned object, just
// empty/inert — an empty Map, a MemoryStore over zero entities, a PageStore with nothing to page
// through — so nothing downstream needs to know or care whether runtime actually ran.
export async function buildRuntimeContext(core: CoreCtx) {
  if (!RUNTIME_ENABLED) {
    const entities = emptyMap(), useCases = emptyMap();
    const { MemoryStore } = await import("../../../runtime/repository.ts");
    const { PageStore } = await import("../../../runtime/meta-model.ts");
    const architecture = { type: "architecture", name: "Architecture", principles: [], constraints: {} };
    // A real, empty PageStore (pagesDirectories: []) rather than a hand-rolled {pages: []} stub —
    // its #load() cleanly returns [] for zero directories, and PagesService.ts calls real methods
    // on it beyond just reading .pages (e.g. .remove(id)) that a plain object stub would need to
    // keep reimplementing in lockstep with PageStore's own interface.
    const pages = new PageStore({ pagesDirectories: [], entities, getArchitecture: () => architecture });
    return {
      entities, useCases, store: new MemoryStore(entities),
      executionEnabled: false,
      architecture, roles: { type: "roles", name: "Roles", actors: [] },
      architectureFindings: [] as { status: string; subject: string; message: string }[],
      notes: [] as unknown[], saveNotes: () => {},
      diagram: { type: "diagram", boxes: [], canvas: {} } as any, saveDiagram: () => {},
      applicationLayout: { type: "layout", name: "standard-detail", root: { id: "root", name: "root" } } as any, saveLayout: () => {},
      entityViews: { defaultView: {} } as any, saveEntityViews: () => {},
      featureCatalog: { type: "feature-catalog", version: "0", description: "", features: [] } as any,
      entityFeatures: [] as unknown[],
      entityFromPath: () => undefined, modelObject: () => ({}), saveData: () => {},
      // A real EntityDesignService instance isn't built without runtime, but DesignService.ts's
      // updateEntity()/updateUseCase() still call .update() directly if that route is ever hit —
      // throw a clear, catchable message (design.ts's own route wrapper already formats a thrown
      // error as {error, violations}) instead of a raw "Cannot read properties of null" TypeError.
      entityDesign: { update: () => { throw new Error("The schema designer is unavailable: this build has no runtime plugin."); } },
      pages,
    };
  }
  const {
    loadArchitecture, loadRoles, validateArchitecture, loadFeatureCatalog, featuresFor,
    loadNotes, saveNotes: saveNotesFile,
    loadDiagram, saveDiagram: saveDiagramFile,
    loadLayout, saveLayout: saveLayoutFile, loadEntityViews, saveEntityViews: saveEntityViewsFile,
    PageStore,
  } = await import("../../../runtime/meta-model.ts");
  const { EntityDesignService } = await import("../entity-design.ts");

  const entities = await loadEntitiesAcrossSlices(core.knowledgeDirs);
  const useCases = await loadUseCasesAcrossSlices(core.useCaseDirs);
  let architecture = loadArchitecture(core.architectureFile);
  let roles = loadRoles(core.rolesFile);
  let architectureFindings = validateArchitecture(architecture, entities, useCases) as { status: string; subject: string; message: string }[];
  const architectureFailures = architectureFindings.filter((x) => x.status === "Fail");
  if (architectureFailures.length) throw new Error("Architecture validation failed: " + architectureFailures.map((x) => x.subject + ": " + x.message).join("; "));

  // Knowledge mode loads and edits Specs without constructing an application store, loading
  // seed data, or opening a database connection. Execution is an explicit second boundary.
  const executionEnabled = RUNTIME_ENABLED && core.workbenchMode === "execution";
  let store: any = null;
  let saveData = () => {};
  if (executionEnabled) {
    const { MemoryStore, PostgresStore, loadSeed, persistenceMode } = await import("../../../runtime/repository.ts");
    const persistence = persistenceMode();
    store = persistence === "postgres"
      ? await PostgresStore.connect(entities, { connectionString: process.env.DATABASE_URL })
      : new MemoryStore(entities);
    saveData = () => {
      if (persistence !== "json") return;
      fs.mkdirSync(path.dirname(core.dataFile), { recursive: true });
      fs.writeFileSync(core.dataFile, JSON.stringify(store.snapshot(), null, 2));
    };
    if (persistence === "json") {
      if (fs.existsSync(core.dataFile)) store.hydrate(JSON.parse(fs.readFileSync(core.dataFile, "utf8")));
      else if (fs.existsSync(core.seedFile)) { loadSeed(store, core.seedFile); saveData(); }
    }
    console.log(`Persistence: ${persistence}${persistence === "json" ? ` (${core.dataFile})` : ""}`);
  }

  let notes = loadNotes(core.notesFile);
  const saveNotes = () => saveNotesFile(core.notesFile, notes);
  let diagram = loadDiagram(core.diagramFile);
  const saveDiagram = () => saveDiagramFile(core.diagramFile, diagram);
  let applicationLayout = loadLayout(core.layoutFile);
  const saveLayout = () => saveLayoutFile(core.layoutFile, applicationLayout);
  let entityViews = loadEntityViews(core.entityViewsFile);
  const saveEntityViews = () => saveEntityViewsFile(core.entityViewsFile, entityViews);
  const featureCatalog = loadFeatureCatalog(core.featureCatalogFile);
  const entityFeatures = featuresFor(featureCatalog, "entity");

  function entityFromPath(segment: string): string | undefined {
    if (!segment) return undefined;
    const wanted = decodeURIComponent(segment).toLowerCase();
    return [...entities.keys()].find((name: string) => name.toLowerCase() === wanted || `${name.toLowerCase()}s` === wanted);
  }
  function modelObject() { return Object.fromEntries(entities); }

  const entityDesign = new EntityDesignService({ entities, useCases, architecture: () => architecture, roles: () => roles, entityFeatures });
  const pages = new PageStore({ pagesDirectories: core.pageDirs, entities, getArchitecture: () => architecture });

  return {
    entities, useCases, entityDesign, pages, store, saveData, entityFeatures, featureCatalog,
    executionEnabled,
    entityFromPath, modelObject, saveData,
    architecture, roles, architectureFindings,
    notes, saveNotes, diagram, saveDiagram, applicationLayout, saveLayout, entityViews, saveEntityViews,
  };
}

// Builds every plugin group, in order, returning their dispatchers ready to try in sequence —
// dispatch.ts's optional-group portion of handleDesignRequest is just "call each of these until
// one returns true." All groups, always; no edition/partition selection at this stage.
export function buildPluginDispatchers(ctx: Ctx): Dispatcher[] {
  return PLUGIN_ORDER.map((name) => PLUGIN_CONTRACTS[name].build(ctx).dispatch);
}

// Startup sanity check (called once from dispatch.ts): every field a contract claims to require
// actually exists on the real Ctx shape. Catches a contract going stale (a Ctx field renamed/
// removed without updating plugins.ts) at the same place every other startup validation already
// runs, rather than surfacing as a confusing runtime "undefined is not a function" deep inside a
// service once that group's route is finally hit.
export function assertContractsSatisfied(ctx: Ctx): void {
  const missing: string[] = [];
  const checkContract = (name: string, requires: readonly string[]) => {
    for (const key of requires) if (!(key in ctx)) missing.push(`${name}.${key}`);
  };
  checkContract(CORE_CONTRACT.name, CORE_CONTRACT.requires);
  for (const contract of Object.values(PLUGIN_CONTRACTS)) checkContract(contract.name, contract.requires);
  if (missing.length) throw new Error(`Plugin contract(s) reference Ctx fields that don't exist: ${missing.join(", ")} — see server/plugins.ts`);
}
