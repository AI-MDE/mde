import fs from "node:fs";
import path from "node:path";
import { canonicalPath, withinRoot } from "./root-boundary.mjs";
import { FamilyManifest, FamilySwitches } from "./families.ts";
import { DeclaredSettings } from "./family-settings.ts";
import { type SearchIndexMode } from "../services/ContentSearch.ts";

// The Workbench's own configuration: one file for the Workbench process, applying to every project
// it serves (a project's workbench.json configures that project; this configures the Workbench).
// It switches the Workbench's optional plugins on and off:
//
//   {
//     "port": 3091,              // the Workbench's port: --port wins over it, it wins over MDE_WORKBENCH_PORT (read by the CLI)
//     "host": "0.0.0.0",         // the address it listens on, the same way (MDE_WORKBENCH_HOST)
//     "site": false,              // the preset: true switches every plugin below off (AI Assist to demo)
//     "plugins": {               // the settings the families declare (families.json "settings",
//                                 // family-settings.ts); these are the core's and AI Assist's:
//       "changedFiles": true,     // file watching: the changed-files list and live refresh (off by default)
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
//     "views": {                  // views turned off (each family's "views" in families.json), with
//       "timeline": false         // what opens them. Read by the client on each page load, no restart.
//     },
//     "tools": {                  // the customizer (tool-layout.ts): the tools in the page's blocks,
//       "document-tools": {       // only what differs from their own place; the same, no restart.
//         "core.contents": { "order": 5 }, "entity-data-live": { "hidden": true }
//       }
//     },                          // (an older "navigation": { "search": false } is read as hidden tools)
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


export function configFileFor(cliArgs: { config?: unknown; project?: unknown; root?: unknown }): string | null {
  const target = configTargetFor(cliArgs);
  return target.named || fs.existsSync(target.file) ? target.file : null;
}

/**
 * The file this Workbench's configuration is (or would be) read from: --config or
 * MDE_WORKBENCH_CONFIG (named), else workbench.config.json in the folder it was started for, which
 * need not exist yet. The Settings page (workbench-settings.ts) saves there.
 */
export function configTargetFor(cliArgs: { config?: unknown; project?: unknown; root?: unknown }): { file: string; named: boolean } {
  const explicit = (typeof cliArgs.config === "string" && cliArgs.config) || process.env.MDE_WORKBENCH_CONFIG;
  if (explicit) return { file: path.resolve(explicit), named: true };
  const folder = typeof cliArgs.project === "string" && cliArgs.project ? path.resolve(cliArgs.project) : typeof cliArgs.root === "string" ? path.resolve(cliArgs.root) : process.cwd();
  return { file: path.join(folder, "workbench.config.json"), named: false };
}

export function loadWorkbenchConfig(cliArgs: { config?: unknown; project?: unknown; root?: unknown; site?: unknown; secure?: unknown }): WorkbenchConfig {
  const file = configFileFor(cliArgs);
  let raw: any = {};
  if (file) {
    // A named file that is missing or unreadable is an error to fix, not a silent "all on".
    try { raw = JSON.parse(fs.readFileSync(file, "utf8")); }
    catch (error) { throw new Error(`Workbench configuration ${file} could not be read: ${(error as Error).message}`); }
  }
  const base = file ? path.dirname(file) : process.cwd();
  const rootValue = typeof cliArgs.root === "string" && cliArgs.root.trim() ? path.resolve(cliArgs.root) : typeof raw.accessRoot === "string" && raw.accessRoot.trim() ? path.resolve(base, raw.accessRoot) : null;
  const accessRoot = rootValue ? canonicalPath(rootValue) : null;
  if (cliArgs.secure && (!accessRoot || accessRoot === path.parse(accessRoot).root || !fs.statSync(accessRoot, { throwIfNoEntry: false })?.isDirectory())) throw new Error("Secure Workbench requires an existing access root");
  const folders: string[] = Array.isArray(raw.folders) ? raw.folders.filter((x: unknown) => typeof x === "string" && x.trim()).map((x: string) => path.resolve(accessRoot || base, x)) : [];
  const same = (a: string, b: string) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);
  if (accessRoot && folders.some(f => !withinRoot(accessRoot, f))) throw new Error("Configured project folder lies outside access root");
  const allows = (project: string) => {
    const resolved = path.resolve(project);
    const folder = path.basename(resolved).toLowerCase() === "mde.json" ? path.dirname(resolved) : resolved;
    if (accessRoot && (!withinRoot(accessRoot, folder) || !withinRoot(accessRoot, resolved) || !withinRoot(accessRoot, path.join(folder, "mde.json")))) return false;
    if (folders.length) return folders.some((f) => { try { return same(canonicalPath(f), canonicalPath(folder)); } catch { return false; } });
    return true;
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
export function settingsFrom(raw: any, site: boolean, file: string | null, manifest: FamilyManifest = FamilyManifest.load()): { plugins: WorkbenchPlugins; families: FamilySwitches } {
  // The settings are the families' (families.json "settings", family-settings.ts): their values,
  // checked against what each declares; on a site, each one's site value.
  const declared = new DeclaredSettings(manifest);
  let values: Record<string, boolean | string>;
  try { values = declared.valuesFrom(raw?.plugins, site); }
  catch (error) { throw new Error(`Workbench configuration ${file}: ${(error as Error).message}`); }
  // A family's switch setting off and the family off are one switch: either turns the other off
  // ("aiAssist": "off" and "families": { "ai-assist": false }).
  const switchedOff = manifest.families.filter((family) => family.switch && DeclaredSettings.isOff(values[family.switch])).map((family) => family.id);
  let families: FamilySwitches;
  try { families = FamilySwitches.fromConfig(raw?.families, switchedOff, manifest); }
  catch (error) { throw new Error(`Workbench configuration ${file}: ${(error as Error).message}`); }
  for (const family of manifest.families) {
    if (family.switch && !families.isOn(family.id)) values[family.switch] = declared.offValue(family.switch);
  }
  // The values the core still reads by name (WorkbenchPlugins), until each moves to its family.
  return { plugins: values as unknown as WorkbenchPlugins, families };
}
