// The application's MDE runtime, as the Workbench uses it: a client, like the application's pages.
// The runtime is its own server (`mde runtime`, runtime/server.ts), one per application, on the port
// its .env names (MDE_RUNTIME_URL, else MDE_RUNTIME_PORT, else 3092). The Workbench sends it every
// request about records (an entity's records and operations, a record's history, running a use
// case) and answers with what it answers. The records are the runtime's alone, so the Workbench and
// the application's pages always see the same data, and the runtime keeps the one log.
//
// When nothing answers at that address, the Workbench starts the application's runtime itself, and
// it runs as long as the Workbench does; one already running (started by the application's
// `mde:start`) is used as it is.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { codeRoot } from "../../../paths.mjs";
import { HttpError } from "./http.ts";
import { RuntimeAddress } from "../services/RuntimeAddress.ts";

const CLI = path.join(codeRoot, "cli", "index.mjs");
const BYPASS_HEADER = "x-mde-bypass-authorization";

/** Where the project's records, seed, and runtime log are, and its entity and use case folders, as the Workbench is configured. */
export type RuntimePaths = { dataFile: string; seedFile: string; logFile: string; entityDirs?: string[] | null; useCaseDirs?: string[] | null };

// The runtime's own default port (its Config), where a project whose .env names none has it, and its pages look for it.

export class AppRuntime {
  private starting: Promise<void> | null = null;
  private child: ChildProcess | null = null;
  private readonly project: string;
  private readonly paths: RuntimePaths;
  // The runtime's rules, as the application's pages and `mde runtime` follow them: at the .env's
  // MDE_RUNTIME_URL, else on its MDE_RUNTIME_PORT, else on the runtime's default port (3092).
  // Never an address of the Workbench's own choosing, or its own.
  constructor(project: string, paths: RuntimePaths) {
    this.project = project;
    this.paths = paths;
  }
  /** Where the runtime runs: the project's .env read each time, so a port changed after the project opened is the one used. */
  private get url(): URL { return RuntimeAddress.of(this.project); }
  private get logDir() { return path.dirname(this.paths.logFile); }

  /** The token the runtime wrote beside its log when it started (`.runtime-token`), read each time: it is new at every start. */
  private bypassToken(): string | null {
    try { return fs.readFileSync(path.join(this.logDir, ".runtime-token"), "utf8").trim() || null; }
    catch { return null; }
  }

  private async healthy(): Promise<{ project?: string } | null> {
    try {
      const r = await fetch(new URL("/health", this.url), { signal: AbortSignal.timeout(1500) });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }

  /** Whether the App Runner runs this application: its package.json's start is `mdex-app start` (the starter's). */
  private runByAppRunner(): boolean {
    try { return /\bmdex-app\s+start\b/.test(String(JSON.parse(fs.readFileSync(path.join(this.project, "package.json"), "utf8")).scripts?.start ?? "")); }
    catch { return false; }
  }

  /** The runtime is answering at its address: the one running, or one the Workbench starts. */
  ensure(): Promise<void> {
    return this.starting ??= (async () => {
      const running = await this.healthy();
      if (running) {
        if (running.project && path.resolve(running.project) !== path.resolve(this.project)) {
          throw new HttpError(502, `The runtime at ${this.url.origin} serves another application (${running.project}); give this one its own MDE_RUNTIME_PORT in .env`);
        }
        return;
      }
      // An application the App Runner runs (its start is `mdex-app start`) is started there, never here: a second
      // runtime of the Workbench's would hold its port with no record of it (specs/design/workbench/running-app.md).
      if (this.runByAppRunner()) throw new HttpError(503, `The application is not running at ${this.url.origin}: start it in the App view, or with npm start`);
      const url = this.url;
      fs.mkdirSync(this.logDir, { recursive: true });
      const out = fs.openSync(path.join(this.logDir, "runtime-server.log"), "a");
      console.log(`[workbench] starting the application's runtime on ${url.origin} (${this.project})`);
      // Its working folder is not the project's, so it never holds the project's folder open. It
      // keeps the records, seed, and log where the Workbench is configured to (MDE_RUNTIME_PATHS).
      this.child = spawn(process.execPath, [CLI, "runtime", this.project, "--port", url.port || "80", "--host", url.hostname], {
        cwd: path.dirname(CLI), stdio: ["ignore", out, out], windowsHide: true,
        env: { ...process.env, MDE_RUNTIME_PATHS: JSON.stringify(this.paths) },
      });
      fs.closeSync(out);
      this.child.once("exit", () => { this.child = null; this.starting = null; });
      for (let i = 0; i < 60; i++) {
        if (await this.healthy()) return;
        if (!this.child) break;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      this.starting = null;
      throw new HttpError(502, `The application's runtime did not start on ${url.origin}: see ${path.join(this.logDir, "runtime-server.log")}`);
    })().catch((error) => { this.starting = null; throw error; });
  }

  /** Sends the request to the runtime and its answer back, as they are (the Workbench's ?folder= aside). */
  async forward(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    await this.ensure();
    const target = this.url;
    const incoming = new URL(req.url || "/", "http://localhost");
    incoming.searchParams.delete("folder");
    const headers = { ...req.headers };
    delete headers.host;
    // The development bypass reaches the runtime with the token the runtime wrote at start, not as
    // the page's "1": a runtime with logins (AUTH_MODE=local) honours only its token.
    if (headers[BYPASS_HEADER]) {
      const token = this.bypassToken();
      if (token) headers[BYPASS_HEADER] = token;
    }
    await new Promise<void>((resolve, reject) => {
      const upstream = http.request({ hostname: target.hostname, port: target.port, method: req.method, path: incoming.pathname + incoming.search, headers }, (answer) => {
        res.writeHead(answer.statusCode || 502, answer.headers);
        answer.pipe(res);
        answer.once("end", resolve);
        answer.once("error", reject);
      });
      upstream.once("error", (error) => reject(new HttpError(502, `The application's runtime at ${target.origin} did not answer: ${error.message}`)));
      req.pipe(upstream);
    });
  }

  /** Stops the runtime the Workbench started, and waits for it to end (one the application started keeps running). */
  async dispose() {
    const child = this.child;
    this.child = null;
    if (!child || child.exitCode !== null) return;
    const ended = new Promise((resolve) => child.once("exit", resolve));
    child.kill();
    await Promise.race([ended, new Promise((resolve) => setTimeout(resolve, 5000))]);
  }
}
