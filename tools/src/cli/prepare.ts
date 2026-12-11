// `mde prepare`: the environment made ready before the build (mde specs/design/tools/prepare.md). The agent runs it
// once the architecture is confirmed and the design complete; from then on it builds on what was prepared and
// installs, configures and probes nothing itself. Run again when the stack or the design's persistence, logins or
// roles change: every step is idempotent.
//
//   new Preparer(project, { installedMethodDir }).run()  -> PrepareReport (also evidence/prepare/prepare.json)
//
// The steps, in order (a failure stops those after it, the record aside):
//   project      mde.json; the Method against the installed one
//   stack        the stack the architecture names: mde-runtime (JSON files) or mde-runtime-postgres; it sets the persistence
//   design       the design (or, before one, the requirements) loads as the runtime will load it
//   framework    the starter's files and the Method's script roles; the framework packages declared
//   install      npm install, when node_modules is missing or package.json changed since the last prepare
//   env          .env: from .env.example when missing; MDE_PERSISTENCE from the stack; logins from the design
//                (user-account), written by prepare; on PostgreSQL the database's settings must be the user's
//   persistence  json: the data folder writable; postgres: the database reachable (created when missing), MDX's own
//                tables made
//   smoke        the skeleton application (mdex apps/skeleton), in a scratch folder on a free port, with the
//                project's packages and persistence (on PostgreSQL a scratch database, dropped after): started, its
//                tests, stopped. It passes when the framework and its install work
//   port         MDE_RUNTIME_PORT free, or held by this same application; held by another program, the next free
//                port after it is written to .env (the other program is left alone)
//   dry run      started (unless it runs already); /health with the design's entities; with logins a session, a
//                read, 401 with none, 403 for a role without the grant; the pages built; the tests; stopped again.
//                Its records are no one's: removed after (JSON: data.json; PostgreSQL: the tables emptied, when
//                they were empty before). On PostgreSQL, before the application's migrations exist, not run
//   record       evidence/prepare/prepare.json, and a line in Status
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { AppRunner } from "@omnibuilder/runtime/runner";
import { BlockedPorts } from "@omnibuilder/runtime/app";
import { Starter } from "@omnibuilder/runtime/starter";
import { loadApplication, loadModel, hasModel } from "@omnibuilder/runtime/meta";
import { RuntimeDesign } from "./runtime-design.ts";
import { PostgresDocuments, PostgresStore, connectionFrom } from "@omnibuilder/runtime/store";

export type StepStatus = "passed" | "failed" | "skipped";
export type StepResult = { step: string; status: StepStatus; detail: string; data?: Record<string, unknown> };
export type PrepareReport = { project: string; at: string; passed: boolean; steps: StepResult[] };

const ROLES: Record<string, string> = {
  "mde:install": "npm install", "mde:build": "mdex-app build", "mde:test": "mdex-app test",
  "mde:start": "mdex-app start", "mde:health": "mdex-app status",
};
const FRAMEWORK = ["@omnibuilder/runtime", "@omnibuilder/auth", "@omnibuilder/help", "@omnibuilder/pages"];
/** The stacks prepare readies, and the persistence each takes. */
const STACKS: Record<string, "json" | "postgres"> = { "mde-runtime": "json", "mde-runtime-postgres": "postgres" };
type Json = Record<string, any>;

/** A project's .env: read, and lines added or one value set, keeping every other line as it is. */
class EnvFile {
  readonly file: string;
  #lines: string[];
  constructor(file: string) {
    this.file = file;
    this.#lines = fs.existsSync(file) ? fs.readFileSync(file, "utf8").split(/\r?\n/) : [];
    if (this.#lines.at(-1) === "") this.#lines.pop();
  }
  get exists() { return fs.existsSync(this.file); }
  get(key: string): string | undefined {
    for (const line of this.#lines) { const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); if (m?.[1] === key) return m[2].replace(/^(['"])(.*)\1$/, "$2"); }
    return undefined;
  }
  /** Sets a key: an existing line changed in place, else appended. */
  set(key: string, value: string, comment?: string) {
    const i = this.#lines.findIndex((l) => new RegExp(`^\\s*${key}\\s*=`).test(l));
    if (i >= 0) this.#lines[i] = `${key}=${value}`;
    else { if (comment) this.#lines.push(`# ${comment}`); this.#lines.push(`${key}=${value}`); }
  }
  entries(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const line of this.#lines) { const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2"); }
    return out;
  }
  save() { fs.writeFileSync(this.file, this.#lines.join("\n") + "\n"); }
}

export class Preparer {
  readonly project: string;
  readonly #installedMethodDir: string | null;
  readonly #log: (line: string) => void;
  #steps: StepResult[] = [];
  #manifest: Json = {};
  #stack: string | null = null;
  #persistenceMode: "json" | "postgres" = "json";
  #design: { source: string; entities: string[]; userAccounts: string[]; roles: string[]; grants: Json } | null = null;

  constructor(project: string, { installedMethodDir = null, log = (l: string) => console.log(l) }: { installedMethodDir?: string | null; log?: (line: string) => void } = {}) {
    this.project = path.resolve(project);
    this.#installedMethodDir = installedMethodDir;
    this.#log = log;
  }

  get #evidenceDir() { return path.join(this.project, this.#manifest.evidence || "evidence", "prepare"); }
  get #specs() { return path.join(this.project, this.#manifest.specs || "specs"); }
  #env() { return new EnvFile(path.join(this.project, ".env")); }

  /** Every step, in order; a failure stops those after it. The record is always written. */
  async run(): Promise<PrepareReport> {
    const steps: [string, () => Promise<StepResult | null> | StepResult | null][] = [
      ["project", () => this.#project()], ["stack", () => this.#stackStep()], ["design", () => this.#designStep()],
      ["framework", () => this.#framework()], ["install", () => this.#install()],
      ["env", () => this.#envStep()], ["persistence", () => this.#persistence()], ["smoke", () => this.#smoke()], ["port", () => this.#port()],
      ["dry run", () => this.#dryRun()],
    ];
    let failed: string | null = null;
    const skipped: string[] = [];
    for (const [name, run] of steps) {
      if (failed) { this.#steps.push({ step: name, status: "skipped", detail: `not run: ${failed} failed` }); skipped.push(name); continue; }
      let result: StepResult | null;
      try { result = await run(); } catch (e) { result = { step: name, status: "failed", detail: (e as Error).message }; }
      if (result) this.#add(result);
      if (result?.status === "failed") failed = name;
    }
    if (skipped.length) this.#log(`– not run, since ${failed} failed: ${skipped.join(", ")}`);
    return this.#record();
  }

  #add(r: StepResult) {
    this.#steps.push(r);
    this.#log(`${r.status === "passed" ? "✓" : r.status === "failed" ? "✗" : "–"} ${r.step}: ${r.detail}`);
  }

  // --- the steps -------------------------------------------------------------------------------------------------

  #project(): StepResult {
    const file = path.join(this.project, "mde.json");
    if (!fs.existsSync(file)) return { step: "project", status: "failed", detail: `no mde.json in ${this.project}` };
    this.#manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    const version = (dir: string | null) => { try { return dir ? fs.readFileSync(path.join(dir, "VERSION.md"), "utf8").match(/\d+\.\d+\.\d+/)?.[0] ?? null : null; } catch { return null; } };
    const mine = version(path.join(this.project, this.#manifest.method || "method")), installed = version(this.#installedMethodDir);
    const older = mine && installed && mine.localeCompare(installed, undefined, { numeric: true }) < 0;
    return { step: "project", status: "passed", detail: `Method ${mine ?? "none"}${older ? ` (installed: ${installed}; run mde update)` : ""}`, data: { method: mine, installedMethod: installed } };
  }

  #stackStep(): StepResult {
    const overview = path.join(this.#specs, "architecture", "overview.md");
    const text = fs.existsSync(overview) ? fs.readFileSync(overview, "utf8") : "";
    this.#stack = text.match(/^stack:\s*([\w-]+)/m)?.[1] ?? text.match(/Selected stack:\s*\[?`?([\w-]+)/)?.[1] ?? null;
    if (!this.#stack) return { step: "stack", status: "failed", detail: "the architecture names no stack (specs/architecture/overview.md): confirm the architecture first" };
    if (!STACKS[this.#stack]) return { step: "stack", status: "failed", detail: `no preparer for the ${this.#stack} stack yet: only ${Object.keys(STACKS).join(" and ")}` };
    this.#persistenceMode = STACKS[this.#stack];
    return { step: "stack", status: "passed", detail: `${this.#stack} (persistence: ${this.#persistenceMode === "json" ? "JSON files" : "PostgreSQL"})`, data: { stack: this.#stack, persistence: this.#persistenceMode } };
  }

  async #designStep(): Promise<StepResult> {
    // The design alone, as the runtime validates it (its Entity Classes are the application's class's, checked when it
    // starts, in the dry run); before a design, the requirements.
    // The whole design as the runtime will judge it at start: the capability designs, ui.json, authorization.json.
    const judged = new RuntimeDesign(this.#specs);
    if (judged.present) {
      const { problems } = judged.check();
      if (problems.length) return { step: "design", status: "failed", detail: `the runtime would refuse this design (${problems.length} problem${problems.length === 1 ? "" : "s"}):\n  ${problems.slice(0, 20).join("\n  ")}${problems.length > 20 ? `\n  … and ${problems.length - 20} more` : ""}`, data: { problems } };
    }
    const app = (hasModel(this.#specs) ? { ...loadModel(this.#specs), source: "design" } : await loadApplication(this.#specs)) as unknown as Json;
    const entities = [...(app.entities?.keys?.() ?? Object.keys(app.entities ?? {}))] as string[];
    if (!entities.length) return { step: "design", status: "failed", detail: "the application has no entity yet: there is no design (specs/design/capabilities/*/design.json) and the requirements define none (specs/requirements/capabilities/). mde prepare readies the environment for a design: run it once the architecture is confirmed and the first capability is designed" };
    const designs = this.#capabilityDesigns();
    const userAccounts = designs.flatMap((d) => Object.entries(d.entities ?? {}).filter(([, e]: [string, any]) => e?.features?.["user-account"]).map(([n]) => n));
    const authFile = path.join(this.#specs, "design", "authorization.json");
    const grants: Json = fs.existsSync(authFile) ? JSON.parse(fs.readFileSync(authFile, "utf8")) : {};
    const roles = Object.keys(grants.roles ?? {});
    this.#design = { source: app.source ?? "design", entities, userAccounts, roles, grants };
    return { step: "design", status: "passed", detail: `${entities.length} entities, from the ${app.source ?? "design"}${userAccounts.length ? `; people who sign in: ${userAccounts.join(", ")}` : ""}`, data: { source: app.source, entities, userAccounts, roles } };
  }

  #capabilityDesigns(): Json[] {
    const dir = path.join(this.#specs, "design", "capabilities");
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).map((c) => path.join(dir, c, "design.json")).filter((f) => fs.existsSync(f)).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  }

  #framework(): StepResult {
    const starter = new Starter({ name: path.basename(this.project), project: this.project });
    const written: string[] = [];
    for (const [rel, content] of Object.entries(starter.files())) {
      const file = path.join(this.project, rel);
      if (fs.existsSync(file)) continue;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
      written.push(rel);
    }
    const pkgFile = path.join(this.project, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgFile, "utf8"));
    const missing = Object.keys(ROLES).filter((r) => !pkg.scripts?.[r]);
    const wrong = Object.keys(ROLES).filter((r) => pkg.scripts?.[r] && pkg.scripts[r] !== ROLES[r]);
    if (missing.length) { pkg.scripts = { ...pkg.scripts, ...Object.fromEntries(missing.map((r) => [r, ROLES[r]])) }; fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + "\n"); }
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const absent = FRAMEWORK.filter((p) => !deps[p]);
    if (absent.length) return { step: "framework", status: "failed", detail: `package.json doesn't depend on ${absent.join(", ")}` };
    const parts = [written.length ? `starter files written: ${written.join(", ")}` : "the starter's files present",
      missing.length ? `script roles added: ${missing.join(", ")}` : "the script roles declared",
      wrong.length ? `roles not the App Runner's, left as written: ${wrong.join(", ")}` : null].filter(Boolean);
    return { step: "framework", status: "passed", detail: parts.join("; "), data: { written, rolesAdded: missing, rolesDiffering: wrong, framework: Object.fromEntries(FRAMEWORK.map((p) => [p, deps[p]])) } };
  }

  #install(): StepResult {
    const pkg = fs.readFileSync(path.join(this.project, "package.json"), "utf8");
    const hash = crypto.createHash("sha256").update(pkg).digest("hex").slice(0, 16);
    const last = this.#lastRecord()?.steps?.find((s: StepResult) => s.step === "install")?.data?.packageHash;
    const installed = fs.existsSync(path.join(this.project, "node_modules", "@omnibuilder", "runtime", "package.json"));
    const versionsNow = () => Object.fromEntries(FRAMEWORK.map((p) => { try { return [p, JSON.parse(fs.readFileSync(path.join(this.project, "node_modules", p, "package.json"), "utf8")).version]; } catch { return [p, null]; } }));
    if (installed && last === hash) return { step: "install", status: "passed", detail: "installed already, package.json unchanged", data: { packageHash: hash, ran: false, versions: versionsNow() } };
    this.#log("  npm install …");
    const r = spawnSync("npm", ["install"], { cwd: this.project, stdio: "pipe", encoding: "utf8", shell: process.platform === "win32", windowsHide: true, timeout: 15 * 60_000 });
    if (r.status !== 0) return { step: "install", status: "failed", detail: `npm install failed: ${(r.stderr || r.stdout || "").trim().split("\n").slice(-3).join(" ")}` };
    const versions = versionsNow();
    const missing = Object.entries(versions).filter(([, v]) => !v).map(([p]) => p);
    if (missing.length) return { step: "install", status: "failed", detail: `installed, but ${missing.join(", ")} can't be found` };
    return { step: "install", status: "passed", detail: `npm install: ${Object.entries(versions).map(([p, v]) => `${p.replace("@omnibuilder/", "")} ${v}`).join(", ")}`, data: { packageHash: hash, ran: true, versions } };
  }

  /** The skeleton (mdex apps/skeleton), beside the framework the project uses. */
  #skeletonDir(): string | null {
    try {
      const runtime = fs.realpathSync(path.join(this.project, "node_modules", "@omnibuilder", "runtime"));
      const dir = path.resolve(runtime, "..", "..", "apps", "skeleton");
      return fs.existsSync(path.join(dir, "specs")) ? dir : null;
    } catch { return null; }
  }

  async #smoke(): Promise<StepResult> {
    const source = this.#skeletonDir();
    if (!source) return { step: "smoke", status: "failed", detail: "the skeleton application isn't found beside the framework (mdex apps/skeleton)" };
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-skeleton-"));
    const modules = path.join(dir, "node_modules");
    const port = await freePort();
    let runner: AppRunner | null = null;   // made once .env is written: it reads the port when it is made
    const scratch = this.#persistenceMode === "postgres" ? await ScratchDatabase.create(this.#env().entries()) : null;
    try {
      fs.cpSync(source, dir, { recursive: true, filter: (f) => !/[\\/](node_modules|logs|evidence)([\\/]|$)|data\.json$/.test(f) });
      fs.symlinkSync(path.join(this.project, "node_modules"), modules, "junction");
      fs.writeFileSync(path.join(dir, ".env"), [`MDE_RUNTIME_PORT=${port}`, "NODE_ENV=development", "AUTH_MODE=local",
        `AUTH_SECRET=${crypto.randomBytes(32).toString("hex")}`, "AUTH_BYPASS=1", `AUTH_DEV_PASSWORD=${crypto.randomBytes(12).toString("base64url")}`, "AUTH_ADMIN_ROLE=admin",
        ...(scratch ? ["MDE_PERSISTENCE=postgres", `DATABASE_URL=${scratch.url}`] : [])].join("\n") + "\n");
      runner = new AppRunner(dir, { log: () => {} });
      await runner.start();
      const results = path.join(dir, "results");
      const ok = withResultsDir(results, () => runner!.test());
      return ok
        ? { step: "smoke", status: "passed", detail: `the skeleton started on port ${port}${scratch ? ` on PostgreSQL (a scratch database, its migrations applied)` : ""} and its tests passed (logins, rules, roles, composition): the framework and its install work` }
        : { step: "smoke", status: "failed", detail: `the framework or its install is broken, not the project: the skeleton's ${failuresIn(results)}` };
    } catch (e) {
      return { step: "smoke", status: "failed", detail: `the skeleton didn't run: ${(e as Error).message} (the framework or its install, not the project)` };
    } finally {
      await runner?.stop().catch(() => {});
      await scratch?.drop().catch(() => {});
      try { fs.rmSync(modules, { force: true }); } catch { /* the link only */ }
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  #envStep(): StepResult {
    const env = this.#env();
    const wrote: string[] = [];
    if (!env.exists) {
      const example = path.join(this.project, ".env.example");
      const lines = fs.existsSync(example) ? fs.readFileSync(example, "utf8") : new Starter({ name: path.basename(this.project), project: this.project }).env().join("\n") + "\n";
      fs.writeFileSync(env.file, lines);
      wrote.push(`.env from ${fs.existsSync(example) ? ".env.example" : "the starter"}`);
    }
    const e = this.#env();
    if (e.get("MDE_PERSISTENCE") !== this.#persistenceMode) {
      const was = e.get("MDE_PERSISTENCE");
      e.set("MDE_PERSISTENCE", this.#persistenceMode, `The stack's persistence (${this.#stack})`);
      wrote.push(`MDE_PERSISTENCE=${this.#persistenceMode}${was ? ` (was ${was}: the stack decides)` : ""}`);
    }
    if (this.#persistenceMode === "postgres" && !e.get("DATABASE_URL") && !e.get("DB_NAME")) {
      e.save();
      return { step: "env", status: "failed", detail: "the mde-runtime-postgres stack needs its database, which only you can give: set DATABASE_URL (postgres://user:password@host:5432/name), or DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD, in .env; the database itself is created when missing" };
    }
    const logins = (this.#design?.userAccounts.length ?? 0) > 0;
    const setIfMissing = (key: string, value: string, comment: string) => { if (e.get(key) === undefined || e.get(key) === "") { e.set(key, value, comment); wrote.push(key); } };
    if (logins) {
      if (e.get("AUTH_MODE") !== "local") { e.set("AUTH_MODE", "local", "Logins: the design has people who sign in (user-account)"); wrote.push("AUTH_MODE=local"); }
      setIfMissing("AUTH_SECRET", crypto.randomBytes(32).toString("hex"), "The key sessions are signed with: this machine's, never committed");
      setIfMissing("NODE_ENV", "development", "Development: the bypass and the development password below work only here");
      setIfMissing("AUTH_BYPASS", "1", "Development: a session per role for the tests (/api/__mde/session), and the login page's user list");
      setIfMissing("AUTH_DEV_PASSWORD", crypto.randomBytes(12).toString("base64url"), "Development: the password of every seeded user who has none");
      const admin = this.#adminRole();
      if (!admin) return { step: "env", status: "failed", detail: "logins are needed, but the seed has no user who is no record ($users) to administer them: add one to app/data/seed.json" };
      setIfMissing("AUTH_ADMIN_ROLE", admin, "The role that manages users");
    } else if (e.get("AUTH_MODE") === undefined) { e.set("AUTH_MODE", "none", "No logins: the design has nobody who signs in"); wrote.push("AUTH_MODE=none"); }
    e.save();
    const mode = e.get("AUTH_MODE");
    return { step: "env", status: "passed", detail: `${wrote.length ? `wrote ${wrote.join(", ")}` : "nothing to write"}; logins ${mode}`, data: { wrote, authMode: mode } };
  }

  /** The administrator's role: the seed's first user who is no record ($users), by its first role. */
  #adminRole(): string | null {
    const env = this.#env().get("AUTH_ADMIN_ROLE");
    if (env) return env;
    const file = path.join(this.project, this.#manifest.app || "app", "data", "seed.json");
    try { const users = JSON.parse(fs.readFileSync(file, "utf8")).$users ?? []; return users.find((u: Json) => u.roles?.length)?.roles?.[0] ?? null; } catch { return null; }
  }

  async #persistence(): Promise<StepResult> {
    const env = this.#env().entries();
    const mode = (env.MDE_PERSISTENCE || "json").toLowerCase();
    if (mode === "json") {
      const data = path.join(this.project, this.#manifest.app || "app", "data");
      fs.mkdirSync(data, { recursive: true });
      const probe = path.join(data, `.prepare-${process.pid}`);
      fs.writeFileSync(probe, ""); fs.rmSync(probe);
      return { step: "persistence", status: "passed", detail: "json: app/data writable", data: { mode } };
    }
    if (mode !== "postgres") return { step: "persistence", status: "failed", detail: `MDE_PERSISTENCE=${mode}: json or postgres` };
    const { default: pg } = await import("pg");
    const config = env.DATABASE_URL ? { connectionString: env.DATABASE_URL } : { host: env.DB_HOST, port: Number(env.DB_PORT || 5432), database: env.DB_NAME, user: env.DB_USER, password: env.DB_PASSWORD };
    if (!env.DATABASE_URL && !env.DB_NAME) return { step: "persistence", status: "failed", detail: "MDE_PERSISTENCE=postgres needs DATABASE_URL, or DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, in .env" };
    let created = false;
    const connect = async (c: Json) => { const client = new pg.Client(c); await client.connect(); return client; };
    let client;
    try { client = await connect(config); }
    catch (e) {
      if ((e as { code?: string }).code !== "3D000") return { step: "persistence", status: "failed", detail: `postgres: can't connect: ${(e as Error).message}` };
      const name = env.DB_NAME || new URL(env.DATABASE_URL).pathname.slice(1);
      const admin = await connect(env.DATABASE_URL ? { connectionString: env.DATABASE_URL.replace(/\/[^/?]*(\?|$)/, "/postgres$1") } : { ...config, database: "postgres" });
      await admin.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`); await admin.end();
      created = true;
      client = await connect(config);
    }
    // MDX's own tables (the users, the history, the business events), as the runtime makes them at start.
    await client.query(`${PostgresDocuments.ddl}\n${PostgresStore.historyDdl}`);
    await client.end();
    const migrations = this.#migrationFiles();
    return { step: "persistence", status: "passed", detail: `postgres: ${created ? "the database created; " : ""}reachable; MDX's own tables ready; ${migrations.length ? `${migrations.length} migration(s) in app/migrations, applied by the runtime at start` : "no migrations yet (app/migrations/*.sql: the agent writes them with the build)"}`, data: { mode, created, migrations } };
  }

  async #port(): Promise<StepResult> {
    const port = Number(this.#env().get("MDE_RUNTIME_PORT") || 3092);
    // A port browsers and fetch refuse (4045 …): the application would start, and nobody could open it. It moves.
    if (BlockedPorts.has(port)) {
      for (let next = port + 1; next < port + 100; next++) {
        if (BlockedPorts.has(next) || (await portInUse(next))) continue;
        const env = this.#env();
        env.set("MDE_RUNTIME_PORT", String(next), `This application's port: ${port} is one browsers and fetch refuse to connect to`);
        env.save();
        return { step: "port", status: "passed", detail: `${port} is a port browsers and fetch refuse; this application moved to ${next} (MDE_RUNTIME_PORT in .env)`, data: { port: next, moved: port, running: false } };
      }
    }
    const runner = new AppRunner(this.project, { log: () => {} });
    const status = await runner.status();
    if (status.status === "running") return { step: "port", status: "passed", detail: `${port}: this application runs there already; the dry run uses it and leaves it running`, data: { port, running: true } };
    if (!(await portInUse(port))) return { step: "port", status: "passed", detail: `${port} free`, data: { port, running: false } };
    // Held by another program (another application, most often): this project moves, the other is left alone.
    for (let next = port + 1; next < port + 100; next++) {
      if (BlockedPorts.has(next) || (await portInUse(next))) continue;
      const env = this.#env();
      env.set("MDE_RUNTIME_PORT", String(next), `This application's port: ${port} was held by another program when mde prepare ran`);
      env.save();
      return { step: "port", status: "passed", detail: `${port} is held by another program; this application moved to ${next} (MDE_RUNTIME_PORT in .env)`, data: { port: next, moved: port, running: false } };
    }
    return { step: "port", status: "failed", detail: `${port} and the 99 ports after it are held by other programs: set a free MDE_RUNTIME_PORT in .env` };
  }

  #migrationFiles(): string[] {
    const dir = path.join(this.project, this.#manifest.app || "app", "migrations");
    return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort() : [];
  }

  async #dryRun(): Promise<StepResult> {
    const postgres = this.#persistenceMode === "postgres";
    if (postgres && !this.#migrationFiles().length) return { step: "dry run", status: "skipped", detail: "on PostgreSQL the application needs its tables first: write the migrations (app/migrations/*.sql), then run mde prepare again" };
    const runner = new AppRunner(this.project, { log: (l) => this.#log(`  ${l}`) });
    const wasRunning = (await runner.status()).status === "running";
    const dataFile = path.join(this.project, this.#manifest.app || "app", "data", "data.json");
    const hadData = postgres ? await DatabaseRecords.any(this.#env().entries()) : fs.existsSync(dataFile);
    const checks: string[] = [];
    const fail = (what: string) => ({ step: "dry run", status: "failed" as const, detail: `${what}${checks.length ? ` (passed before it: ${checks.join(", ")})` : ""}` });
    try {
      if (!wasRunning) await runner.start();
      const url = runner.url;
      const health = await (await fetch(`${url}/health`)).json() as Json;
      if (health.status !== "healthy") return fail(`/health: ${JSON.stringify(health)}`);
      checks.push(`healthy, ${health.entities} entities from the ${health.source}`);
      // with logins, every route but /health needs a session: the logins first, then /meta with one
      let token: string | undefined;
      if (health.auth === "local") {
        const login = await this.#loginChecks(url);
        if (login.error) return fail(login.error);
        checks.push(...login.passed);
        token = login.token;
      }
      const meta = await fetch(`${url}/meta`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!meta.ok) return fail(`/meta answered ${meta.status}`);
      checks.push("/meta");
      try { runner.build({ capture: true }); checks.push("the pages built"); } catch (e) { return fail((e as Error).message); }
      const results = path.join(this.#evidenceDir, "tests");
      const tested = withResultsDir(results, () => runner.test());
      if (!tested) return fail(`the application's ${failuresIn(results)}`);
      checks.push("its tests passed");
      return { step: "dry run", status: "passed", detail: checks.join("; "), data: { url, checks } };
    } finally {
      if (!wasRunning) await runner.stop().catch(() => {});
      // the dry run's records are no one's: the first real start loads the seed afresh
      if (!wasRunning && !hadData) {
        if (postgres) await DatabaseRecords.empty(this.#env().entries()).catch(() => {});
        else fs.rmSync(dataFile, { force: true });
      }
    }
  }

  /** With logins: a session for a role, a read with it, 401 with none, and 403 for a role without a grant. */
  async #loginChecks(url: string): Promise<{ passed: string[]; error?: string; token?: string }> {
    const passed: string[] = [];
    const grants = this.#design?.grants ?? {};
    const entities = this.#design?.entities ?? [];
    const readers = (entity: string): string[] => grants[entity]?.read ?? [];
    const pair = entities.map((e) => ({ entity: e, role: readers(e)[0] })).find((x) => x.role);
    if (!pair) return { passed, error: "no role may read any entity (authorization.json)" };
    const session = await fetch(`${url}/api/__mde/session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: pair.role }) });
    if (!session.ok) return { passed, error: `no session for ${pair.role}: ${session.status} ${await session.text()} (a user holding the role, from the seed)` };
    const { token } = await session.json() as Json;
    passed.push(`a session for ${pair.role}`);
    const read = await fetch(`${url}/api/${pair.entity}`, { headers: { Authorization: `Bearer ${token}` } });
    if (read.status !== 200) return { passed, error: `${pair.role} reading ${pair.entity}: ${read.status}` };
    passed.push(`${pair.role} reads ${pair.entity}`);
    const none = await fetch(`${url}/api/${pair.entity}`);
    if (none.status !== 401) return { passed, error: `a request with no session answered ${none.status}, not 401` };
    passed.push("401 with no session");
    // 403: a user none of whose roles may read an entity (a session for a role is some user holding it, maybe with
    // more roles: /auth/me says which), refused reading it
    const sessions = new Map<string, { token: string; roles: string[] } | null>();
    const sessionFor = async (role: string) => {
      if (!sessions.has(role)) {
        const s = await fetch(`${url}/api/__mde/session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
        if (!s.ok) sessions.set(role, null);
        else {
          const t = (await s.json() as Json).token as string;
          const me = await (await fetch(`${url}/auth/me`, { headers: { Authorization: `Bearer ${t}` } })).json() as Json;
          sessions.set(role, { token: t, roles: me.roles ?? [role] });
        }
      }
      return sessions.get(role)!;
    };
    let refused: { entity: string; role: string } | null = null;
    for (const role of this.#design?.roles ?? []) {
      const entity = entities.find((e) => readers(e).length && !readers(e).includes(role));
      if (!entity) continue;
      const s = await sessionFor(role);
      if (!s || s.roles.some((r) => readers(entity).includes(r))) continue;
      const r = await fetch(`${url}/api/${entity}`, { headers: { Authorization: `Bearer ${s.token}` } });
      if (r.status !== 403) return { passed, error: `${role} (holding ${s.roles.join(", ")}) reading ${entity} answered ${r.status}, not 403` };
      refused = { entity, role };
      break;
    }
    passed.push(refused ? `403 for ${refused.role} on ${refused.entity}` : "no user lacks a read grant: 403 not tried");
    return { passed, token };
  }

  // --- the record --------------------------------------------------------------------------------------------------

  #lastRecord(): Json | null {
    try { return JSON.parse(fs.readFileSync(path.join(this.#evidenceDir, "prepare.json"), "utf8")); } catch { return null; }
  }

  #record(): PrepareReport {
    const report: PrepareReport = { project: this.project, at: new Date().toISOString(), passed: this.#steps.every((s) => s.status === "passed"), steps: this.#steps };
    fs.mkdirSync(this.#evidenceDir, { recursive: true });
    fs.writeFileSync(path.join(this.#evidenceDir, "prepare.json"), JSON.stringify(report, null, 2) + "\n");
    this.#statusLine(report);
    return report;
  }

  /** One line in Status, replaced on each prepare: what was prepared, or what failed. */
  #statusLine(report: PrepareReport) {
    const file = path.join(this.project, this.#manifest.work || "work", "current", "status.md");
    if (!fs.existsSync(file)) return;
    const pick = (name: string) => report.steps.find((s) => s.step === name);
    const env = pick("env")?.data as Json | undefined, install = pick("install")?.data as Json | undefined, persistence = pick("persistence")?.data as Json | undefined;
    const runtime = install?.versions?.["@omnibuilder/runtime"];
    const line = report.passed
      ? `- **Prepared** ${report.at.slice(0, 16).replace("T", " ")} UTC by \`mde prepare\`: ${runtime ? `runtime ${runtime}, ` : ""}installed, persistence ${persistence?.mode ?? "json"}, logins ${env?.authMode ?? "none"}, the skeleton's smoke test and the dry run passed (evidence/prepare/prepare.json). Build on it: don't install, configure or probe the environment.`
      : `- **Not prepared** ${report.at.slice(0, 16).replace("T", " ")} UTC: \`mde prepare\` failed at ${report.steps.find((s) => s.status === "failed")?.step}: ${report.steps.find((s) => s.status === "failed")?.detail}`;
    let text = fs.readFileSync(file, "utf8").replace(/^- \*\*(?:Not prepared|Prepared)\*\* .*\n?/m, "");
    text = /^## Progress\s*$/m.test(text) ? text.replace(/^## Progress\s*\n/m, (m) => `${m}\n${line}\n`) : `${text.trimEnd()}\n\n## Progress\n\n${line}\n`;
    fs.writeFileSync(file, text);
  }
}

/** `fn` run with MDE_RESULTS_DIR set (where mdex-app test writes its JUnit results), then put back. */
function withResultsDir<T>(dir: string, fn: () => T): T {
  const before = process.env.MDE_RESULTS_DIR;
  fs.rmSync(dir, { recursive: true, force: true });
  process.env.MDE_RESULTS_DIR = dir;
  try { return fn(); } finally { if (before === undefined) delete process.env.MDE_RESULTS_DIR; else process.env.MDE_RESULTS_DIR = before; }
}

/** Which tests failed and why, from the JUnit results: "tests failed: <name>: <message>; …", or why there are none. */
function failuresIn(dir: string): string {
  const file = path.join(dir, "app-tests.xml");
  if (!fs.existsSync(file)) return "tests didn't run (no results were written)";
  const xml = fs.readFileSync(file, "utf8");
  const unescape = (t: string) => t.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const failed: string[] = [];
  for (const m of xml.matchAll(/<testcase\b([^>]*)>\s*<failure\b([^>]*)>/g)) {
    const name = unescape(m[1].match(/\bname="([^"]*)"/)?.[1] ?? "a test");
    const lines = unescape(m[2].match(/\bmessage="([^"]*)"/)?.[1] ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    // the test's own message first, then what was compared: "Employee e5 has no manager (1 !== 2)"
    const why = lines.length > 1 ? `${lines[0]} (${lines.slice(1).join(" ")})` : lines[0] ?? "";
    failed.push(`"${name}": ${why.slice(0, 240)}`);
  }
  if (!failed.length) return "tests failed (their results name no failing test)";
  return `${failed.length} test${failed.length === 1 ? "" : "s"} failed: ${failed.slice(0, 5).join("; ")}${failed.length > 5 ? `; and ${failed.length - 5} more` : ""}`;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => { const s = net.createServer(); s.once("error", reject); s.listen(0, "127.0.0.1", () => { const p = (s.address() as net.AddressInfo).port; s.close(() => resolve(p)); }); });
}

function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
    socket.setTimeout(1000, () => { socket.destroy(); resolve(false); });
  });
}

/** A database of its own for the skeleton on PostgreSQL, on the project's server; dropped after. */
class ScratchDatabase {
  readonly url: string;
  readonly #admin: Json;
  readonly #name: string;
  private constructor(url: string, admin: Json, name: string) { this.url = url; this.#admin = admin; this.#name = name; }

  static async create(env: Record<string, string>): Promise<ScratchDatabase> {
    const { default: pg } = await import("pg");
    const base = connectionFrom(env) as Json;
    const name = `mde_smoke_${process.pid}_${crypto.randomBytes(3).toString("hex")}`;
    const admin = base.connectionString ? { connectionString: base.connectionString.replace(/\/[^/?]*(\?|$)/, "/postgres$1") } : { ...base, database: "postgres" };
    const client = new pg.Client(admin);
    await client.connect();
    await client.query(`CREATE DATABASE "${name}"`);
    await client.end();
    const url = base.connectionString
      ? base.connectionString.replace(/\/[^/?]*(\?|$)/, `/${name}$1`)
      : `postgres://${encodeURIComponent(base.user ?? "")}:${encodeURIComponent(base.password ?? "")}@${base.host}:${base.port}/${name}`;
    return new ScratchDatabase(url, admin, name);
  }

  async drop() {
    const { default: pg } = await import("pg");
    const client = new pg.Client(this.#admin);
    await client.connect();
    await client.query(`DROP DATABASE IF EXISTS "${this.#name}" WITH (FORCE)`);
    await client.end();
  }
}

/** The project's database: whether it holds records, and emptied of them (every table but mde_migrations). */
class DatabaseRecords {
  static async #tables(env: Record<string, string>, use: (client: any, tables: string[]) => Promise<unknown>) {
    const { default: pg } = await import("pg");
    const client = new pg.Client(connectionFrom(env));
    await client.connect();
    try {
      const tables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND tablename <> 'mde_migrations'")).rows.map((r: Json) => `"${String(r.tablename).replace(/"/g, '""')}"`);
      return await use(client, tables);
    } finally { await client.end(); }
  }
  static async any(env: Record<string, string>): Promise<boolean> {
    return Boolean(await DatabaseRecords.#tables(env, async (client, tables) => {
      for (const t of tables) if ((await client.query(`SELECT 1 FROM ${t} LIMIT 1`)).rowCount) return true;
      return false;
    }));
  }
  static async empty(env: Record<string, string>) {
    await DatabaseRecords.#tables(env, async (client, tables) => { if (tables.length) await client.query(`TRUNCATE ${tables.join(", ")} CASCADE`); });
  }
}
