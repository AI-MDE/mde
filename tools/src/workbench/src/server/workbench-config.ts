import fs from "node:fs";
import path from "node:path";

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
//       "logs": true              // log files (logs/workbench.log, .server.log); off, the console only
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
export interface WorkbenchPlugins { changedFiles: boolean; edit: boolean; aiAssist: AiAssistMode; logs: boolean; }
export interface WorkbenchConfig {
  file: string | null; site: boolean; plugins: WorkbenchPlugins;
  accessRoot: string | null; folders: string[];
  /** Whether a project (its folder, or its mde.json) may be served. */
  allows(project: string): boolean;
}

const ALL_ON: WorkbenchPlugins = { changedFiles: true, edit: true, aiAssist: "live", logs: true };
const SITE: WorkbenchPlugins = { changedFiles: false, edit: false, aiAssist: "demo", logs: false };

export function configFileFor(cliArgs: { config?: unknown; project?: unknown }): string | null {
  const explicit = (typeof cliArgs.config === "string" && cliArgs.config) || process.env.MDE_WORKBENCH_CONFIG;
  if (explicit) return path.resolve(explicit);
  const folder = typeof cliArgs.project === "string" && cliArgs.project ? path.resolve(cliArgs.project) : process.cwd();
  const candidate = path.join(folder, "workbench.config.json");
  return fs.existsSync(candidate) ? candidate : null;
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
  if (site) return { file, site, plugins: { ...SITE }, ...access };
  const given = raw.plugins || {};
  const flag = (key: "changedFiles" | "edit" | "logs") => (typeof given[key] === "boolean" ? given[key] : ALL_ON[key]);
  const aiAssist: AiAssistMode = ["live", "demo", "off"].includes(given.aiAssist) ? given.aiAssist : ALL_ON.aiAssist;
  return { file, site, plugins: { changedFiles: flag("changedFiles"), edit: flag("edit"), aiAssist, logs: flag("logs") }, ...access };
}
