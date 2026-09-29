// Composition root for every design-time/editing endpoint — replaces routes.js's single
// 900-line if/else chain with one service per responsibility (src/services/*) and one route
// module per group of related endpoints (src/routes/*), each still a flat dispatcher matching
// its own group's paths, same shape runtime's own createRoutes expects (an (req,res) handler
// returning true once it wrote a response, so the caller falls through otherwise).
//
// Core (this file) vs. plugin groups (plugins.ts): Files/FileService/NavigationService/
// ConceptService/LiveReloadService are wired directly here, since they sit in handleDesignRequest's
// own hot path (static asset serving, the SSE endpoint). Every other service (Annotations, Design,
// DiagramPages, AI, Git, History) is built and dispatched through plugins.ts's per-group
// contracts — see that file's own header for why each one's Ctx dependency is declared there
// instead of implicit in whichever fields its service class happens to read.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Ctx } from "./context.ts";
import { CORE_CONTRACT, pick, assertContractsSatisfied, buildPluginDispatchers } from "./plugins.ts";
import { Files } from "../services/Files.ts";
import { FileService } from "../services/FileService.ts";
import { NavigationService } from "../services/NavigationService.ts";
import { ConceptService } from "../services/ConceptService.ts";
import { ConceptScanner } from "../services/ConceptScanner.ts";
import { LiveReloadService } from "../services/LiveReloadService.ts";
import { handleFileRoutes } from "../routes/files.ts";
import { handleNavigationRoutes } from "../routes/navigation.ts";

export function createDesignRoutes(ctx: Ctx) {
  // Every group's Ctx dependency is declared once, as data, in plugins.ts — checked here rather
  // than trusted, so a contract going stale (a Ctx field renamed without updating plugins.ts)
  // fails loudly at startup instead of surfacing later as a confusing runtime error deep inside
  // whichever service actually reads the missing field.
  assertContractsSatisfied(ctx);

  const packageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const publicDirectory = path.join(packageDirectory, "public", "workbench");
  const appTestFile = path.join(ctx.appConfigDir, "connectivity-test.html");

  // Core: always present, in every edition. Built from CORE_CONTRACT's own field list rather than
  // the whole ctx, so it's provable (not just documented) that core has no reach into any
  // optional group's state.
  const core = pick(ctx, CORE_CONTRACT.requires);
  const files = new Files({ publicDirectory, appTestFile, pages: core.pages, projectRoot: ctx.appConfigDir });
  const fileService = new FileService(core);
  const navigationService = new NavigationService(core);
  const conceptScanner = new ConceptScanner({ appConfigDir: ctx.appConfigDir });
  const conceptService = new ConceptService(conceptScanner);
  const liveReload = new LiveReloadService();

  // Plugin groups: all of them, always — same order this dispatch chain used before plugins.ts
  // existed, so behavior is unchanged. Which groups exist and what each depends on now lives in
  // one place (plugins.ts) instead of being spread across this function.
  const pluginDispatchers = buildPluginDispatchers(ctx);

  liveReload.startWatching(
    ctx.appConfigDir,
    [ctx.accessLogFile, ctx.dataFile, ctx.notesFile, ctx.pageAnnotationsFile, ctx.architectureFile, ctx.rolesFile, ctx.diagramFile, ctx.layoutFile, ctx.entityViewsFile],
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
    },
  );

  async function handleDesignRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const url = new URL(req.url!, "http://localhost");
    if (files.serveAsset(req, res, url)) return true;

    if (req.method === "GET" && url.pathname === "/api/events") {
      const cleanup = liveReload.connect(res);
      req.on("close", cleanup);
      return true;
    }

    // Plugin groups (see plugins.ts's own dispatch-order comment: design/misc, annotations,
    // diagramPages, ai, history, git), tried BEFORE core's own file/navigation routes below —
    // same order as before plugins.ts existed, preserved exactly since a few routes share a path
    // prefix across groups and first-match-wins.
    for (const dispatch of pluginDispatchers) {
      if (await dispatch(req, res, url)) return true;
    }

    if (await handleNavigationRoutes(req, res, url, navigationService, conceptService)) return true;
    if (await handleFileRoutes(req, res, url, fileService)) return true;

    return false;
  }

  // Exposed so a caller that owns this composition root's lifecycle (a test booting/tearing
  // down many short-lived servers, primarily — see LiveReloadService.close()'s own comment) can
  // release the fs.watch handle. main.ts never calls this; a real Workbench process's watcher is
  // meant to live for the process's entire lifetime.
  handleDesignRequest.liveReload = liveReload;
  return handleDesignRequest;
}
