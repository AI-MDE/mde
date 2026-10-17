import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import { randomUUID } from "node:crypto";

// Threads a correlation ID (and, per multi-project Workbench serving, that request's own log
// file) through the whole lifecycle of one HTTP request — routes.js sets it once per incoming
// request, and any layer further down (currently the store, since that's where the actual entity
// operations run) can log against the same ID/file without either being passed explicitly through
// every function call. AsyncLocalStorage keeps this correct across the request's async chain
// (awaits, promises) without any global mutable "current request" state.
//
// The log file used to be a single module-level `let logFile`, set once via configureLogFile() at
// createRoutes() time. That was fine for one project per process, but breaks under multi-project
// serving (see project-bundle.ts/registry.ts): a second project's createRoutes() call would
// silently repoint EVERY project's logging at its own accessLogFile, since the variable is shared
// process-wide. The log file now travels in the same per-request store as the correlation ID, set
// fresh on each request from that request's own resolved ctx, so concurrent requests for different
// projects each log to their own file regardless of call order.
const requestContext = new AsyncLocalStorage();

// Fallback used only outside any request (nothing currently calls logLine() before the first
// withCorrelationId() around it, but this keeps behavior sane rather than throwing if that ever
// changes) and by configureLogFile() below, kept for any caller not yet updated to pass the file
// through withCorrelationId() itself.
let defaultLogFile = null;
export function configureLogFile(file) { defaultLogFile = file; }

// One log file, or several (the runtime's own log and the Workbench's access log); none: the console.
function write(files, line) {
  const targets = [].concat(files || []).filter(Boolean);
  if (!targets.length) { console.log(line); return; }
  for (const file of targets) {
    try { fs.appendFileSync(file, line + "\n"); } catch (error) { console.error("Failed to write log:", error.message); }
  }
}

/**
 * Runs `fn` with a fresh correlation ID (and, for multi-project serving, `logFile`) bound for its
 * entire async lifetime; returns fn's result. `logFile` is optional — omitting it falls back to
 * whatever configureLogFile() last set, so single-project callers don't need to change.
 */
export function withCorrelationId(fn, logFile) {
  return requestContext.run({ correlationId: randomUUID(), logFile }, fn);
}

export function currentCorrelationId() { return requestContext.getStore()?.correlationId; }

// How much is logged (MDE_LOG_LEVEL in the application's .env): error (faults only), warn (and
// refusals), info (and every request and its answer; the default), debug (and what the engine did:
// each operation, each record written, each rule checked).
const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
let threshold = LEVELS.info;
/** Sets the level from its name; an unknown name is an error, so a typo in .env is not silently ignored. */
export function setLogLevel(name) {
  if (name == null || name === "") { threshold = LEVELS.info; return "info"; }
  const level = String(name).trim().toLowerCase();
  if (!(level in LEVELS)) throw new Error(`MDE_LOG_LEVEL must be error, warn, info, or debug (not "${name}")`);
  threshold = LEVELS[level];
  return level;
}
export const logs = (level) => LEVELS[level] <= threshold;

/** Logs one line at `level`, prefixed with the time, the active correlation ID (or "-" outside a request), and the level. */
export function logLine(layer, message, level = "info") {
  if (!logs(level)) return;
  const store = requestContext.getStore();
  const correlationId = store?.correlationId || "-";
  const file = store?.logFile ?? defaultLogFile;
  write(file, `${new Date().toISOString()} [${correlationId}] ${level.toUpperCase()} ${layer} ${message}`);
}
