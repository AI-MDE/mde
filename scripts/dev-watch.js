// Dev-mode watcher: restarts a Workbench package's src/main.js on source changes, with a
// debounce so the server's own writes into app/specs/ (diagram/layout/notes/roles saves) don't
// race-restart the process mid-write. Node's built-in `node --watch-path` has no debounce and
// (at least on Windows, this Node version) watches whole directory subtrees rather than being
// limited to the exact subpaths passed, so it was restarting on every Save click and discarding
// the write that triggered it — a Save could look like it worked (the PUT response reflected
// the change) but revert ~1s later once the restart reloaded state from disk before the write
// had landed.
//
// app.json is watched individually (not folded into WATCH_PATHS, which are directories) —
// it's read once at startup by main.js and everything it derives (entity/use-case dirs, the
// navigation tree, required-field checks) only updates on a fresh process (workbench
// additionally live-reloads just its "navigation" key without a restart — see routes.js's
// onAppConfigChange — but every other field still needs one). Before this, an app.json edit
// had no effect until someone remembered to restart the server by hand.
//
// Generic over --pkg=<name> (which framework/<name> package to run) rather than one hardcoded
// copy per package — pass --app=/--port= through to the same flags main.js itself now accepts
// (see workbench's --app=/--port=/--host= support), and this script forwards whatever it's
// given verbatim so any future package doesn't need a different watcher.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const DEBOUNCE_MS = 10000;

const cliArgs = Object.fromEntries(process.argv.slice(2)
  .filter(arg => arg.startsWith("--"))
  .map(arg => { const eq = arg.indexOf("="); return eq === -1 ? [arg.slice(2), true] : [arg.slice(2, eq), arg.slice(eq + 1)]; }));
const pkg = cliArgs.pkg || "workbench"; // which framework/<pkg> package to run
const pkgDir = pkg === "workbench" ? "mde/tools/src/workbench" : `framework/${pkg}`;
// Everything after --pkg=... is forwarded to main.js as-is (--app=, --port=, --host=, ...), so
// this script doesn't need its own opinion about main.js's flag set.
const forwardedArgs = process.argv.slice(2).filter(arg => !arg.startsWith("--pkg="));
const envFile = cliArgs.env || "app/specs/.env";

// Only genuine source — never a directory the running server itself writes into
// (app/specs/data, app/specs/annotations, app/specs/diagrams, app/specs/roles.json,
// app/specs/layouts/*.json).
const WATCH_PATHS = [
  "framework/runtime/src", "app/src", `${pkgDir}/src`, `${pkgDir}/public`,
  "app/specs/entities", "app/specs/use-cases", "app/specs/architecture", "app/specs/pages", "app/specs/seed",
].map(p => path.join(root, p));
const appConfigPath = path.resolve(root, cliArgs.app || "app/app.json");
const WATCH_FILES = [appConfigPath];

let child = null;
let restartTimer = null;

function startServer() {
  child = spawn(process.execPath, [`--env-file-if-exists=${envFile}`, "--experimental-strip-types", `${pkgDir}/src/main.js`, ...forwardedArgs], {
    cwd: root,
    stdio: "inherit",
  });
}

function scheduleRestart(reason, debounceMs = DEBOUNCE_MS) {
  if (restartTimer) clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    restartTimer = null;
    console.log(`[dev-watch] restarting (${reason})`);
    const previous = child;
    child = null;
    if (previous) { previous.once("exit", startServer); previous.kill(); }
    else startServer();
  }, debounceMs);
}

startServer();
for (const watchPath of WATCH_PATHS) {
  if (!fs.existsSync(watchPath)) continue;
  fs.watch(watchPath, { recursive: true }, (_event, filename) => scheduleRestart(path.join(path.relative(root, watchPath), filename || "")));
}
// app.json isn't a save target the running server writes back to (unlike roles.json/diagram/
// layout/notes, excluded above), so there's no self-triggered-restart race to debounce against
// — a short debounce here is purely to coalesce an editor's multiple save events, not to dodge
// the server's own writes.
const APP_JSON_DEBOUNCE_MS = 500;
for (const watchFile of WATCH_FILES) {
  if (!fs.existsSync(watchFile)) continue;
  fs.watch(watchFile, (_event) => scheduleRestart(path.relative(root, watchFile), APP_JSON_DEBOUNCE_MS));
}

process.on("SIGINT", () => { if (child) child.kill(); process.exit(0); });
process.on("SIGTERM", () => { if (child) child.kill(); process.exit(0); });
