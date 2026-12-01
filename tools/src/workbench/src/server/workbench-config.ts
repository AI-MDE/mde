import fs from "node:fs";
import path from "node:path";
import { FamilyId, FamilySwitches } from "./families.ts";
import { isSearchIndexMode, SearchIndexMode } from "../services/ContentSearch.ts";

// The Workbench's own configuration: one file for the Workbench process, applying to every project
// it serves (a project's workbench.json configures that project; this configures the Workbench).
// It switches the Workbench's optional plugins on and off:
//
//   {
//     "port": 3091,              // the Workbench's port: --port wins over it, it wins over MDE_WORKBENCH_PORT (read by the CLI)
//     "host": "0.0.0.0",         // the address it listens on, the same way (MDE_WORKBENCH_HOST)
//     "site": false,              // the preset: true switches every plugin below off (AI Assist to demo)
//     "plugins": {
//       "changedFiles": true,     // file watching: the changed-files list and live refresh
//       "edit": true,             // the edit icon and every write, but annotations, notes, reviews and AI Assist
//       "aiAssist": "live",       // "live", "demo" (answers with the prompt, calls no AI), or "off"
//       "logs": true,             // log files (logs/workbench.log, .server.log); off, the console only
//       "searchIndex": "memory"   // content search (services/ContentSearch.ts): "memory" (built in the
//                                 // background on load), "disk" (also kept in ~/.mdex/cache, so a restart
//                                 // re-reads only what changed), or "off" (names only)
//     },
//     "families": {               // the plugin families (src/workbench/families.json): false turns one
//       "review": false           // off, client and server; absent, it is on. The core ("shell") cannot
//     },                          // be. "ai-assist": false and "aiAssist": "off" are the same switch.
//     "navigation": {             // navigation controls hidden (workbench-settings.ts NAV_CONTROLS);
//       "graph": false            // absent, shown. Read by the client on each page load, no restart.
//     },
//     "views": {                  // built-in views turned off (workbench-settings.ts VIEW_SETTINGS),
//       "timeline": false         // with what opens them; the same, no restart.
//     },
//     "accessRoot": "C:/work/apps",   // only projects inside this folder are served
//     "folders": ["hr", "crm"]        // only these project folders (relative to accessRoot, or to this file)
//   }
//
// Access: with neither accessRoot nor folders, any project may be opened. With folders, only those;
// with only accessRoot, any project inside it. The picker and the project switcher list only what
// is allowed, and anything else answers "not found".
//
// Where it is read from: --config <file>, else MDE_WORKBENCH_CONFIG, else workbench.config.json in
// the folder the Workbench was started for. No file: every plugin on. `mde workbench --site` (or
// MDE_WORKBENCH_SITE=1) turns the preset on whatever the file says.

export type AiAssistMode = "live" | "demo" | "off";
export interface WorkbenchPlugins { changedFiles: boolean; edit: boolean; aiAssist: AiAssistMode; logs: boolean; searchIndex: SearchIndexMode; }
export interface WorkbenchConfig {
  file: string | null; site: boolean; plugins: WorkbenchPlugins;
  /** Which plugin families are on (families.json). The `site` preset does not change them. */
  families: FamilySwitches;
  accessRoot: string | null; folders: string[];
  /** Whether a project (its folder, or its mde.json) may be served. */
  allows(project: string): boolean;
}

const ALL_ON: WorkbenchPlugins = { changedFiles: true, edit: true, aiAssist: "live", logs: true, searchIndex: SearchIndexMode.Memory };
// A site writes nothing on its machine, so its content search stays in memory.
const SITE: WorkbenchPlugins = { changedFiles: false, edit: false, aiAssist: "demo", logs: false, searchIndex: SearchIndexMode.Memory };

export function configFileFor(cliArgs: { config?: unknown; project?: unknown }): string | null {
  const target = configTargetFor(cliArgs);
  return target.named || fs.existsSync(target.file) ? target.file : null;
}

/**
 * The file this Workbench's configuration is (or would be) read from: --config or
 * MDE_WORKBENCH_CONFIG (named), else workbench.config.json in the folder it was started for, which
 * need not exist yet. The Settings page (workbench-settings.ts) saves there.
 */
export function configTargetFor(cliArgs: { config?: unknown; project?: unknown }): { file: string; named: boolean } {
  const explicit = (typeof cliArgs.config === "string" && cliArgs.config) || process.env.MDE_WORKBENCH_CONFIG;
  if (explicit) return { file: path.resolve(explicit), named: true };
  const folder = typeof cliArgs.project === "string" && cliArgs.project ? path.resolve(cliArgs.project) : process.cwd();
  return { file: path.join(folder, "workbench.config.json"), named: false };
}

export function loadWorkbenchConfig(cliArgs: { config?: unknown; project?: unknown; site?: unknown }): WorkbenchConfig {
  const file = configFileFor(cliArgs);
  let raw: any = {};
  if (file) {
    // A named file that is missing or unreadable is an error to fix, not a silent "all on".
    try { raw = JSON.parse(fs.readFileSync(file, "utf8")); }
    catch (error) { throw new Error(`Workbench configuration ${file} could not be read: ${(error as Error).message}`); }
  }
  const base = file ? path.dirname(file) : process.cwd();
  const accessRoot = typeof raw.accessRoot === "string" && raw.accessRoot.trim() ? path.resolve(base, raw.accessRoot) : null;
  const folders: string[] = Array.isArray(raw.folders) ? raw.folders.filter((x: unknown) => typeof x === "string" && x.trim()).map((x: string) => path.resolve(accessRoot || base, x)) : [];
  const same = (a: string, b: string) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
  const inside = (root: string, p: string) => { const r = path.relative(root, p); return r === "" || (!r.startsWith("..") && !path.isAbsolute(r)); };
  const allows = (project: string) => {
    const resolved = path.resolve(project);
    const folder = path.basename(resolved).toLowerCase() === "mde.json" ? path.dirname(resolved) : resolved;
    if (folders.length) return folders.some((f) => same(f, folder));
    return accessRoot ? inside(process.platform === "win32" ? accessRoot.toLowerCase() : accessRoot, process.platform === "win32" ? folder.toLowerCase() : folder) : true;
  };
  const access = { accessRoot, folders, allows };
  const site = cliArgs.site === true || cliArgs.site === "true" || process.env.MDE_WORKBENCH_SITE === "1" || raw.site === true;
  const { plugins, families } = settingsFrom(raw, site, file);
  return { file, site, plugins, families, ...access };
}

/**
 * The plugins and families a configuration file's contents give (with the `site` preset, every
 * plugin to the preset's). Throws on a value that is not allowed. Startup and the Settings page
 * (workbench-settings.ts) read a file the same way.
 */
export function settingsFrom(raw: any, site: boolean, file: string | null): { plugins: WorkbenchPlugins; families: FamilySwitches } {
  let plugins: WorkbenchPlugins;
  if (site) plugins = { ...SITE };
  else {
    const given = raw?.plugins || {};
    const flag = (key: "changedFiles" | "edit" | "logs") => (typeof given[key] === "boolean" ? given[key] : ALL_ON[key]);
    const aiAssist: AiAssistMode = ["live", "demo", "off"].includes(given.aiAssist) ? given.aiAssist : ALL_ON.aiAssist;
    const searchIndex = given.searchIndex === undefined ? ALL_ON.searchIndex : given.searchIndex;
    if (!isSearchIndexMode(searchIndex)) throw new Error(`Workbench configuration ${file}: plugins.searchIndex must be "memory", "disk" or "off", not ${JSON.stringify(searchIndex)}.`);
    plugins = { changedFiles: flag("changedFiles"), edit: flag("edit"), aiAssist, logs: flag("logs"), searchIndex };
  }
  // "aiAssist": "off" and "families": { "ai-assist": false } are one switch: either turns the other off.
  let families: FamilySwitches;
  try { families = FamilySwitches.fromConfig(raw?.families, plugins.aiAssist === "off" ? [FamilyId.AiAssist] : []); }
  catch (error) { throw new Error(`Workbench configuration ${file}: ${(error as Error).message}`); }
  if (!families.isOn(FamilyId.AiAssist)) plugins = { ...plugins, aiAssist: "off" };
  return { plugins, families };
}
