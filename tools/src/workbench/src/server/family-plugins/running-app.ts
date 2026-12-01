// Running application family, server side: the application's build, test and run state
// (routes/app-run.ts over AppRunService).
import type { IncomingMessage, ServerResponse } from "node:http";
import { AppRunService } from "../../services/AppRunService.ts";
import { handleAppRunRoutes } from "../../routes/app-run.ts";
import { FamilyId } from "../families.ts";
import type { CoreServices, FamilyServerPlugin } from "./server-plugin.ts";

export class RunningAppServerPlugin implements FamilyServerPlugin {
  readonly family = FamilyId.RunningApp;
  readonly appRun: AppRunService;

  constructor(core: CoreServices) { this.appRun = new AppRunService(core.ctx); }

  handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    return handleAppRunRoutes(req, res, url, this.appRun);
  }
}
