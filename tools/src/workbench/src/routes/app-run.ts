import type { IncomingMessage, ServerResponse } from "node:http";
import { send } from "../server/http.ts";
import type { AppRunService } from "../services/AppRunService.ts";

// App view endpoints — see AppRunService.ts's header comment.
//   GET  /api/app-run                 status of every action, and the last Evidence Package
//   GET  /api/app-run/<action>/output  the latest run's output
//   POST /api/app-run/<action>         run it (build, test, start; on the App Runner also restart, stop)
//   POST /api/app-run/<action>/stop    stop the command (with mde: scripts, start: stop the application)
export async function handleAppRunRoutes(req: IncomingMessage, res: ServerResponse, url: URL, appRun: AppRunService): Promise<boolean> {
  if (url.pathname !== "/api/app-run" && !url.pathname.startsWith("/api/app-run/")) return false;
  const [, action, verb] = url.pathname.slice("/api/app-run".length).split("/");
  try {
    if (!action && req.method === "GET") send(res, 200, await appRun.withApp());
    else if (action && verb === "output" && req.method === "GET") send(res, 200, appRun.output(action));
    else if (action && !verb && req.method === "POST") { appRun.run(action); send(res, 202, await appRun.withApp()); }
    else if (action && verb === "stop" && req.method === "POST") { appRun.stop(action); send(res, 200, await appRun.withApp()); }
    else return false;
  } catch (e: any) { send(res, e.status || 500, { error: e.message }); }
  return true;
}
