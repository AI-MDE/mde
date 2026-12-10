import type { IncomingMessage, ServerResponse } from "node:http";
import { send } from "../server/http.ts";
import type { AppMetaService } from "../services/AppMetaService.ts";
import { renderJsonView } from "../services/json-view.ts";

// The running application, read (specs/design/workbench/running-app.md; AppMetaService.ts):
//   GET /api/app-meta/pages     every page it draws, built as its pages build them
//   GET /api/app-meta/<path>    its answer at /<path>: health, meta (and its parts), model, api/<Entity>
//                               ?view: with `html`, the answer drawn by the Workbench's JSON viewer (json-view.ts)
export async function handleAppMetaRoutes(req: IncomingMessage, res: ServerResponse, url: URL, appMeta: AppMetaService): Promise<boolean> {
  if (!url.pathname.startsWith("/api/app-meta/") || req.method !== "GET") return false;
  const rest = url.pathname.slice("/api/app-meta".length);
  try {
    if (rest === "/pages") return send(res, 200, await appMeta.pages()), true;
    const answer = await appMeta.read(rest);
    send(res, 200, url.searchParams.has("view") && answer.body != null ? { ...answer, html: renderJsonView(answer.body, JSON.stringify(answer.body, null, 2)) } : answer);
  } catch (e: any) { send(res, e.status || 500, { error: e.message }); }
  return true;
}
