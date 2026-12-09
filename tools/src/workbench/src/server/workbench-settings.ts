// The Settings page's server side: reads and saves the Workbench's own configuration file
// (workbench-config.ts) for the whole Workbench process, arranged by component
// (specs/design/workbench/settings.md). It names no component: each family declares its settings and
// the views it can turn off in families.json (family-settings.ts reads and checks them); the tools are
// the page's (tool-layout.ts).
//
//   GET /api/workbench-settings   what the file says, what this process runs with, each component's declarations
//   PUT /api/workbench-settings   { plugins?, families?, views?, tools? }: saved
//
// Settings ("plugins") and families are read into every project the Workbench serves when the
// project is built. Given an `apply` hook (main.ts), saving them applies them at once: the running
// configuration takes the saved values and the hook drops the built projects, so each is built
// again, with them, on its next request (the page reloads). Without one (tests), they apply when
// the Workbench restarts, and the answer says when what is saved differs from what runs
// (`restartNeeded`). Views and tools are the client's: it reads them (`display`) on every page load
// (services/nav-preferences.js), and the Settings page applies them on save.
// The file keeps only what differs: "views": { "<view>": false }; "tools" only what differs from
// each tool's own place, sent whole. The older "navigation" key (controls the core hid by its own
// selectors) is read as hidden tools, and the next save drops it.
//
// Saved where the configuration is read from (configTargetFor): --config / MDE_WORKBENCH_CONFIG,
// else workbench.config.json in the folder the Workbench was started for (created when missing).
// Only these keys are written; every other key in the file (port, host, accessRoot, folders,
// site, comments) is kept as it is. A value that is not allowed is refused (400), checked the same
// way startup reads it (settingsFrom). A read-only site saves nothing (403).
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "./http.ts";
import { FamilyClass, FamilySwitches, type FamilyManifest } from "./families.ts";
import { DeclaredSettings } from "./family-settings.ts";
import { configTargetFor, settingsFrom, type WorkbenchConfig, type WorkbenchPlugins } from "./workbench-config.ts";
import { ToolBlock, ToolLayoutSettings, type ToolArrangement } from "./tool-layout.ts";

interface SettingsValues { plugins: Record<string, unknown>; families: Record<string, boolean>; }

/** What is shown: { views: { <view>: boolean } }, every declared view present; and the tools' arrangement (only what differs). */
export interface DisplayValues { views: Record<string, boolean>; tools: ToolArrangement; }

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export class WorkbenchSettings {
  private readonly config: WorkbenchConfig;
  private readonly file: string;
  private readonly apply: (() => Promise<void>) | null;
  private applying: Promise<void> | null = null;

  /**
   * `config`: what this process runs with; `cliArgs`: how it was started (where its file is);
   * `apply`: called after settings or families are saved and put in `config`, to rebuild what read them.
   */
  constructor(config: WorkbenchConfig, cliArgs: { config?: unknown; project?: unknown }, apply: (() => Promise<void>) | null = null) {
    this.config = config;
    this.file = config.file ?? configTargetFor(cliArgs).file;
    this.apply = apply;
  }

  get canSave(): boolean { return !this.config.site; }

  private get manifest(): FamilyManifest { return this.config.families.manifest; }

  describe() {
    const raw = this.readRaw();
    const saved = WorkbenchSettings.valuesOf(settingsFrom(raw, false, this.file, this.manifest));
    const running = WorkbenchSettings.valuesOf({ plugins: this.config.plugins, families: this.config.families });
    return {
      file: this.file,
      exists: fs.existsSync(this.file),
      site: this.config.site,
      canSave: this.canSave,
      saved,
      running,
      restartNeeded: JSON.stringify(saved) !== JSON.stringify(running),
      // Shown or not: read by the client on every page load, so no restart.
      display: this.displayOf(raw),
      // Each component, the core first, with what it declares: the Settings page draws one group each.
      components: this.manifest.families.map((family) => ({
        id: family.id, class: family.class, label: family.label, on: this.config.families.isOn(family.id),
        switch: family.switch, settings: family.settings || [], views: family.views || [],
      })),
      // Every view that can be turned off, with its family: the client hides what opens one that is off.
      views: this.manifest.allViews().map(({ family, view }) => ({ ...view, family: family.id })),
      toolBlocks: Object.values(ToolBlock),
    };
  }

  /** Merges the change into the file's settings, families, views and tools, checks it, and writes the file. */
  save(change: { plugins?: unknown; families?: Record<string, unknown>; views?: unknown; tools?: unknown; navigation?: unknown }) {
    if (!this.canSave) throw Object.assign(new Error("This Workbench is a read-only site: its settings are not changed here."), { status: 403 });
    if (!change || typeof change !== "object") throw badRequest("Send { plugins, families, views, tools }.");
    if (change.navigation !== undefined) throw badRequest("The header's, footer's and right panel's controls are tools now: send them in \"tools\".");
    const plugins = new DeclaredSettings(this.manifest).check(change.plugins);
    const viewKeys = this.manifest.allViews().map(({ view }) => view.key);
    WorkbenchSettings.checkSwitches(change.views, viewKeys, "view");
    const raw = this.readRaw();
    // The tools' arrangement is sent whole: what it leaves out is back in its own place. Not sent,
    // the file's is kept, with what its older "navigation" hid.
    const tools = change.tools === undefined ? ToolLayoutSettings.fromConfig(raw) : ToolLayoutSettings.check(change.tools);
    const next = {
      ...raw,
      plugins: { ...(raw.plugins || {}), ...plugins },
      families: { ...(raw.families || {}), ...(change.families || {}) },
      views: WorkbenchSettings.switchesOf(raw.views, change.views, viewKeys),
      tools: ToolLayoutSettings.forFile(tools),
      navigation: undefined,
    };
    let settings: ReturnType<typeof settingsFrom>;
    try { settings = settingsFrom(next, false, this.file, this.manifest); }
    catch (error) { throw badRequest((error as Error).message); }
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n");
    fs.renameSync(tmp, this.file);
    const differs = JSON.stringify(WorkbenchSettings.valuesOf(settings)) !== JSON.stringify(WorkbenchSettings.valuesOf(this.config));
    if (this.apply && differs) {
      // Applied at once: the running configuration is the saved one, and what read it is rebuilt.
      this.config.plugins = settings.plugins;
      this.config.families = settings.families;
      this.applying = this.apply();
    }
    return { ...this.describe(), applied: Boolean(this.applying) };
  }

  /** GET and PUT /api/workbench-settings; false for any other request. */
  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (url.pathname !== "/api/workbench-settings") return false;
    try {
      if (req.method === "GET") { send(res, 200, this.describe()); return true; }
      if (req.method === "PUT") {
        const saved = this.save(await body(req));
        // The projects are dropped before the answer, so the page's reload builds them anew.
        if (this.applying) { const applying = this.applying; this.applying = null; await applying; }
        send(res, 200, saved);
        return true;
      }
      send(res, 405, { error: "GET or PUT" });
    } catch (error) {
      send(res, (error as { status?: number }).status || 500, { error: (error as Error).message });
    }
    return true;
  }

  // The file's contents; {} when there is none yet. A file that is not JSON is an error to fix by
  // hand, never overwritten.
  private readRaw(): any {
    if (!fs.existsSync(this.file)) return {};
    try { return JSON.parse(fs.readFileSync(this.file, "utf8")) || {}; }
    catch (error) { throw Object.assign(new Error(`${this.file} could not be read: ${(error as Error).message}`), { status: 409 }); }
  }

  // Views shown or not, from the file (absent, or not false, is shown); the tools' arrangement.
  private displayOf(raw: any): DisplayValues {
    const off = (key: string) => raw?.views && typeof raw.views === "object" && raw.views[key] === false;
    return {
      views: Object.fromEntries(this.manifest.allViews().map(({ view }) => [view.key, !off(view.key)])),
      tools: ToolLayoutSettings.fromConfig(raw),
    };
  }

  // Only the keys declared, and only true or false.
  private static checkSwitches(given: unknown, keys: string[], what: string) {
    if (given === undefined) return;
    if (!given || typeof given !== "object" || Array.isArray(given)) throw badRequest(`Send the ${what}s as { <key>: true | false }.`);
    const known = new Set(keys);
    for (const [key, value] of Object.entries(given)) {
      if (!known.has(key)) throw badRequest(`Not a Workbench ${what}: ${key}`);
      if (typeof value !== "boolean") throw badRequest(`The ${what} ${key} is true or false, not ${JSON.stringify(value)}.`);
    }
  }

  // The file keeps only what is off ({ <key>: false }): on is the default. Nothing off, no key
  // (undefined is left out when the file is written). Only keys still declared are kept: one no
  // family declares any more is dropped on the next save.
  private static switchesOf(saved: unknown, change: unknown, keys: string[]) {
    const known = new Set(keys);
    const merged = { ...(saved && typeof saved === "object" ? saved as Record<string, unknown> : {}), ...(change && typeof change === "object" ? change as Record<string, unknown> : {}) };
    const off = Object.fromEntries(Object.entries(merged).filter(([key, value]) => value === false && known.has(key)));
    return Object.keys(off).length ? off : undefined;
  }

  private static valuesOf({ plugins, families }: { plugins: WorkbenchPlugins; families: FamilySwitches }): SettingsValues {
    return {
      plugins: { ...plugins },
      families: Object.fromEntries(families.describe().families.filter((f) => f.class !== FamilyClass.Core).map((f) => [f.id, f.on])),
    };
  }
}
