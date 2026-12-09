import { ResourceCache } from "./resource-cache.ts";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { LazyRuntimePlugin } from "./lazy-runtime.ts";
import { sendError } from "./http.ts";
import { buildContext, type CliArgs, type Ctx } from "./context.ts";
import { createDesignRoutes } from "./dispatch.ts";
import { CorsPolicy } from "../core/server/CorsPolicy.ts";

export interface ProjectBundle {
  ctx: Ctx;
  dispose(): Promise<void>;
  runtime: LazyRuntimePlugin;
  handleDesignRequest: ReturnType<typeof createDesignRoutes>;
  // The full request handler (generic Dynamic API + design routes composed together, same as a
  // single-project process's `createRoutes(ctx, createDesignRoutes(ctx))`) — what main.ts
  // actually dispatches each resolved request into.
  handleRequest: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
}

const bundles = new ResourceCache<ProjectBundle>();

function cacheKey(appConfigPath: string): string {
  const resolved = path.resolve(appConfigPath);
  // Windows paths are case-insensitive — two differently-cased tokens resolving to the same file
  // must hit the same cache entry (and the same live-reload watcher), not build two.
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

// Builds (or returns the cached) bundle for the project whose app.json is at appConfigPath.
// Concurrent first-requests for the same never-yet-built project share one in-flight build
// (the Promise itself is cached before it resolves) rather than racing two buildContext() calls
// against the same files/store.
// What a read-only Workbench (the edit plugin off) still lets a reader write: their feedback.
const READ_ONLY_WRITES = ["/api/annotations", "/notes", "/api/reviews", "/ai"];

export async function getOrBuildBundle(appConfigPath: string, cliArgs: CliArgs, root: string): Promise<ProjectBundle> {
  const key = cacheKey(appConfigPath);
  return bundles.get(key, async (): Promise<ProjectBundle> => {
    const ctx = await buildContext({ ...cliArgs, app: appConfigPath, project: undefined }, root);
    const handleDesignRequest = createDesignRoutes(ctx);
    const runtime = new LazyRuntimePlugin(ctx);
    // A change under the Specs (or one the OS did not name) reloads the runtime's model on its next request.
    const specsPrefix = path.relative(ctx.appConfigDir, path.dirname(ctx.requirementsDir)).split(path.sep).join("/");
    const inSpecs = (p: string) => !specsPrefix || p === specsPrefix || p.startsWith(`${specsPrefix}/`);
    handleDesignRequest.liveReload.onChanges((paths, unknown) => { if (unknown || paths.some(inSpecs)) runtime.reload(); });
    const cors = new CorsPolicy();
    const dispatch = async (req: IncomingMessage, res: ServerResponse) => {
      try {
        // The edit plugin off (workbench-config.ts): every write is refused here, in one place,
        // whatever route would take it (a file save, the Live data, the App view's scripts, the
        // designers), except the feedback a reader gives: annotations, notes, reviews, AI Assist.
        if (!ctx.uiModes.edit && !["GET", "HEAD", "OPTIONS"].includes(req.method || "GET")) {
          const pathname = new URL(req.url || "/", "http://localhost").pathname;
          if (!READ_ONLY_WRITES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
            res.statusCode = 403;
            res.setHeader("content-type", "application/json; charset=utf-8");
            res.end(JSON.stringify({ error: "This Workbench is read-only: only annotations, notes, reviews, and AI Assist are open." }));
            return;
          }
        }
        if (await handleDesignRequest(req, res)) return;
        // What reaches the runtime is its API: open it to a local development frontend (cors.ts).
        // The Workbench's own routes, handled above, are never opened.
        const origin = ctx.workbenchMode === "execution" ? cors.allowedOrigin(req.headers.origin) : null;
        if (origin) cors.applyHeaders(res, origin);
        if (req.method === "OPTIONS" && req.headers.origin) { res.statusCode = origin ? 204 : 403; res.end(); return; }
        if (await runtime.handleRequest(req, res)) return;
        res.statusCode = 404; res.end("Not found");
      } catch (error) { sendError(res, error); }
    };
    let disposal: Promise<void> | null = null;
    const responses = new Set<ServerResponse>();
    const requests = new Set<Promise<void>>();
    const handleRequest = async (req: IncomingMessage, res: ServerResponse) => {
      if (disposal) { res.statusCode = 503; res.end("Project is closing"); return; }
      responses.add(res);
      res.once("close", () => responses.delete(res));
      const request = dispatch(req, res);
      requests.add(request);
      try { await request; } finally { requests.delete(request); }
    };
    const dispose = () => disposal ||= (async () => {
      handleDesignRequest.liveReload.close();
      for (const res of responses) res.destroy();
      responses.clear();
      await Promise.allSettled([...requests, handleDesignRequest.contentSearch.close()]);
      await runtime.dispose();
    })();
    return { ctx, runtime, handleDesignRequest, handleRequest, dispose };
  });
}

export function cachedBundleCount(): number { return bundles.size; }
export function closeAllBundles(): Promise<void> { return bundles.close(); }
export function reloadBundle(appConfigPath: string): Promise<void> { return bundles.evict(cacheKey(appConfigPath)); }
