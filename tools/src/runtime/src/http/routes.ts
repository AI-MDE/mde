// The runtime's HTTP API: a thin layer over the engine (../engine/engine.ts). It reads the request,
// names the caller (actor, role, the development bypass), calls one engine function, and answers
// with its result or its refusal's status. Every rule lives in the engine; nothing here decides.
//
//   GET    /model, /use-cases, /capabilities         the model
//   GET    /api/<Entity>[?attr=value]                records, each with _labels for its references
//   GET    /api/<Entity>/<id>                        one record, with _labels
//   POST   /api/<Entity>                             create
//   PATCH  /api/<Entity>/<id>                        update
//   DELETE /api/<Entity>/<id>                        delete
//   POST   /api/<Entity>/<operation>  { id, ... }    run an operation (a transition, a custom one)
// One API for every client: an application's pages and the Workbench alike.
//   GET    /history/<Entity>/<id>                    a record's changes
//   POST   /use-cases/<name>/run                     run a use case's steps, as one transaction
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Engine, Caller } from "../engine/engine.ts";
import { RuntimeError } from "../engine/errors.ts";
import { withCorrelationId, logLine } from "../services/logging.js";

export const MAX_BODY_BYTES = 1024 * 1024;

type Body = Record<string, unknown>;
type Ctx = {
  engine: Engine;
  entityFromPath(segment: string): string | undefined;
  modelObject(): unknown;
  capabilities?: () => unknown;
  accessLogFile?: string;
  /** The runtime's own log, written whether or not the Workbench's access log is on; its lines go there alone. */
  runtimeLogFile?: string;
};
type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<boolean | void>;

class HttpRefusal extends RuntimeError {}

function send(res: ServerResponse, status: number, value?: unknown) {
  res.statusCode = status;
  if (status === 204) { res.end(); return; }
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(value));
}

export function readBody(req: IncomingMessage, limit = MAX_BODY_BYTES): Promise<Body> {
  return new Promise((resolve, reject) => {
    if (Number(req.headers["content-length"]) > limit) { req.resume(); reject(new HttpRefusal(413, "Request body is too large")); return; }
    const chunks: Buffer[] = [];
    let size = 0, failed = false;
    req.on("data", (chunk: Buffer) => {
      if (failed) return;
      size += chunk.length;
      if (size > limit) { failed = true; req.resume(); reject(new HttpRefusal(413, "Request body is too large")); return; }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (failed) return;
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        const parsed: unknown = raw ? JSON.parse(raw) : {};
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
        resolve(parsed as Body);
      } catch { reject(new HttpRefusal(400, "The request body is not a JSON object")); }
    });
    req.on("error", () => { if (!failed) { failed = true; reject(new HttpRefusal(400, "The request body could not be read")); } });
  });
}

// The caller, from the request. The development bypass header comes only from the Workbench's own
// pages: the CORS response does not allow it, so a cross-origin page cannot send it.
function callerOf(req: IncomingMessage): Caller {
  return {
    actor: String(req.headers["x-actor"] || "") || undefined,
    role: String(req.headers["x-role"] || "").trim(),
    bypass: req.headers["x-mde-bypass-authorization"] === "1",
  };
}

const decode = (segment: string | undefined) => (segment === undefined ? undefined : decodeURIComponent(segment));

/**
 * The runtime's request handler. `designRoutes`, when given, is tried first: the Workbench's own
 * routes, composed in without the runtime depending on the Workbench.
 */
export function createRoutes(ctx: Ctx, designRoutes?: Handler) {
  const { engine, entityFromPath, modelObject, capabilities = () => [] } = ctx;

  const entityOr404 = (segment: string | undefined) => {
    const name = segment ? entityFromPath(segment) : undefined; // entityFromPath decodes it
    if (!name) throw new HttpRefusal(404, "Unknown entity");
    return name;
  };
  // A list's filters are the query parameters naming one of the entity's attributes (?client=c1);
  // any other (the Workbench's ?folder=, naming the project) is not a filter.
  const filtersFor = (name: string, url: URL) => {
    const attributes = engine.entities.get(name)?.attributes || {};
    const filters = Object.fromEntries([...url.searchParams].filter(([key]) => Object.hasOwn(attributes, key)));
    return Object.keys(filters).length ? filters : undefined;
  };
  const withLabels = async (name: string, record: Body) => ({ ...record, _labels: await engine.labels(name, record) });

  // The records' routes: create, read, update, delete, and operations. A read gives each record its
  // references' display labels (`_labels`), for a client that shows them; one that does not ignores them.
  async function crud(req: IncomingMessage, res: ServerResponse, url: URL, segments: string[]) {
    const [, entitySegment, idSegment, extra] = segments;
    if (extra !== undefined) return send(res, 404, { error: "Not found" });
    const name = entityOr404(entitySegment), id = decode(idSegment), caller = callerOf(req);
    switch (req.method) {
      case "GET": {
        if (id === undefined) {
          const rows = await engine.list(name, filtersFor(name, url), caller);
          return send(res, 200, await Promise.all(rows.map((r) => withLabels(name, r))));
        }
        const record = await engine.get(name, id, caller);
        return send(res, 200, await withLabels(name, record));
      }
      case "POST":
        if (id !== undefined) {
          // POST /api/<Entity>/<operation>: run an operation, its record named by the body's id.
          const args = await readBody(req);
          return send(res, 200, await engine.run(name, id, args, caller));
        }
        return send(res, 201, await engine.create(name, await readBody(req), caller));
      case "PATCH":
        if (id === undefined) break;
        return send(res, 200, await engine.update(name, id, await readBody(req), caller));
      case "DELETE":
        if (id === undefined) break;
        await engine.remove(name, id, caller);
        return send(res, 204);
    }
    return send(res, 405, { error: "Method not allowed" });
  }

  async function route(req: IncomingMessage, res: ServerResponse) {
    if (designRoutes && await designRoutes(req, res)) return;
    const url = new URL(req.url || "/", "http://localhost");
    const segments = url.pathname.split("/").slice(1);
    const get = req.method === "GET";
    if (get && url.pathname === "/model") return send(res, 200, modelObject());
    if (get && url.pathname === "/capabilities") return send(res, 200, capabilities());
    if (get && url.pathname === "/use-cases") return send(res, 200, Object.fromEntries(engine.useCases));
    if (req.method === "POST" && segments[0] === "use-cases" && segments.length === 3 && segments[2] === "run") {
      return send(res, 200, await engine.runUseCase(decodeURIComponent(segments[1]), await readBody(req), callerOf(req)));
    }
    if (get && segments[0] === "history" && segments.length === 3) {
      return send(res, 200, await engine.history(entityOr404(segments[1]), decodeURIComponent(segments[2]), callerOf(req)));
    }
    if (segments[0] === "api") return crud(req, res, url, segments);
    return send(res, 404, { error: "Not found" });
  }

  // A refusal answers with its status and reason; anything else is a fault: 500, a generic
  // message, and the details in the log.
  async function handleRequest(req: IncomingMessage, res: ServerResponse) {
    try { await route(req, res); }
    catch (error) {
      if (error instanceof RuntimeError) {
        logLine("http", `refused ${error.status} ${error.code}${error.rule ? ` rule=${error.rule}` : ""}: ${error.message}`, "warn");
        return send(res, error.status, { code: error.code, message: error.message, ...(error.rule ? { rule: error.rule } : {}), error: error.message, violations: error.violations });
      }
      logLine("http", `${req.method} ${req.url}: ${(error as Error)?.stack || error}`, "error");
      return send(res, 500, { code: "unexpected", message: "The runtime could not complete this request; the details are in the Workbench log.", error: "The runtime could not complete this request; the details are in the Workbench log.", violations: [] });
    }
  }

  return async function loggedRequest(req: IncomingMessage, res: ServerResponse) {
    return withCorrelationId(async () => {
      const start = process.hrtime.bigint();
      const requestPath = (req.url || "").split("?")[0];
      const role = String(req.headers["x-role"] || "").trim();
      logLine("http", `→ ${req.method} ${requestPath}${role ? ` role=${role}` : ""}`);
      res.on("finish", () => logLine("http", `← ${req.method} ${requestPath} ${res.statusCode} ${(Number(process.hrtime.bigint() - start) / 1e6).toFixed(1)}ms`));
      return handleRequest(req, res);
    }, ctx.runtimeLogFile || ctx.accessLogFile);
  };
}
