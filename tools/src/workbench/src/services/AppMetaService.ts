// The running application, as it says itself (specs/design/workbench/running-app.md): its /health, its /meta and the
// parts it lists, its /model, and an entity's records, read from its runtime. GET only, of those paths alone; it never
// starts the application (that is the App Runner's).
//
//   read(path)   { running, status, ms, body }: the application's answer, or running: false when nothing answers
//   pages()      every page the application draws, built as its pages build them (@omnibuilder/pages' templatePages, from
//                /model and /meta/ui, saved layouts applied), with who may use each (the catalog)
//
// It reads as the Workbench: with the token the runtime wrote beside its log at its start, so every record is seen.
// With no token, as the application's super-user role when /meta names one.
import fs from "node:fs";
import path from "node:path";
import { RuntimeAddress } from "./RuntimeAddress.ts";

const BYPASS_HEADER = "x-mde-bypass-authorization";
const TIMEOUT_MS = 4000;

export type AppAnswer = { running: boolean; status: number; ms: number; url: string; body: unknown; error?: string };

export class AppMetaService {
  /** The paths read: the application's own description, its model, and an entity's records. */
  static readonly PATHS: RegExp[] = [/^\/health$/, /^\/meta(\/[a-z0-9-]+){0,3}$/, /^\/model$/, /^\/api\/[A-Z][A-Za-z0-9]*$/];

  readonly #project: string;
  readonly #logFile: string;
  #superUserRole: string | null = null;

  constructor(ctx: { appConfigDir: string; runtimeEnvironment: Record<string, string | undefined>; runtimeLogFile: string }) {
    this.#project = ctx.appConfigDir;
    this.#logFile = ctx.runtimeLogFile;
  }

  /** Where the application runs: its .env read each time, so a port changed after the project opened is the one read. */
  get #url(): URL { return RuntimeAddress.of(this.#project); }
  get url(): string { return this.#url.origin; }

  static allowed(pathname: string): boolean { return AppMetaService.PATHS.some((p) => p.test(pathname)); }

  async read(pathname: string): Promise<AppAnswer> {
    if (!AppMetaService.allowed(pathname)) throw Object.assign(new Error(`${pathname}: not read from the application (only /health, /meta, /model, /api/<Entity>)`), { status: 400 });
    const started = Date.now();
    try {
      const r = await fetch(new URL(pathname, this.#url), { headers: this.#headers(), signal: AbortSignal.timeout(TIMEOUT_MS) });
      const body = await r.json().catch(() => null);
      if (pathname === "/meta" && r.ok) this.#superUserRole = (body as { superUserRole?: string })?.superUserRole ?? null;
      return { running: true, status: r.status, ms: Date.now() - started, url: this.url, body };
    } catch (e) {
      return { running: false, status: 0, ms: Date.now() - started, url: this.url, body: null, error: (e as Error).message };
    }
  }

  /** Every page the application draws, by id, with who may use it; or why they could not be built. */
  async pages(): Promise<{ running: boolean; url: string; pages?: Record<string, unknown>; error?: string }> {
    if (this.#superUserRole === null) await this.read("/meta");
    const [model, ui, catalog] = await Promise.all([this.read("/model"), this.read("/meta/ui"), this.read("/meta/ui/catalog")]);
    if (!model.running) return { running: false, url: this.url, error: model.error };
    if (model.status !== 200) return { running: true, url: this.url, error: `GET /model: ${model.status}` };
    let framework: { RuntimeModel: { from(m: unknown): unknown }; templatePages(model: unknown, ui: unknown): Record<string, unknown> };
    try { framework = await import("@omnibuilder/pages/runtime" as string); }
    catch { return { running: true, url: this.url, error: "The pages framework is not installed in the Workbench: run npm install in the tools folder (it adds @omnibuilder/pages)." }; }
    const def = (ui.status === 200 ? ui.body : {}) as { pages?: unknown; profiles?: unknown; layouts?: Record<string, { layout: unknown; panels?: Record<string, unknown> }> };
    const m = framework.RuntimeModel.from(model.body);
    // The pages its templates make, as the application's RuntimeApp builds them: the built-in ones first (dashboards,
    // profiles), then any registered. (Templates the application registers in its own browser code aren't known here.)
    const built = framework.templatePages(m, def) as Record<string, { panels?: Record<string, unknown> }>;
    const roles = new Map(((catalog.body as { pages?: { id: string; roles?: string[] }[] })?.pages ?? []).map((p) => [p.id, p.roles ?? []]));
    const pages = Object.fromEntries(Object.entries(built).map(([id, page]) => {
      const saved = def.layouts?.[id];
      const drawn = saved ? { ...page, layout: saved.layout, panels: { ...page.panels, ...(saved.panels ?? {}) }, saved: true } : page;
      return [id, { ...drawn, roles: roles.get(id) ?? [] }];
    }));
    return { running: true, url: this.url, pages };
  }

  // As the Workbench (its token), else as the super-user role the application names.
  #headers(): Record<string, string> {
    const token = this.#token();
    if (token) return { Accept: "application/json", [BYPASS_HEADER]: token };
    return { Accept: "application/json", ...(this.#superUserRole ? { "x-role": this.#superUserRole } : {}) };
  }

  // The token the runtime wrote beside its log at its start: where the Workbench keeps the log, or the application's
  // own logs folder (an application its App Runner started). The newest, when both are there.
  #token(): string | null {
    const manifest = (() => { try { return JSON.parse(fs.readFileSync(path.join(this.#project, "mde.json"), "utf8")) as { app?: string }; } catch { return {}; } })();
    const places = [path.dirname(this.#logFile), path.join(path.resolve(this.#project, manifest.app ?? "app"), "logs")].map((d) => path.join(d, ".runtime-token"));
    const found = places.filter((f) => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
    try { return found ? fs.readFileSync(found, "utf8").trim() || null : null; } catch { return null; }
  }
}
