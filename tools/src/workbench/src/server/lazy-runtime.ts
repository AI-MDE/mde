import type { CoreCtx } from "./context.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { createRuntimePlugin } from "./runtime-plugin.ts";
import { HttpError, send } from "./http.ts";

type Runtime = Awaited<ReturnType<typeof createRuntimePlugin>>;
const runtimeRoots = new Set(["model", "capabilities", "use-cases", "data", "history", "features", "architecture", "roles", "notes", "diagram", "layout", "pages", "page"]);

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
    // Dormant until the UI invokes it: only the runtime's own routes wake it — its data, model, and
    // use-case routes, and its entity API (/api/<Entity>, an entity name capitalized, e.g.
    // /api/ServiceRequest/submit). Any other /api/… the Workbench core doesn't serve is not the
    // runtime's, and answers 404 without loading it.
    const [, root, second = ""] = url.pathname.split("/");
    const entityApi = root === "api" && /^[A-Z]/.test(second);
    if (!runtimeRoots.has(root) && !entityApi) return false;
    if (this.state === "unloaded") console.log(`[workbench] runtime plugin loaded on demand, for ${req.method} ${url.pathname} (${this.core.appConfigDir})`);
    const runtime = await this.ensure();
    if (this.closed) throw new HttpError(503, "Project is closing");
    await runtime.handleRequest(req, res);
    return true;
  }
  // The Specs changed: the loaded model is out of date (an entity, a use case, or the authorization
  // added since it loaded). The next runtime request loads it again; the records are safe, the
  // store writes its data file after each transaction.
  reload(): void {
    if (this.closed || !this.pending) return;
    const previous = this.pending;
    this.pending = null;
    this.state = "unloaded";
    previous.then((runtime) => runtime.dispose(), () => {}).catch((error) => console.warn("[workbench] runtime dispose failed:", error.message));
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
