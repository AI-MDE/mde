// This module is imported only on the first runtime request for a project.
import type { IncomingMessage, ServerResponse } from "node:http";
import type { CoreCtx } from "./context.ts";
import { buildModelContext } from "./model-context.ts";
import { buildPluginDispatchers } from "./plugins.ts";
import { createRoutes } from "../../../runtime/api.ts";
import { Files } from "../services/Files.ts";
import { workbenchRoot } from "../../../paths.mjs";
import path from "node:path";
import { send, body } from "./http.ts";

export type RuntimeContext = CoreCtx & Awaited<ReturnType<typeof buildModelContext>>;

export async function createRuntimePlugin(core: CoreCtx) {
  const model = await buildModelContext(core);
  const ctx = { ...core, ...model };
  try {
    const dispatchers = buildPluginDispatchers(ctx);
    const files = new Files({ publicDirectory: path.join(workbenchRoot, "public", "workbench"), appTestFile: path.join(core.appConfigDir, "connectivity-test.html"), pages: model.pages, projectRoot: core.appConfigDir });
    const handleRequest = createRoutes(ctx, async (req: IncomingMessage, res: ServerResponse) => {
      const url = new URL(req.url!, "http://localhost");
      if (url.pathname === "/features") { send(res, 200, ctx.featureCatalog); return true; }
      for (const dispatch of dispatchers) if (await dispatch(req, res, url)) return true;
      return files.serveAsset(req, res, url);
    }, { readBody: body });
    return { ctx, handleRequest, dispose: model.dispose };
  } catch (error) { await model.dispose(); throw error; }
}
