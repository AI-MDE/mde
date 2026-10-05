import type { CoreCtx } from "./context.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { createRuntimePlugin } from "./runtime-plugin.ts";
import { HttpError, send } from "./http.ts";

type Runtime = Awaited<ReturnType<typeof createRuntimePlugin>>;
const runtimeRoots = new Set(["model", "capabilities", "use-cases", "data", "history", "database", "artifact-detail", "files", "features", "architecture", "roles", "notes", "diagram", "layout", "pages", "page"]);

export class LazyRuntimePlugin {
  private pending: Promise<Runtime> | null = null;
  private closed = false;
  private disposal: Promise<void> | null = null;
  private state: "unloaded" | "loading" | "ready" | "failed" | "closed" = "unloaded";
  private core: CoreCtx;
  constructor(core: CoreCtx) { this.core = core; }
  get status() { return this.state; }
  async ensure(): Promise<Runtime> {
    if (this.closed) throw new HttpError(503, "Project is closing");
    if (this.core.workbenchMode !== "execution") throw new HttpError(409, "Runtime plugin is disabled in knowledge mode");
    if (!this.pending) {
      this.state = "loading";
      this.pending = import("./runtime-plugin.ts").then(module => module.createRuntimePlugin(this.core)).then(runtime => {
        this.state = this.closed ? "closed" : "ready";
        return runtime;
      }).catch(error => { this.pending = null; this.state = this.closed ? "closed" : "failed"; throw error; });
    }
    return this.pending;
  }
  async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const url = new URL(req.url!, "http://localhost");
    if (url.pathname === "/api/runtime") { send(res, 200, { enabled: this.core.workbenchMode === "execution", status: this.status }); return true; }
    const root = url.pathname.split("/")[1];
    if (!runtimeRoots.has(root) && root !== "api") return false;
    const runtime = await this.ensure();
    if (this.closed) throw new HttpError(503, "Project is closing");
    await runtime.handleRequest(req, res);
    return true;
  }
  dispose(): Promise<void> {
    this.closed = true; this.state = "closed";
    return this.disposal ||= (async () => {
      let runtime: Runtime;
      try { runtime = await this.pending; } catch { return; }
      await runtime?.dispose();
    })();
  }
}
