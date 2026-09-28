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
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Ctx } from "./context.ts";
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
  requires: ["appConfigDir", "root", "entities", "useCases", "pages", "navigation", "views", "featureCatalog", "rolesFile", "toolFiles", "accessLogFile", "dataFile", "notesFile", "pageAnnotationsFile", "architectureFile", "diagramFile", "layoutFile", "entityViewsFile", "appConfigPath", "packageInfo", "startupNumber", "instanceId", "uiModes"] as const,
} as const;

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
