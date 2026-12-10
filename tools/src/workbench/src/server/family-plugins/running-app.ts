// Running application family, server side: the application's build, test and run state (routes/app-run.ts over
// AppRunService, the App Runner for an application on the MDE runtime), and the running application as it describes
// itself (routes/app-meta.ts over AppMetaService: specs/design/workbench/running-app.md).
import type { IncomingMessage, ServerResponse } from "node:http";
import { AppRunService } from "../../services/AppRunService.ts";
import { handleAppRunRoutes } from "../../routes/app-run.ts";
import { AppMetaService } from "../../services/AppMetaService.ts";
import { handleAppMetaRoutes } from "../../routes/app-meta.ts";
import { FamilyId } from "../families.ts";
import type { CoreServices, FamilyServerPlugin } from "./server-plugin.ts";

export class RunningAppServerPlugin implements FamilyServerPlugin {
  readonly family = FamilyId.RunningApp;
  readonly appRun: AppRunService;
  readonly appMeta: AppMetaService;

  constructor(core: CoreServices) {
    this.appRun = new AppRunService(core.ctx);
    this.appMeta = new AppMetaService(core.ctx);
  }

  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    return (await handleAppRunRoutes(req, res, url, this.appRun)) || handleAppMetaRoutes(req, res, url, this.appMeta);
  }
}
