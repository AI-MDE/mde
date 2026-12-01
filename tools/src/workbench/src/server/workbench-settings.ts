// The Settings page's server side: reads and saves the Workbench's own configuration file
// (workbench-config.ts) for the whole Workbench process: the plugins, the plugin families, the
// navigation controls shown, and the built-in views turned on.
//
//   GET /api/workbench-settings   what the file says, what this process runs with, and the settings
//   PUT /api/workbench-settings   { plugins?, families?, navigation?, views? } (each { <key>: … }): saved
//
// Plugins and families apply when the Workbench restarts: they are read once, at startup, into
// every project it serves; the answer says when what is saved differs from what runs
// (`restartNeeded`). Navigation and views are the client's: it reads them (`display`) on every
// page load (services/nav-preferences.js), and the Settings page applies them on save.
// The file keeps only what is hidden: "navigation": { "graph": false }, "views": { "timeline": false }.
//
// Saved where the configuration is read from (configTargetFor): --config / MDE_WORKBENCH_CONFIG,
// else workbench.config.json in the folder the Workbench was started for (created when missing).
// Only these four keys are written; every other key in the file (port, host, accessRoot, folders,
// site, comments) is kept as it is. A value that is not allowed is refused (400), plugins and
// families checked the same way startup reads them (settingsFrom). A read-only site saves nothing (403).
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "./http.ts";
import { FamilyClass, FamilySwitches } from "./families.ts";
import { configTargetFor, settingsFrom, type WorkbenchConfig, type WorkbenchPlugins } from "./workbench-config.ts";

export const SettingKind = { Boolean: "boolean", Choice: "choice" } as const;
export type SettingKind = typeof SettingKind[keyof typeof SettingKind];

export interface PluginSetting {
  key: keyof WorkbenchPlugins;
  label: string;
  description: string;
  kind: SettingKind;
  choices?: { value: string; label: string }[];
}

/** The plugins the page offers, in its order, with what each does. */
export const PLUGIN_SETTINGS: PluginSetting[] = [
  { key: "edit", label: "Editing", kind: SettingKind.Boolean,
    description: "The edit icon and every write. Off, the Workbench is read-only, except annotations, notes, reviews and AI Assist." },
  { key: "changedFiles", label: "File watching", kind: SettingKind.Boolean,
    description: "Watches the project for changes: the changed-files list and live refresh of the tree and open page." },
  { key: "aiAssist", label: "AI Assist", kind: SettingKind.Choice,
    description: "Live calls the configured AI; Demo answers with the prompt it would send; Off hides AI Assist (and switches its family off).",
    choices: [{ value: "live", label: "Live" }, { value: "demo", label: "Demo" }, { value: "off", label: "Off" }] },
  { key: "searchIndex", label: "Content search", kind: SettingKind.Choice,
    description: "Search inside files. Memory builds the index in the background on load; Disk also keeps it on this machine so a restart re-reads only what changed; Off searches names only.",
    choices: [{ value: "memory", label: "Memory" }, { value: "disk", label: "Disk" }, { value: "off", label: "Off" }] },
  { key: "logs", label: "Log files", kind: SettingKind.Boolean,
    description: "Writes logs/workbench.log and .server.log. Off, the console only." },
];

/**
 * A control of the Workbench's chrome that may be hidden: `selector` names its elements in
 * public/workbench/index.html (the client hides them with a stylesheet, services/nav-preferences.js).
 */
export interface NavControlSetting { key: string; label: string; description: string; family: string; selector: string; }

/** The navigation controls the page offers, in their order on the screen. */
export const NAV_CONTROLS: NavControlSetting[] = [
  { key: "projectSwitcher", label: "Project switcher", family: "shell", selector: ".project-switcher",
    description: "The folder button at the top left: switch project, open a folder or a GitHub repository." },
  { key: "reviewPicker", label: "Review picker", family: "review", selector: ".review-picker-wrap",
    description: "The active review, at the top." },
  { key: "search", label: "Search box", family: "shell", selector: ".header-search",
    description: "Search names and contents, at the top." },
  { key: "currentUser", label: "Current user", family: "shell", selector: ".current-user-wrap",
    description: "The user and role you act as, at the top right." },
  { key: "timeline", label: "Timeline button", family: "review", selector: "#timelineNav", description: "Above the tree." },
  { key: "reviews", label: "Reviews list", family: "review", selector: "#reviewsNav, #reviewsNavChildren", description: "Above the tree." },
  { key: "releases", label: "Releases list", family: "review", selector: "#releasesNav, #releasesNavChildren", description: "Above the tree." },
  { key: "gitIssues", label: "Git Issues list", family: "review", selector: "#gitIssuesNav, #gitIssuesNavChildren", description: "Above the tree." },
  { key: "notesCount", label: "Notes count", family: "annotations", selector: "#annotationCountBtn",
    description: "The page annotations count above the tree." },
  { key: "treeFilter", label: "Tree filter", family: "shell", selector: ".tree-filter",
    description: "Find by name and filter by type, above the tree." },
  { key: "types", label: "Types button", family: "shell", selector: "#typesNav", description: "In the buttons below the tree." },
  { key: "tags", label: "Tags button", family: "shell", selector: "#tagsNav", description: "In the buttons below the tree." },
  { key: "graph", label: "Graph button", family: "shell", selector: "#graphNav", description: "In the buttons below the tree." },
  { key: "theme", label: "Theme selector", family: "shell", selector: ".theme-toggle", description: "In the footer." },
];

/**
 * A built-in view that may be turned off: `key` is its id in the client's view registry
 * (services/view-registry.js), `links` the selector of what opens it (buttons, tree entries), hidden
 * with it. Opened anyway (a bookmark, a link), it says it is turned off.
 */
export interface ViewSetting { key: string; label: string; description: string; family: string; links: string; }

/** The built-in views the page offers. */
export const VIEW_SETTINGS: ViewSetting[] = [
  { key: "types", label: "Types", family: "shell", links: "#typesNav", description: "Every concept type in the project, with its concepts." },
  { key: "tags", label: "Tags", family: "shell", links: "#tagsNav", description: "The concepts by tag." },
  { key: "graph", label: "Graph", family: "shell", links: "#graphNav", description: "The concepts and their links, as a graph." },
  { key: "timeline", label: "Timeline", family: "review", links: "#timelineNav", description: "The project's history: commits, reviews, releases, work." },
  { key: "current", label: "Current changes", family: "review", links: "#currentNav", description: "What changed since the last release." },
  { key: "releases", label: "Releases", family: "review", links: "#releasesNav, #releasesNavChildren", description: "The project's releases." },
  { key: "annotations", label: "Annotations", family: "annotations", links: "#annotationCountBtn", description: "Every page annotation, in one list." },
  { key: "roles", label: "Roles", family: "engineering-views", links: ".file-row[data-review-file-row^=\"roles:\"]", description: "The application's roles, from the tree." },
  { key: "notes", label: "Notes", family: "engineering-views", links: ".file-row[data-review-file-row=\"notes:\"]", description: "The project's notes, from the tree." },
];

interface SettingsValues { plugins: WorkbenchPlugins; families: Record<string, boolean>; }

/** What is shown: { navigation: { <control>: boolean }, views: { <view>: boolean } }, every key present. */
export interface DisplayValues { navigation: Record<string, boolean>; views: Record<string, boolean>; }

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export class WorkbenchSettings {
  private readonly config: WorkbenchConfig;
  private readonly file: string;

  /** `config`: what this process runs with; `cliArgs`: how it was started (where its file is). */
  constructor(config: WorkbenchConfig, cliArgs: { config?: unknown; project?: unknown }) {
    this.config = config;
    this.file = config.file ?? configTargetFor(cliArgs).file;
  }

  get canSave(): boolean { return !this.config.site; }

  describe() {
    const raw = this.readRaw();
    const saved = WorkbenchSettings.valuesOf(settingsFrom(raw, false, this.file));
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
      display: WorkbenchSettings.displayOf(raw),
      navigation: NAV_CONTROLS,
      views: VIEW_SETTINGS,
      plugins: PLUGIN_SETTINGS,
      families: this.config.families.describe().families
        .filter((family) => family.class !== FamilyClass.Core)
        .map(({ id, class: kind, label }) => ({ id, class: kind, label })),
    };
  }

  /**
   * Merges the change into the file's plugins, families, navigation and views, checks it, and
   * writes the file.
   */
  save(change: { plugins?: Record<string, unknown>; families?: Record<string, unknown>; navigation?: Record<string, unknown>; views?: Record<string, unknown> }) {
    if (!this.canSave) throw Object.assign(new Error("This Workbench is a read-only site: its settings are not changed here."), { status: 403 });
    if (!change || typeof change !== "object") throw badRequest("Send { plugins, families, navigation, views }.");
    const known = new Set(PLUGIN_SETTINGS.map((setting) => setting.key as string));
    for (const key of Object.keys(change.plugins || {})) if (!known.has(key)) throw badRequest(`Not a Workbench plugin: ${key}`);
    WorkbenchSettings.checkSwitches(change.navigation, NAV_CONTROLS, "navigation control");
    WorkbenchSettings.checkSwitches(change.views, VIEW_SETTINGS, "view");
    const raw = this.readRaw();
    const next = {
      ...raw,
      plugins: { ...(raw.plugins || {}), ...(change.plugins || {}) },
      families: { ...(raw.families || {}), ...(change.families || {}) },
      ...WorkbenchSettings.switchesOf("navigation", raw.navigation, change.navigation),
      ...WorkbenchSettings.switchesOf("views", raw.views, change.views),
    };
    try { settingsFrom(next, false, this.file); }
    catch (error) { throw badRequest((error as Error).message); }
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n");
    fs.renameSync(tmp, this.file);
    return this.describe();
  }

  /** GET and PUT /api/workbench-settings; false for any other request. */
  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (url.pathname !== "/api/workbench-settings") return false;
    try {
      if (req.method === "GET") { send(res, 200, this.describe()); return true; }
      if (req.method === "PUT") { send(res, 200, this.save(await body(req))); return true; }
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

  // Navigation controls and views shown or not, from the file: absent (or not false) is shown.
  static displayOf(raw: any): DisplayValues {
    const shown = (given: unknown, key: string) => !(given && typeof given === "object" && (given as Record<string, unknown>)[key] === false);
    return {
      navigation: Object.fromEntries(NAV_CONTROLS.map((control) => [control.key, shown(raw?.navigation, control.key)])),
      views: Object.fromEntries(VIEW_SETTINGS.map((view) => [view.key, shown(raw?.views, view.key)])),
    };
  }

  // Only the keys offered, and only true or false.
  private static checkSwitches(given: unknown, offered: { key: string }[], what: string) {
    if (given === undefined) return;
    if (!given || typeof given !== "object" || Array.isArray(given)) throw badRequest(`Send the ${what}s as { <key>: true | false }.`);
    const keys = new Set(offered.map((item) => item.key));
    for (const [key, value] of Object.entries(given)) {
      if (!keys.has(key)) throw badRequest(`Not a Workbench ${what}: ${key}`);
      if (typeof value !== "boolean") throw badRequest(`The ${what} ${key} is true or false, not ${JSON.stringify(value)}.`);
    }
  }

  // The file keeps only what is hidden ({ <key>: false }): shown is the default. Nothing hidden, no
  // key (undefined is left out when the file is written).
  private static switchesOf(name: string, saved: unknown, change: Record<string, unknown> | undefined) {
    const merged = { ...(saved && typeof saved === "object" ? saved as Record<string, unknown> : {}), ...(change || {}) };
    const hidden = Object.fromEntries(Object.entries(merged).filter(([, value]) => value === false));
    return { [name]: Object.keys(hidden).length ? hidden : undefined };
  }

  private static valuesOf({ plugins, families }: { plugins: WorkbenchPlugins; families: FamilySwitches }): SettingsValues {
    return {
      plugins: { ...plugins },
      families: Object.fromEntries(families.describe().families.filter((f) => f.class !== FamilyClass.Core).map((f) => [f.id, f.on])),
    };
  }
}
