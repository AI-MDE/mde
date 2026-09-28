import type { IncomingMessage, ServerResponse } from "node:http";

export function body(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch (e) { reject(e); }
    });
  });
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
