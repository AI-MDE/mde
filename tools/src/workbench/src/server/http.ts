import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };
export const MAX_BODY_BYTES = 2 * 1024 * 1024;

export function body(req: IncomingMessage, limit = MAX_BODY_BYTES): Promise<JsonObject> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    const cleanup = () => { req.off("data", onData); req.off("end", onEnd); req.off("aborted", onAbort); req.off("error", onError); };
    const fail = (error: Error) => { cleanup(); req.resume(); reject(error); };
    const onError = () => fail(new HttpError(400, "Request body could not be read"));
    const onAbort = () => fail(new HttpError(400, "Request aborted"));
    const onData = (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) return fail(new HttpError(413, "Request body is too large"));
      chunks.push(chunk);
    };
    const onEnd = () => {
      cleanup();
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const parsed: unknown = raw ? JSON.parse(raw) : {};
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new HttpError(400, "Expected a JSON object");
        resolve(parsed as JsonObject);
      } catch (error) { reject(error instanceof HttpError ? error : new HttpError(400, "Invalid JSON body")); }
    };
    if (Number(req.headers["content-length"]) > limit) { fail(new HttpError(413, "Request body is too large")); return; }
    req.on("data", onData).once("end", onEnd).once("aborted", onAbort).once("error", onError);
  });
}

export function sendError(res: ServerResponse, error: unknown) {
  if (res.headersSent) { res.end(); return; }
  const candidate = error instanceof Error && "status" in error ? error.status : 500;
  const status = typeof candidate === "number" && candidate >= 400 && candidate <= 599 ? candidate : 500;
  // The client sees "Internal error"; the cause goes to the server log, never lost.
  if (status === 500) console.error("[workbench] internal error:", error instanceof Error ? error.stack || error.message : error);
  send(res, status, { error: status === 500 ? "Internal error" : (error as Error).message });
}

export function send(res: ServerResponse, status: number, value: unknown) {
  res.statusCode = status;
  if (status === 204) return res.end();
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(value));
}

export function html(res: ServerResponse, value: string) {
  res.statusCode = 200;
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(value);
}
