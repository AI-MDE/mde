// The application on a scratch copy of its data, for the parts of `mde check-app` that change records (mde
// specs/design/tools/check-app.md): started in this process on a free port, its data file and its log copied to a
// folder of their own (MDE_RUNTIME_PATHS), so the running application, its records and the Workbench's token beside
// its log are untouched; its pages not served (the API is what is checked). Stopped and removed after.
// On PostgreSQL there is no scratch copy yet (the spec's open question): the parts that change records don't run.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Application } from "@omnibuilder/runtime";

export class ScratchApp {
  readonly project: string;
  #app: Application | null = null;
  #dir: string | null = null;

  constructor(project: string) {
    this.project = path.resolve(project);
  }

  /** Starts it; its address and whether it has logins. */
  async start(dataFile: string, { pages = false }: { pages?: boolean } = {}): Promise<{ url: string; logins: boolean }> {
    this.#dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-check-app-"));
    const data = path.join(this.#dir, "data.json");
    if (fs.existsSync(dataFile)) fs.copyFileSync(dataFile, data);   // none: the seed is loaded into the copy
    const env = { ...process.env, MDE_RUNTIME_PATHS: JSON.stringify({ dataFile: data, logFile: path.join(this.#dir, "runtime.log") }), MDE_SERVE_PAGES: pages ? "true" : "false", MDE_LOG_LEVEL: "error" };
    this.#app = await Application.forProject(this.project, { port: 0, host: "127.0.0.1", env });
    await this.#app.start();
    const url = `http://127.0.0.1:${this.#app.port}`;
    const health = await (await fetch(`${url}/health`)).json() as { auth?: string };
    return { url, logins: health.auth === "local" };
  }

  async stop(): Promise<void> {
    await this.#app?.stop().catch(() => {});
    this.#app = null;
    if (this.#dir) fs.rmSync(this.#dir, { recursive: true, force: true });
    this.#dir = null;
  }
}
