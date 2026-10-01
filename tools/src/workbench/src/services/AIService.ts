// AIService: the /ai/* endpoints — rule interpretation/testing and the AI Assist chat (ask,
// streaming ask, model listing, cancel). Thin wrapper over ai.js's CLI-shelling functions,
// adding the one thing routes.js used to check inline before dispatching to any /ai/* handler:
// Application.ai_agent.access === "none" disables AI entirely (503) before a prompt is ever
// built or a CLI resolved.
import { interpretRuleWithAI, testRuleWithAI, askAI, askAIStream, cancelAiRequest, listModels } from "../ai.js";

export interface AiActivity { kind: "status" | "tool" | "tool-done" | "done"; id?: string; label?: string; error?: boolean; }

export interface AiAgentConfig { mode?: "demo" | "live"; access?: "none" | "app only" | "full"; }

export interface AIServiceContext {
  aiAgentConfig?: AiAgentConfig;
  appConfigDir: string;
}

function serviceUnavailable(message: string) { return Object.assign(new Error(message), { status: 503 }); }

export class AIService {
  private readonly context: AIServiceContext;
  constructor(context: AIServiceContext) { this.context = context; }

  private assertEnabled() {
    if (this.context.aiAgentConfig?.access === "none") throw serviceUnavailable("AI features are disabled for this application.");
  }

  interpretRule(args: { entityName: string; statement: string; rule?: unknown }) {
    this.assertEnabled();
    return interpretRuleWithAI({ ...args, rule: args.rule || {} });
  }

  testRule(args: { entityName: string; rule: unknown }) {
    this.assertEnabled();
    return testRuleWithAI(args);
  }

  ask(args: { question: string; mode?: string; page?: Record<string, unknown>; history?: unknown[]; agent?: string; sessionId?: string | null; model?: string | null }) {
    this.assertEnabled();
    return askAI({ ...args, aiAgentConfig: this.context.aiAgentConfig, appConfigDir: this.context.appConfigDir } as any);
  }

  askStream(args: { question: string; mode?: string; page?: Record<string, unknown>; history?: unknown[]; agent?: string; sessionId?: string | null; model?: string | null; requestId: string }, onChunk: (text: string) => void, onActivity: (activity: AiActivity) => void = () => {}) {
    this.assertEnabled();
    return askAIStream({ ...args, aiAgentConfig: this.context.aiAgentConfig, appConfigDir: this.context.appConfigDir } as any, onChunk, onActivity);
  }

  models(agent: string) {
    this.assertEnabled();
    return listModels(agent === "codex" ? "codex" : "claude");
  }

  cancel(requestId: string): boolean {
    return cancelAiRequest(requestId);
  }
}
