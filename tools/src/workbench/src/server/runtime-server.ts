// `mde runtime`: the MDE runtime on its own port, separate from the Workbench. It serves only the
// runtime's API (createRoutes: the model, entity data and operations, use cases) for one
// application, against its JSON data (or the database its configuration selects), so a generated
// frontend, such as a prototype's React app, can call it directly. No Workbench pages, editing,
// or design routes. Cross-origin requests are allowed from local development origins
// (localhost, 127.0.0.1), or from the origins given with --origin, since such a frontend runs on
// a development server of its own.
import http from "node:http";
import { repositoryRoot } from "../../../paths.mjs";
import { buildContext, resolveAppConfigPath } from "./context.ts";
import { buildModelContext } from "./model-context.ts";
import { createRoutes } from "../../../runtime/api.ts";
import { body, send } from "./http.ts";

export interface RuntimeServerOptions { project: string; port: number; host: string; origins?: string[] }

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function allowedOrigin(origin: string | undefined, origins: string[] = []): string | null {
  if (!origin) return null;
  if (origins.includes("*")) return origin;
  return origins.includes(origin) || (!origins.length && LOCAL_ORIGIN.test(origin)) ? origin : null;
}

export async function startRuntime({ project, port, host, origins = [] }: RuntimeServerOptions) {
  const appConfigPath = resolveAppConfigPath({ project }, repositoryRoot);
  const core = await buildContext({ app: appConfigPath, mode: "execution" }, repositoryRoot);
  const model = await buildModelContext(core);
  const ctx = { ...core, ...model };
  // No design routes: only the runtime's own API, which answers anything else with 404.
  const routes = createRoutes(ctx, null, { readBody: body });

  const server = http.createServer(async (req, res) => {
    const origin = allowedOrigin(req.headers.origin, origins);
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-role, x-actor");
    }
    if (req.method === "OPTIONS") { res.statusCode = origin ? 204 : 403; res.end(); return; }
    try { await routes(req, res); }
    catch (error: any) { if (!res.headersSent) send(res, error?.status || 500, { error: error?.message || "Runtime error" }); }
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(port, host, () => resolve()); });
  const close = async () => { await new Promise<void>((resolve) => server.close(() => resolve())); await model.dispose(); };
  return { server, close, ctx, url: `http://${host === "0.0.0.0" ? "localhost" : host}:${port}` };
}
