// Runtime import boundary: the runtime's own server. It runs one application from its model, on a
// port of its own, with no Workbench: the meta component loads the model (the design, or the
// requirements before there is one), the store the project's .env asks for holds the records (JSON
// or its PostgreSQL database), and the HTTP API serves them (src/http/routes.ts). The Workbench is a
// client like any other.
//
//   startRuntime({ project, port, host })   `mde runtime [project] --port <n>`
//
// Its log is the application's app/logs/runtime.log. Local origins (localhost, 127.0.0.1) may call it
// from a browser; MDE_RUNTIME_ORIGINS (comma-separated, or *) replaces them.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { loadApplication } from "./src/meta/load.ts";
import { loadCapabilities } from "./src/meta/requirements/capability.ts";
import { createStore, persistenceMode } from "./store.ts";
import { runtimeEnvironmentOf } from "./src/services/environment.ts";
import { createEngine, loadSeed } from "./engine.ts";
import { createRoutes } from "./src/http/routes.ts";
import { setLogLevel } from "./src/services/logging.js";

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
function allowedOrigin(origin: string | undefined) {
  if (!origin) return null;
  const configured = (process.env.MDE_RUNTIME_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
  if (configured.includes("*")) return origin;
  return configured.includes(origin) || (!configured.length && LOCAL_ORIGIN.test(origin)) ? origin : null;
}

/**
 * The application's folders, from its mde.json: specs, and app (data, seed, log). A Workbench that
 * starts the runtime passes where it is configured to keep them (MDE_RUNTIME_PATHS, JSON: dataFile,
 * seedFile, logFile, entityDirs, useCaseDirs), which wins.
 */
function foldersOf(project: string) {
  const manifestFile = path.join(project, "mde.json");
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, "utf8")) : {};
  const specs = path.resolve(project, manifest.specs || "specs");
  const app = path.resolve(project, manifest.app || "app");
  const given = process.env.MDE_RUNTIME_PATHS ? JSON.parse(process.env.MDE_RUNTIME_PATHS) : {};
  return {
    specs, app,
    dataFile: given.dataFile || path.join(app, "data", "data.json"),
    seedFile: given.seedFile || path.join(app, "data", "seed.json"),
    logFile: given.logFile || path.join(app, "logs", "runtime.log"),
    entityDirs: given.entityDirs || undefined as string[] | undefined,
    useCaseDirs: given.useCaseDirs || undefined as string[] | undefined,
  };
}

export async function startRuntime({ project, port, host = "127.0.0.1" }: { project: string; port: number; host?: string }) {
  const folders = foldersOf(project);
  const environment = runtimeEnvironmentOf(project);
  const persistence = persistenceMode(environment);
  const logLevel = setLogLevel(environment.MDE_LOG_LEVEL);
  const model = await loadApplication(folders.specs, { entityDirs: folders.entityDirs, useCaseDirs: folders.useCaseDirs });
  const { entities, useCases } = model;
  const store = createStore({ entities }, environment, folders.dataFile);
  const engine = createEngine({ entities, useCases, store });
  if (!store.load() && fs.existsSync(folders.seedFile)) await store.transaction(() => loadSeed(engine, folders.seedFile));
  fs.mkdirSync(path.dirname(folders.logFile), { recursive: true });

  const entityFromPath = (segment: string) => {
    const wanted = decodeURIComponent(segment || "").toLowerCase();
    return [...entities.keys()].find((name) => name.toLowerCase() === wanted || `${name.toLowerCase()}s` === wanted);
  };
  const requirementsDir = path.join(folders.specs, "requirements");
  const handle = createRoutes({
    engine, entityFromPath, runtimeLogFile: folders.logFile,
    modelObject: () => Object.fromEntries(entities),
    capabilities: () => fs.existsSync(requirementsDir) ? loadCapabilities(requirementsDir, entities.sourceFiles, project) : [],
  } as Parameters<typeof createRoutes>[0]);

  const server = http.createServer(async (req, res) => {
    const origin = allowedOrigin(req.headers.origin);
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-role, x-actor");
    }
    if (req.method === "OPTIONS") { res.writeHead(origin ? 204 : 403); res.end(); return; }
    // The project is this server's own: a client's ?folder= (which the Workbench needs) names nothing here.
    const url = new URL(req.url || "/", "http://localhost");
    if (url.searchParams.has("folder")) { url.searchParams.delete("folder"); req.url = url.pathname + url.search; }
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ application: path.basename(project), project, status: "healthy", source: model.source, persistence, entities: entities.size }));
      return;
    }
    await handle(req, res);
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(port, host, () => resolve()); });
  console.log(`MDE runtime for ${project} at http://${host}:${port} (model: ${model.source}, ${entities.size} entities; persistence: ${persistence}; log: ${folders.logFile}, level ${logLevel})`);
  const stop = async () => { server.close(); await (store as { close?: () => Promise<void> }).close?.(); };
  process.once("SIGINT", () => { void stop().then(() => process.exit(0)); });
  process.once("SIGTERM", () => { void stop().then(() => process.exit(0)); });
  return { server, stop };
}
