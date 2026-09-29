// Per-project bundle cache: the multi-project equivalent of workbench.old's _runtime_for()/
// runtimes dict — build a project's context + routes + live-reload watcher ONCE, on first
// request, and reuse it for every later request against that same project, instead of
// buildContext()/createDesignRoutes() running once at process startup for a single fixed project.
//
// This is purely additive over context.ts/dispatch.ts: buildContext() and createDesignRoutes()
// are unchanged and still take exactly the same arguments — this module only changes WHEN and
// HOW OFTEN they're called (lazily, per resolved project, cached by absolute app.json path)
// rather than once at process start for whatever --app/--project happened to be passed at launch.
//
// Scope note (explicitly deferred, not solved here — see the multi-project design discussion):
// this cache assumes JSON persistence, where each bundle's MemoryStore is self-contained.
// Postgres-mode multi-project (per-project connection strings, pool lifecycle on eviction) is out
// of scope for this pass; buildContext() still reads one process-wide DATABASE_URL.
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createRoutes } from "../../../runtime/api.ts";
import { buildContext, type CliArgs, type Ctx } from "./context.ts";
import { createDesignRoutes } from "./dispatch.ts";
import { RUNTIME_ENABLED } from "./plugins.ts";

export interface ProjectBundle {
  ctx: Ctx;
  handleDesignRequest: ReturnType<typeof createDesignRoutes>;
  // The full request handler (generic Dynamic API + design routes composed together, same as a
  // single-project process's `createRoutes(ctx, createDesignRoutes(ctx))`) — what main.ts
  // actually dispatches each resolved request into.
  handleRequest: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
}

const bundles = new Map<string, ProjectBundle | Promise<ProjectBundle>>();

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
export async function getOrBuildBundle(appConfigPath: string, cliArgs: CliArgs, root: string): Promise<ProjectBundle> {
  const key = cacheKey(appConfigPath);
  const existing = bundles.get(key);
  if (existing) return existing;
  const building = (async (): Promise<ProjectBundle> => {
    const ctx = await buildContext({ ...cliArgs, app: appConfigPath, project: undefined }, root);
    const handleDesignRequest = createDesignRoutes(ctx);
    // The Dynamic API (generic CRUD /data/*, use-case execution) is only composed in when the
    // runtime plugin is actually active — see plugins.ts's RUNTIME_ENABLED for the full
    // rationale. With it off, this bundle's handleRequest wraps handleDesignRequest directly: a
    // pure static/navigation Workbench, no live instance data, no execution. handleDesignRequest
    // itself resolves boolean (true once it wrote a response, false if nothing matched — same
    // contract every plugin dispatcher in plugins.ts uses), NOT void the way createRoutes's own
    // handler does; a bare `false` here must still 404, not leave the request hanging forever
    // with main.ts's own caller awaiting a response that's never sent (the actual bug this
    // comment replaced — caught by testing RUNTIME_ENABLED=false directly, not assumed).
    const handleRequest = RUNTIME_ENABLED ? createRoutes(ctx, handleDesignRequest) : async (req: IncomingMessage, res: ServerResponse) => {
      if (!(await handleDesignRequest(req, res))) { res.statusCode = 404; res.end("Not found"); }
    };
    return { ctx, handleDesignRequest, handleRequest };
  })();
  bundles.set(key, building);
  try {
    const bundle = await building;
    bundles.set(key, bundle); // replace the in-flight Promise with the resolved value
    return bundle;
  } catch (err) {
    bundles.delete(key); // a failed build must not poison the cache — the next request may retry
    throw err;
  }
}

export function cachedBundleCount(): number {
  return bundles.size;
}

// Exposed for tests only (closing every live-reload watcher a test run's bundles opened) — a
// long-running Workbench process never calls this; each bundle's watcher lives for the process's
// entire lifetime by design, same as the single-project model's LiveReloadService always did.
export function closeAllBundles(): void {
  for (const value of bundles.values()) {
    if (value instanceof Promise) continue;
    value.handleDesignRequest.liveReload?.close?.();
  }
  bundles.clear();
}
