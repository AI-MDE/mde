// Composition root for every design-time/editing endpoint — replaces routes.js's single
// 900-line if/else chain with one service per responsibility (src/services/*) and one route
// module per group of related endpoints (src/routes/*), each still a flat dispatcher matching
// its own group's paths, same shape runtime's own createRoutes expects (an (req,res) handler
// returning true once it wrote a response, so the caller falls through otherwise).
//
// Core (this file) vs. plugin families (families.json): Files/FileService/NavigationService/
// ConceptService/LiveReloadService are the core and are wired directly here. This file imports
// only core routes. The plugin families' server halves that need no model (AI Assist, review and
// change management, the running application, page annotations) are built and dispatched through
// family-plugins/index.ts; the model-aware ones (design, diagram pages, annotations with notes)
// through plugins.ts's runtime contracts. test/plugin-boundary.test.js holds the boundary.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Ctx } from "./context.ts";
import { CORE_CONTRACT, pick } from "./contracts.ts";
import { readTypeMetadata } from "../services/TypeMetadata.ts";
import { FamilyServerPlugins } from "./family-plugins/index.ts";
import { ServerExtensions } from "../core/server/extensions/ServerExtensions.ts";
import { send } from "./http.ts";
import { Files } from "../services/Files.ts";
import { FileService } from "../services/FileService.ts";
import { NavigationService, gitIgnoredFolders } from "../services/NavigationService.ts";
import { ContentSearch } from "../services/ContentSearch.ts";
import { FolderViews } from "./folder-views.ts";
import { NavigationModel } from "../services/navigation/NavigationModel.ts";
import { workbenchRoot } from "../../../paths.mjs";
import { ConceptService } from "../services/ConceptService.ts";
import { ProjectIndex } from "../services/ProjectIndex.ts";
import { LiveReloadService } from "../services/LiveReloadService.ts";
import { sendError } from "./http.ts";
import { handleFileRoutes } from "../routes/files.ts";
import { handleNavigationRoutes } from "../routes/navigation.ts";
import { servePageView } from "../routes/page-view.ts";

export function createDesignRoutes(ctx: Ctx) {
  const packageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const publicDirectory = path.join(packageDirectory, "public", "workbench");
  const appTestFile = path.join(ctx.appConfigDir, "connectivity-test.html");

  // Core: always present, in every edition. Built from CORE_CONTRACT's own field list rather than
  // the whole ctx, so it's provable (not just documented) that core has no reach into any
  // optional group's state.
  const core = pick(ctx, CORE_CONTRACT.requires);
  const files = new Files({ publicDirectory, appTestFile, projectRoot: ctx.appConfigDir });
  const conceptScanner = new ProjectIndex({ appConfigDir: ctx.appConfigDir });
  const fileService = new FileService(core, conceptScanner);
  const sourceEntries = (type: string) => {
    const entries = conceptScanner.scan([type]).get(type) || [];
    return Object.assign(new Map(entries.map(entry => [entry.name, entry])), {
      sourceFiles: new Map(entries.map(entry => [entry.name, path.join(ctx.appConfigDir, entry.path)])),
    });
  };
  // The left panel's navigation file (navigation.yaml): it draws the tree, and Settings edits it.
  const navigationModel = new NavigationModel({ appConfigDir: ctx.appConfigDir, workbenchRoot, mdeProject: ctx.hasManifest, areas: ctx.areas, customNavigation: ctx.customNavigation, uiModes: ctx.uiModes });
  let typeIcons: Map<string, string> | undefined;
  let typeDescriptions: Map<string, string> | undefined;
  const navigationService = new NavigationService({ ...core,
    get navigation() { return ctx.navigation; },
    // Folder views change while running (the Settings page, or workbench.json edited): read fresh.
    get views() { return ctx.views; },
    navigationModel,
    get entities() { return sourceEntries("entity"); }, get useCases() { return sourceEntries("use-case"); },
    get pages() { return { pages: [...sourceEntries("page").values()].map(entry => ({ id: entry.id || entry.name, title: entry.name })) }; },
    get roles() { const entries = sourceEntries("role"); return entries.size ? { actors: [...entries.keys()], sourceFiles: entries.sourceFiles } : undefined; },
    concepts: () => new Map([...conceptScanner.scan().values()].flat().map((entry) => [entry.path, { type: entry.type, name: entry.name, description: entry.description }])),
    // The Meta-model's type icons are read once: they do not change while the Workbench runs.
    typeIcons: () => (typeIcons ??= new Map([...readTypeMetadata()].filter(([, meta]) => meta.icon).map(([type, meta]) => [type, meta.icon]))),
    typeDescriptions: () => (typeDescriptions ??= new Map([...readTypeMetadata()].filter(([, meta]) => meta.description).map(([type, meta]) => [type, meta.description]))),
  });
  const conceptService = new ConceptService(conceptScanner);
  // The project's folder views, shown and saved by the Settings page (folder-views.ts).
  const folderViews = new FolderViews(ctx);
  const liveReload = new LiveReloadService();
  // Content search (ContentSearch.ts): the navigation's folders, skipping what the tree skips,
  // built in the background from now on and kept current by the watcher below.
  const contentSearch = new ContentSearch({
    mode: ctx.uiModes.searchIndex,
    appConfigDir: ctx.appConfigDir,
    roots: () => navigationService.searchRoots(),
    skipsFolder: (name, absPath) => navigationService.skipsFolder(name, absPath),
  });
  navigationService.attachContentSearch(contentSearch);
  liveReload.onChanges((paths, unknown) => contentSearch.changed(paths, unknown));
  contentSearch.start(1500);

  // The plugin families' server halves that need no model (family-plugins/index.ts): AI Assist,
  // review and change management, the running application, and page annotations. None imports the
  // runtime plugin. The core offers them only its context and FileService.
  // A family switched off (ctx.families) is not built.
  // Where components plug into the core (core/server/extensions/): the family server plugins'
  // routes for now; document enhancers, save validators and path resolvers as components move.
  const extensions = new ServerExtensions();
  const familyPlugins = new FamilyServerPlugins({ ctx, fileService }, ctx.families);
  familyPlugins.registerInto(extensions);

  // The changedFiles plugin off (workbench-config.ts): no file watching at all, so no changed-files
  // list and no live refresh; the page shows what was on disk when it loaded.
  if (ctx.uiModes.watch) liveReload.startWatching(
    ctx.appConfigDir,
    [...extensions.watchExclusions.contributions(), ctx.accessLogFile, ctx.dataFile, ctx.architectureFile, ctx.rolesFile, ctx.diagramFile, ctx.layoutFile, ctx.entityViewsFile],
    ctx.appConfigPath,
    () => {
      // Only "navigation" is live-reloaded here — every other app.json field (specs.entities,
      // specs.seed, port, …) is read once at startup into things that would need a real
      // restart to change safely. Swapping just navigation is safe because NavigationService
      // reads ctx.navigation fresh on every request; it's also the field a designer is most
      // likely to iterate on live while workbench is running.
      try {
        const reparsed = JSON.parse(fs.readFileSync(ctx.appConfigPath, "utf8"));
        ctx.navigation = reparsed.navigation || {};
      } catch (err: any) {
        console.warn("[workbench] app.json changed but failed to re-read navigation:", err.message);
      }
      // The folder views too: the tree reads them on every request.
      folderViews.reload();
    },
    () => conceptScanner.invalidate(),
    // The same folders the tree skips: configured "exclude" names (node_modules) and git-ignored ones.
    (() => {
      let ignored: string[] | null = null;
      const names = new Set(ctx.exclude || []);
      // Reviews are the Workbench's own writes (ReviewsService saves each answer): refreshing on
      // them rebuilt the tree on every answer, losing the reviewer's place and the status icons.
      const reviewsDir = path.join(ctx.appConfigDir, "work", "reviews") + path.sep;
      return (absPath: string) => {
        if (absPath.startsWith(reviewsDir)) return true;
        if (path.relative(ctx.appConfigDir, absPath).split(path.sep).some((seg) => names.has(seg))) return true;
        ignored ??= [...gitIgnoredFolders(ctx.appConfigDir)].map((dir) => dir + path.sep);
        return ignored.some((dir) => absPath.startsWith(dir));
      };
    })(),
  );

  async function dispatchRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const url = new URL(req.url!, "http://localhost");
    if (servePageView(req, res, url)) return true;
    // A page or script of a family switched off is not served, here or by the runtime after us.
    if (req.method === "GET" && ctx.families.isPublicPathOff(url.pathname)) { send(res, 404, { error: "Not found" }); return true; }
    if (files.serveAsset(req, res, url)) return true;

    if (req.method === "GET" && url.pathname === "/api/events") {
      const cleanup = liveReload.connect(res);
      req.on("close", cleanup);
      return true;
    }

    // The core's metadata routes, then the family server plugins, then the core's navigation and
    // file routes, in that order: first match wins.
    if (url.pathname === "/api/version" || url.pathname === "/version") {
      send(res, 200, { version: ctx.packageInfo.version, startupNumber: ctx.startupNumber, instanceId: ctx.instanceId, appConfigPath: ctx.appConfigPath }); return true;
    }
    if (url.pathname === "/api/ui-modes") { send(res, 200, ctx.uiModes); return true; }
    // The families and which are on: the client loads only the modules of families that are on.
    if (url.pathname === "/api/families") { send(res, 200, ctx.families.describe()); return true; }
    if (url.pathname === "/api/app/view") { send(res, 200, { available: ctx.workbenchMode === "execution", url: `${url.protocol}//${req.headers.host}/` }); return true; }
    if (await extensions.handleRoute(req, res, url)) return true;
    if (await folderViews.handle(req, res, url)) return true;
    if (await navigationModel.handle(req, res, url)) return true;

    if (await handleNavigationRoutes(req, res, url, navigationService, conceptService)) return true;
    if (await handleFileRoutes(req, res, url, fileService)) { if (req.method === "PUT") conceptScanner.invalidate(); return true; }

    return false;
  }

  // Exposed so a caller that owns this composition root's lifecycle (a test booting/tearing
  // down many short-lived servers, primarily — see LiveReloadService.close()'s own comment) can
  // release the fs.watch handle. main.ts never calls this; a real Workbench process's watcher is
  // meant to live for the process's entire lifetime.
  async function handleDesignRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    try { return await dispatchRequest(req, res); }
    catch (error) { sendError(res, error); return true; }
  }
  handleDesignRequest.liveReload = liveReload;
  // Closed with the project (project-bundle.ts): stops its work, and saves its snapshot in "disk" mode.
  handleDesignRequest.contentSearch = contentSearch;
  handleDesignRequest.appRun = familyPlugins.runningApp?.appRun ?? null;
  return handleDesignRequest;
}
