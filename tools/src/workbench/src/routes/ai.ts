import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { body, send } from "../server/http.ts";
import type { AIService } from "../services/AIService.ts";

function sseWrite(res: ServerResponse, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function handleAiRoutes(req: IncomingMessage, res: ServerResponse, url: URL, aiService: AIService): Promise<boolean> {
  if (!url.pathname.startsWith("/ai/")) return false;

  // GET, not POST: EventSource (the browser API for consuming a server-sent-events stream) can
  // only issue GET requests, so the whole question/page/history payload travels as a query
  // param rather than a request body. ai-assist.js's own answer text still comes back over this
  // same connection as it's produced — see AIService.askStream/ai.js's claudePrintStream — the
  // requestId event fires first specifically so the client can wire up Cancel before the CLI
  // has necessarily produced anything yet.
  if (req.method === "GET" && url.pathname === "/ai/ask-stream") {
    let payload: any;
    try { payload = JSON.parse(url.searchParams.get("payload") || "{}"); } catch { payload = {}; }
    if (!payload?.question?.trim()) { send(res, 400, { error: "A question is required." }); return true; }
    const requestId = randomUUID();
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "connection": "keep-alive" });
    sseWrite(res, "requestId", { requestId });
    const heartbeat = setInterval(() => { try { res.write(": heartbeat\n\n"); } catch { clearInterval(heartbeat); } }, 20000);
    // The browser closing the stream (Cancel, navigating away, closing the tab) means nobody will
    // read the answer: stop the CLI rather than leaving it running until its own timeout.
    let finished = false;
    res.on("close", () => { clearInterval(heartbeat); if (!finished) aiService.cancel(requestId); });
    try {
      const result = await aiService.askStream({
        question: payload.question, mode: payload.mode === "designer" ? "designer" : "user",
        page: payload.page || {}, history: Array.isArray(payload.history) ? payload.history : [],
        agent: payload.agent === "codex" ? "codex" : "claude",
        sessionId: typeof payload.sessionId === "string" && payload.sessionId ? payload.sessionId : null,
        model: typeof payload.model === "string" && payload.model ? payload.model : null,
        requestId,
      }, (text) => sseWrite(res, "chunk", { text }), (activity) => sseWrite(res, "activity", activity));
      sseWrite(res, "done", result);
    } catch (e: any) {
      sseWrite(res, "error", { error: e.message });
    } finally {
      finished = true;
      clearInterval(heartbeat);
      res.end();
    }
    return true;
  }

  if (req.method === "GET" && url.pathname === "/ai/models") {
    const agent = url.searchParams.get("agent") === "codex" ? "codex" : "claude";
    try { send(res, 200, { agent, models: await aiService.models(agent) }); }
    catch (e: any) { send(res, e.status || 502, { error: e.message }); }
    return true;
  }

  if (req.method === "POST" && url.pathname === "/ai/cancel") {
    const data = await body(req);
    const cancelled = typeof data?.requestId === "string" && aiService.cancel(data.requestId);
    send(res, 200, { cancelled });
    return true;
  }

  if (req.method !== "POST") return false;

  if (url.pathname === "/ai/interpret-rule") {
    const data = await body(req);
    if (typeof data.statement !== "string" || !data.statement.trim()) { send(res, 400, { error: "A business rule statement is required." }); return true; }
    try { send(res, 200, await aiService.interpretRule({ entityName: typeof data.entityName === "string" ? data.entityName : "Entity", statement: data.statement, rule: data.rule || {} })); }
    catch (e: any) { send(res, e.status || 502, { error: e.message }); }
    return true;
  }
  if (url.pathname === "/ai/test-rule") {
    const data = await body(req);
    if (!data?.rule) { send(res, 400, { error: "A rule is required." }); return true; }
    try { send(res, 200, await aiService.testRule({ entityName: typeof data.entityName === "string" ? data.entityName : "Entity", rule: data.rule })); }
    catch (e: any) { send(res, e.status || 502, { error: e.message }); }
    return true;
  }
  if (url.pathname === "/ai/ask") {
    const data = await body(req);
    if (typeof data.question !== "string" || !data.question.trim()) { send(res, 400, { error: "A question is required." }); return true; }
    try {
      send(res, 200, await aiService.ask({
        question: data.question, mode: data.mode === "designer" ? "designer" : "user",
        page: data.page && typeof data.page === "object" && !Array.isArray(data.page) ? data.page : {}, history: Array.isArray(data.history) ? data.history : [],
        agent: data.agent === "codex" ? "codex" : "claude",
        sessionId: typeof data.sessionId === "string" && data.sessionId ? data.sessionId : null,
        model: typeof data.model === "string" && data.model ? data.model : null,
      }));
    } catch (e: any) { send(res, e.status || 502, { error: e.message }); }
    return true;
  }
  return false;
}
