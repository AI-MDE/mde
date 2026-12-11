// The App view's runner: builds, tests, and starts the application with its own `mde:` scripts
// (the role contract in method/features/server/app-runtime-scripts.md), found where `mde verify` finds them (the
// project root's package.json first, then the App area's). Each action keeps its latest run in
// memory, with its output, for the Workbench session; nothing is written to the project. A
// recorded result is `mde verify`'s job: status() also reports its last Evidence Package.
//
// An application on the MDE runtime (its package.json's start is `mdex-app start`: the starter's) is run by the App
// Runner (specs/design/workbench/running-app.md): Build, Test, Start, Restart and Stop are its scripts (build, verify,
// start, restart, stop), and whether it runs is the App Runner's status, whoever started it. It runs on its own: it
// outlives the Workbench, as one started from a terminal does.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { findScriptsDir } from "../../../cli/verify.mjs";
import { AppRunner } from "@omnibuilder/runtime/runner";

export const APP_ACTIONS = { build: "mde:build", test: "mde:test", start: "mde:start" } as const;
// An application on the MDE runtime: the App Runner's commands, as the starter's package.json names them.
export const RUNNER_ACTIONS = { build: "build", test: "verify", start: "start", restart: "restart", stop: "stop" } as const;
export type AppAction = keyof typeof RUNNER_ACTIONS;
type RunStatus = "running" | "passed" | "failed" | "stopped";
interface Run { action: AppAction; script: string; status: RunStatus; startedAt: string; endedAt?: string; exitCode?: number | null; output: string; stopRequested?: boolean }

const OUTPUT_LIMIT = 200_000; // characters of output kept per run (the tail)
const ANSI_ESCAPE = /\x1b\[[0-9;?]*[A-Za-z]/g;
const posix = (p: string) => p.split(path.sep).join("/");
const statusError = (status: number, message: string) => Object.assign(new Error(message), { status });

export class AppRunService {
  private readonly runs = new Map<AppAction, Run>();
  private readonly children = new Map<AppAction, ChildProcess>();
  private readonly project: string;

  constructor(ctx: { appConfigDir: string }) {
    this.project = ctx.appConfigDir;
    // A started application must not outlive the Workbench that started it.
    process.once("exit", () => this.stopAll());
  }

  private manifest(): { app?: string; evidence?: string } {
    try { return JSON.parse(fs.readFileSync(path.join(this.project, "mde.json"), "utf8")); } catch { return {}; }
  }

  #runner: AppRunner | null = null;

  /** The App Runner, when the application is on the MDE runtime (its start is `mdex-app start`); else null. */
  runner(): AppRunner | null {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(this.project, "package.json"), "utf8"));
      if (/\bmdex-app\s+start\b/.test(String(pkg.scripts?.start ?? ""))) return this.#runner ??= new AppRunner(this.project, { log: () => {} });
    } catch { /* no package.json */ }
    return null;
  }

  /** Each action's script: the App Runner's, or the `mde:` roles. */
  private actions(): Partial<Record<AppAction, string>> { return this.runner() ? RUNNER_ACTIONS : APP_ACTIONS; }

  private scripts() {
    if (this.runner()) {
      try { return { dir: this.project, scripts: JSON.parse(fs.readFileSync(path.join(this.project, "package.json"), "utf8")).scripts ?? {} }; } catch { return null; }
    }
    return findScriptsDir(this.project, this.manifest(), Object.values(APP_ACTIONS)) as { dir: string; scripts: Record<string, string> } | null;
  }

  /** The status, with the application itself when the App Runner runs it: running, stopped or unhealthy, whoever started it. */
  async withApp() {
    const status = this.status(), runner = this.runner();
    if (!runner) return { ...status, app: null };
    const app = await runner.status().catch((e: Error) => ({ status: "unhealthy" as const, url: runner.url, project: this.project, detail: e.message }));
    return { ...status, app, launchUrl: app.status === "running" ? app.url : null };
  }

  status() {
    const found = this.scripts(), actions = this.actions(), runner = this.runner();
    return {
      runner: !!runner,
      scriptsDir: found ? posix(path.relative(this.project, found.dir)) || "." : null,
      actions: (Object.keys(actions) as AppAction[]).map((action) => {
        const run = this.runs.get(action);
        return {
          action, script: actions[action], available: Boolean(found?.scripts[actions[action]!]),
          run: run ? { status: run.status, startedAt: run.startedAt, endedAt: run.endedAt, exitCode: run.exitCode } : null,
        };
      }),
      evidence: this.evidence(),
      launchUrl: found && !runner ? this.launchUrl(found.dir) : null,
      accounts: this.accounts(),
    };
  }

  // The development sign-in accounts, from the App area's data/accounts.md (the runnable-migrate-seed
  // Feature): its first table, as the App view shows it.
  private accounts() {
    const manifest = this.manifest();
    const app = typeof manifest.app === "string" && manifest.app.trim() ? manifest.app : "app";
    const rel = posix(path.join(app, "data", "accounts.md")).replace(/^\.\//, "");
    let text: string;
    try { text = fs.readFileSync(path.join(this.project, rel), "utf8"); } catch { return null; }
    const lines = text.split(/\r?\n/).filter((l) => /^\s*\|/.test(l));
    const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().replace(/^`|`$/g, ""));
    if (lines.length < 2) return { path: rel, columns: [], rows: [] };
    return { path: rel, columns: cells(lines[0]), rows: lines.slice(2).map(cells) };
  }

  // Where the Launch button opens the application: the address declared as `"mde": { "url": ... }`
  // in the scripts' package.json (its ${VAR}s from the project's .env, so a port is set in one
  // place), else the web port the .env sets (WEB_PORT), else the one the running mde:start
  // printed. A dev server's "Local:" line (Vite, Next, CRA) wins over other addresses, which may
  // be the API's.
  private launchUrl(dir: string): string | null {
    const own = this.dotEnv(), vars: Record<string, string | undefined> = { ...process.env, ...own };
    try {
      const declared = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"))?.mde?.url;
      const url = typeof declared === "string" ? declared.replace(/\$\{(\w+)\}/g, (whole: string, name: string) => vars[name] ?? whole) : null;
      if (url && /^https?:\/\//.test(url) && !url.includes("${")) return url;
    } catch { /* no declared address */ }
    if (/^\d+$/.test(own.WEB_PORT || "")) return `http://localhost:${own.WEB_PORT}`;
    const run = this.runs.get("start");
    if (run?.status !== "running") return null;
    const local = [...run.output.matchAll(/Local:\s*(https?:\/\/[^\s'"`)]+)/g)].pop()?.[1];
    const any = [...run.output.matchAll(/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?[^\s'"`)]*/g)].pop()?.[0];
    const url = local ?? any;
    return url ? url.replace("0.0.0.0", "localhost").replace(/[.,;]+$/, "") : null;
  }

  output(action: string) {
    const run = this.runs.get(this.checkAction(action));
    return { action, output: run?.output ?? "" };
  }

  // The application's scripts are told which project is theirs: the Workbench serves several
  // projects, so a prototype frontend names its project on each call. Where the MDE runtime is, is
  // the project's .env (MDE_RUNTIME_URL, else MDE_RUNTIME_PORT), never the Workbench's own address:
  // the runtime is a server of its own, and an mde:start that started one there would take the
  // Workbench's port. VITE_ copies, because a Vite app sees only variables with that prefix.
  // The project's own .env (its ports: see the Method's configuration contract) applies to its
  // scripts, whichever project the Workbench was launched with.
  private dotEnv(): Record<string, string> {
    try { return parseEnv(fs.readFileSync(path.join(this.project, ".env"), "utf8")) as Record<string, string>; } catch { return {}; }
  }

  runEnv(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = { ...process.env, ...this.dotEnv(), MDE_PROJECT: this.project, VITE_MDE_PROJECT: this.project };
    if (env.MDE_RUNTIME_URL) env.VITE_MDE_RUNTIME_URL = env.MDE_RUNTIME_URL;
    return env;
  }

  run(action: string) {
    const name = this.checkAction(action);
    const found = this.scripts();
    const script = this.actions()[name]!;
    if (!found?.scripts[script]) throw statusError(404, `No "${script}" script in package.json (project root or App area)`);
    if (this.children.has(name)) throw statusError(409, `${script} is already running`);
    // Build and test share the build output, so they never run at the same time.
    const exclusive = name === "build" ? "test" : name === "test" ? "build" : null;
    if (exclusive && this.children.has(exclusive)) throw statusError(409, `${this.actions()[exclusive]} is running; wait for it to finish`);
    // The App Runner's start, restart and stop act on the one application: one at a time.
    const lifecycle = ["start", "restart", "stop"] as AppAction[];
    if (this.runner() && lifecycle.includes(name) && lifecycle.some((a) => this.children.has(a))) throw statusError(409, "The application is being started or stopped; wait for it to finish");

    const run: Run = { action: name, script, status: "running", startedAt: new Date().toISOString(), output: `> npm run ${script}  (in ${posix(path.relative(this.project, found.dir)) || "."})\n\n` };
    this.runs.set(name, run);
    // npm is a .cmd shim on Windows, so it needs a shell there; the script is one of the fixed roles.
    // Elsewhere the child leads its own process group, so stop() can end the whole tree.
    const env = this.runEnv();
    const child = process.platform === "win32"
      ? spawn(`npm run ${script}`, { cwd: found.dir, shell: true, windowsHide: true, env })
      : spawn("npm", ["run", script], { cwd: found.dir, detached: true, env });
    this.children.set(name, child);
    const append = (chunk: Buffer) => {
      run.output += chunk.toString("utf8").replace(ANSI_ESCAPE, ""); // terminal colors mean nothing in the page
      if (run.output.length > OUTPUT_LIMIT) run.output = run.output.slice(-OUTPUT_LIMIT);
    };
    child.stdout?.on("data", append);
    child.stderr?.on("data", append);
    child.on("error", (error) => { append(Buffer.from(`\n${error.message}\n`)); });
    const runner = !!this.runner();
    child.on("close", (code) => {
      this.children.delete(name);
      run.exitCode = code;
      run.endedAt = new Date().toISOString();
      // A started application that ends on request, or by itself without an error, is stopped. With the App Runner,
      // start returns once the application is healthy, and it goes on running: the command passed.
      run.status = run.stopRequested || (!runner && name === "start" && code === 0) ? "stopped" : code === 0 ? "passed" : "failed";
    });
    return this.status();
  }

  stop(action: string = "start") {
    const name = this.checkAction(action);
    const child = this.children.get(name);
    const run = this.runs.get(name);
    if (!child || !run) return this.status();
    run.stopRequested = true;
    killTree(child);
    return this.status();
  }

  stopAll() {
    for (const [name, child] of this.children) {
      const run = this.runs.get(name);
      if (run) run.stopRequested = true;
      killTree(child);
    }
  }

  private checkAction(action: string): AppAction {
    const actions = this.actions();
    if (!Object.hasOwn(actions, action)) throw statusError(400, `Unknown action "${action}"; expected one of ${Object.keys(actions).join(", ")}`);
    return action as AppAction;
  }

  // The last `mde verify` result, from the Evidence Package: its verdict, the commit and time it
  // describes, and its Build and Tests rows — from evidence/package.json when verify wrote one,
  // else from evidence/README.md.
  private evidence() {
    const manifest = this.manifest();
    const dir = typeof manifest.evidence === "string" && manifest.evidence.trim() ? manifest.evidence : "evidence";
    const rel = posix(path.join(dir, "README.md")).replace(/^\.\//, "");
    let pkg: any = null;
    try { pkg = JSON.parse(fs.readFileSync(path.join(this.project, dir, "package.json"), "utf8")); } catch { /* none: read the README */ }
    if (pkg?.type === "evidence-package" && Array.isArray(pkg.groups)) {
      const LABEL: Record<string, string> = { passed: "✅ Passed", failed: "❌ Failed", partial: "⚠️ Partial", missing: "➖ Missing", skipped: "⏭️ Skipped", present: "📄 Present" };
      const item = (id: string) => { const i = pkg.groups.flatMap((g: any) => g.items || []).find((x: any) => x.id === id); return i ? { status: LABEL[i.status] || i.status, result: i.detail } : null; };
      return { path: rel, verdict: pkg.verdict ? `${pkg.verdict}${pkg.verdict === "Passed" ? "" : " — not release-ready"}.` : null, commit: pkg.commit, producedAt: pkg.producedAt, build: item("build"), tests: item("tests") };
    }
    let text: string;
    try { text = fs.readFileSync(path.join(this.project, rel), "utf8"); } catch { return null; }
    const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || "";
    const field = (key: string) => frontmatter.match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1].trim() || null;
    const row = (check: string) => {
      const cells = text.match(new RegExp(`^\\|\\s*\\[?${check}(?:\\][^|]*)?\\s*\\|([^|]*)\\|([^|]*)\\|`, "m"));
      return cells ? { status: cells[1].trim(), result: cells[2].trim() } : null;
    };
    return {
      path: rel,
      verdict: text.replace(/^---[\s\S]*?\r?\n---/, "").match(/^\*\*(.+?)\*\*/m)?.[1] || null,
      commit: field("commit"), producedAt: field("produced-at"),
      build: row("Build"), tests: row("Tests"),
    };
  }
}

function killTree(child: ChildProcess) {
  if (!child.pid) return;
  try {
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
    else process.kill(-child.pid, "SIGTERM");
  } catch { /* already gone */ }
}
