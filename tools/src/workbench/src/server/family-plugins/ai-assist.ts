// AI Assist family, server side: the /ai/* routes (routes/ai.ts) over AIService.
import type { IncomingMessage, ServerResponse } from "node:http";
import { AIService } from "../../services/AIService.ts";
import { handleAiRoutes } from "../../routes/ai.ts";
import { FamilyId } from "../families.ts";
import type { CoreServices, FamilyServerPlugin } from "./server-plugin.ts";

export class AiAssistServerPlugin implements FamilyServerPlugin {
  readonly family = FamilyId.AiAssist;
  private readonly ai: AIService;

  constructor(core: CoreServices) { this.ai = new AIService(core.ctx); }

  handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    return handleAiRoutes(req, res, url, this.ai);
  }
}
