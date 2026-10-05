import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { assertAuthorized } from "../app/authorization.js";
import { withCorrelationId, logLine } from "../services/logging.js";

function body(req) { return new Promise((resolve, reject) => { let raw = ""; req.on("data", c => raw += c); req.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { reject(e); } }); }); }
function send(res, status, value) { res.statusCode = status; if (status === 204) return res.end(); res.setHeader("content-type", "application/json"); res.end(JSON.stringify(value)); }
function requestActor(req) { return req.headers["x-actor"] || "Workbench user"; }
function requestRole(req) { return String(req.headers["x-role"] || "").trim(); }

// Extensions /files/content must never decode as UTF-8 text — a real binary file (an image, a
// font, a PDF) read this way is garbage bytes that JSON.stringify then has to escape/quote in
// full, ballooning the response for no benefit (nothing renders "text" that was never text).
// Mirrors workbench's own FileService.ts BINARY_EXTENSIONS guard (same defect, same fix), which
// was added after a real report of the Workbench UI hanging for a while on a .png file reachable
// through its own equivalent, unguarded /api/file route.
const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico", ".svg",
  ".pdf", ".zip", ".gz", ".tar",
  ".woff", ".woff2", ".ttf", ".otf", ".eot",
  ".mp3", ".mp4", ".mov", ".avi", ".wav",
]);

// Best-effort: returns [] rather than throwing when the file isn't tracked, git isn't
// installed, or the directory isn't a repo at all — history is a nice-to-have, not a
// requirement for the Workbench to function. timeout is required too: execFileSync blocks the
// whole (single-threaded) server event loop until git exits, so a hung git call would otherwise
// freeze every request for every open tab, not just history for this one file.
const GIT_LOG_FORMAT = "%H%x1f%aI%x1f%an%x1f%s";
function gitLog(cwd, file) {
  try {
    const raw = execFileSync("git", ["log", "--follow", "-n", "20", `--format=${GIT_LOG_FORMAT}`, "--", file], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10_000 });
    return raw.split("\n").filter(Boolean).map(line => { const [hash, date, author, message] = line.split("\x1f"); return { hash: hash.slice(0, 7), date, author, message }; });
  } catch { return []; }
}
function referencedTargets(entity) {
  const targets = new Set();
  for (const spec of Object.values(entity.attributes || {})) if (spec.type === "reference" && spec.entity) targets.add(spec.entity);
  for (const spec of Object.values(entity.relationships || {})) if (spec.entity) targets.add(spec.entity);
  return targets;
}

/**
 * Builds the generic Dynamic API request handler: instance-data CRUD, use-case execution, and
 * feature lifecycle — everything an application-independent runtime needs, with no dependency on
 * a Workbench UI or any model-editing capability. `ctx` carries the loaded, read-only-from-here
 * model (entities/useCases) and the live Store.
 *
 * Accepts an optional `designRoutes` handler (from a Workbench build, e.g. designer/src/routes.js)
 * tried first so editing/design endpoints can be composed in without runtime importing designer.
 */
export function createRoutes(ctx, designRoutes, { readBody = body } = {}) {
  const {
    root, appConfigDir, packageInfo, instanceId, startupNumber, persistence, dataFile, accessLogFile,
    entities, useCases, store,
    entityFromPath, modelObject, saveData, capabilities = () => [],
  } = ctx;
  // The Workbench's "Bypass authorization" (development) skips the role checks for its own requests.
  // A cross-origin frontend cannot send this header: the CORS response does not allow it.
  // A list's filters are the query parameters that name one of the entity's attributes
  // (?client=c1); any other (the Workbench's ?folder=, which names the project) is not a filter.
  const listFilters = (entityName, url) => {
    const attributes = entities.get(entityName)?.attributes || {};
    const filters = Object.fromEntries([...url.searchParams].filter(([key]) => Object.hasOwn(attributes, key)));
    return Object.keys(filters).length ? filters : undefined;
  };
  const authorize = (req, entityName, operationName, record) => req.headers["x-mde-bypass-authorization"] === "1" ? undefined : assertAuthorized(entities.get(entityName), operationName, requestRole(req), record);

  async function handleRequest(req, res) {
    try {
      if (designRoutes && await designRoutes(req, res)) return;
      const url = new URL(req.url, "http://localhost");
      if (req.method === "GET" && url.pathname === "/version") return send(res, 200, { version: packageInfo.version, startupNumber, instanceId });
      if (req.method === "GET" && url.pathname === "/database/status") return send(res, 200, persistence === "postgres" ? store.status() : { mode: "json", file: dataFile, version: null, lastSql: null, lastSqlAt: null });
      if (req.method === "GET" && url.pathname === "/model") return send(res, 200, modelObject());
      if (req.method === "GET" && url.pathname === "/capabilities") return send(res, 200, capabilities());
      if (req.method === "GET" && url.pathname === "/use-cases") return send(res, 200, Object.fromEntries(useCases));
      // Shared by every /files/* route: resolves a request path against appConfigDir and
      // confirms it stays within the repository root OR the app's own folder (navigation
      // config may legitimately point outside the app's directory — e.g. "../framework/
      // workbench" — and the app itself need not live inside the repository). Returns the
      // resolved path, or sends a 400 and returns null.
      function resolveFilesPath(requested) {
        // A leading "/" (or "\") in `requested` must still mean "relative to appConfigDir" — left
        // unstripped, Node's path.resolve() treats it as root-relative to appConfigDir's own drive
        // on Windows (path.resolve("C:\\app", "/specs/x.md") -> "C:\\specs\\x.md", discarding
        // "C:\\app" entirely) or as filesystem-absolute on POSIX, either way resolving somewhere
        // this function never intended and then failing the containment check below for the wrong
        // reason. See workbench/src/security/safe-path.ts's resolveWithin for the same fix.
        const resolved = path.resolve(appConfigDir, String(requested || "").replace(/^[/\\]+/, ""));
        const inside = (base) => {
          const [a, b] = process.platform === "win32" ? [path.resolve(base).toLowerCase(), resolved.toLowerCase()] : [path.resolve(base), resolved];
          return b === a || b.startsWith(a + path.sep);
        };
        if (!inside(root) && !inside(appConfigDir)) { send(res, 400, { error: "path must stay within the repository or the application folder" }); return null; }
        return resolved;
      }
      if (req.method === "GET" && url.pathname === "/files/stat") {
        const requested = url.searchParams.get("path");
        if (!requested) return send(res, 400, { error: "path is required" });
        const resolved = resolveFilesPath(requested);
        if (resolved === null) return;
        if (!fs.existsSync(resolved)) return send(res, 404, { error: "Not found" });
        return send(res, 200, { path: requested, kind: fs.statSync(resolved).isDirectory() ? "folder" : "file" });
      }
      if (req.method === "GET" && url.pathname === "/files/content") {
        const requested = url.searchParams.get("path");
        if (!requested) return send(res, 400, { error: "path is required" });
        const resolved = resolveFilesPath(requested);
        if (resolved === null) return;
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return send(res, 404, { error: "File not found" });
        if (BINARY_EXTENSIONS.has(path.extname(resolved).toLowerCase())) return send(res, 415, { error: "Binary files are not readable as text — use a different route to fetch raw bytes." });
        return send(res, 200, { path: requested, content: fs.readFileSync(resolved, "utf8") });
      }
      if (req.method === "GET" && url.pathname === "/files/list") {
        const requested = url.searchParams.get("path") || ".";
        const resolved = resolveFilesPath(requested);
        if (resolved === null) return;
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) return send(res, 404, { error: "Folder not found" });
        const entries = fs.readdirSync(resolved, { withFileTypes: true })
          .filter(entry => !entry.name.startsWith("."))
          .map(entry => ({ name: entry.name, kind: entry.isDirectory() ? "folder" : "file" }))
          .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "folder" ? -1 : 1));
        return send(res, 200, { path: requested, entries });
      }
      if (req.method === "GET" && url.pathname === "/files/detail") {
        const requested = url.searchParams.get("path");
        if (!requested) return send(res, 400, { error: "path is required" });
        const resolved = resolveFilesPath(requested);
        if (resolved === null) return;
        if (!fs.existsSync(resolved)) return send(res, 404, { error: "Not found" });
        const stat = fs.statSync(resolved);
        return send(res, 200, {
          path: requested, kind: stat.isDirectory() ? "folder" : "file",
          createdAt: stat.birthtime.toISOString(), modifiedAt: stat.mtime.toISOString(), size: stat.size,
          gitLog: gitLog(root, resolved),
        });
      }
      if (req.method === "GET" && url.pathname === "/artifact-detail") {
        const kind = url.searchParams.get("kind"), name = url.searchParams.get("name");
        if (kind !== "entity" && kind !== "use-case") return send(res, 400, { error: "kind must be entity or use-case" });
        const collection = kind === "entity" ? entities : useCases;
        const artifact = collection.get(name), sourceFile = collection.sourceFiles?.get(name);
        if (!artifact || !sourceFile) return send(res, 404, { error: "Unknown " + kind });
        const stat = fs.statSync(sourceFile);
        const referencedBy = kind === "entity" ? [...entities.entries()].filter(([n, e]) => n !== name && referencedTargets(e).has(name)).map(([n]) => n) : [];
        const derivesFrom = kind === "entity" ? [...referencedTargets(artifact)]
          : [...new Set([...(artifact.steps || []).filter(step => step.invoke).map(step => step.invoke.entity.startsWith("$") ? artifact.inputs?.[step.invoke.entity.slice(1)]?.entity : step.invoke.entity), ...(artifact.operations || []).map(op => op.entity)].filter(Boolean))];
        // Each related name is always an entity (derivesFrom for a use case resolves to entity
        // names too, per the expression above) — its own file, when known, lets a caller like
        // File Viewer link straight to it instead of just showing a label. Kept as a sibling
        // {name -> path} map rather than changing referencedBy/derivesFrom's own shape, since
        // doc-view.js and existing tests already depend on those being plain name arrays.
        const pathsByName = Object.fromEntries([...referencedBy, ...derivesFrom].map(n => {
          const file = entities.sourceFiles?.get(n);
          return [n, file ? path.relative(appConfigDir, file).split(path.sep).join("/") : null];
        }));
        return send(res, 200, {
          path: path.relative(appConfigDir, sourceFile).split(path.sep).join("/"),
          createdAt: stat.birthtime.toISOString(), modifiedAt: stat.mtime.toISOString(), size: stat.size,
          referencedBy, derivesFrom, paths: pathsByName,
          gitLog: gitLog(root, sourceFile),
        });
      }
      if (req.method === "POST" && url.pathname.startsWith("/use-cases/") && url.pathname.endsWith("/run")) {
        const name = decodeURIComponent(url.pathname.split("/")[2]), uc = useCases.get(name); if (!uc) return send(res, 404, { error: "Unknown use case" });
        if (!uc.steps) return send(res, 400, { error: `"${name}" is a walkthrough: run its entity operations one by one` });
        const input = await readBody(req); let result; const results = [];
        for (let index = 0; index < uc.steps.length; index++) { const step = uc.steps[index]; if (step.invoke) { const inv = step.invoke, entityInput = inv.entity.startsWith("$") ? inv.entity.slice(1) : null;const entityName=entityInput?uc.inputs[entityInput].entity:inv.entity;const recordId=entityInput?input[entityInput]:input.id;const args={};for(const[k,v]of Object.entries(inv.arguments||{}))args[k]=typeof v==="string"&&v.startsWith("$")?input[v.slice(1)]:v;authorize(req,entityName,inv.operation,recordId?await store.get(entityName,recordId):args);result=await store.execute(entityName,inv.operation,{id:recordId,data:args,actor:requestActor(req)});results.push({step:index+1,title:step.title||inv.operation,result});} }
        saveData(); return send(res, 200, { useCase: name, outcome: uc.outcome, result, results });
      }

      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] === "history" && req.method === "GET") { const entity = entityFromPath(parts[1]), id = parts[2]; if (!entity || !id) return send(res, 404, { error: "Unknown history target" }); return send(res, 200, await store.history(entity, decodeURIComponent(id))); }
      if (parts[0] === "data") {
        const entity = entityFromPath(parts[1]), id = parts[2];
        if (!entity) return send(res, 404, { error: "Unknown entity" });
        if (req.method === "GET" && !id) { authorize(req, entity, "list"); const rows=await store.list(entity,listFilters(entity,url));return send(res,200,rows[0]?._labels?rows:await Promise.all(rows.map(async row=>({...row,_labels:await store.resolveLabels(entity,row)})))); }
        if (req.method === "GET" && id) { const record=await store.get(entity,decodeURIComponent(id));authorize(req,entity,"get",record);return send(res,record?200:404,record?{...record,_labels:await store.resolveLabels(entity,record)}:{error:"Not found"}); }
        if (req.method === "POST" && !id) { const data=await readBody(req);authorize(req,entity,"create",data);const value=await store.execute(entity,"create",{data,actor:requestActor(req)});saveData();return send(res,201,value); }
        if (req.method === "PATCH" && id) {
          const recordId=decodeURIComponent(id),data=await readBody(req);authorize(req,entity,"update",{...await store.get(entity,recordId),...data});const value=await store.execute(entity,"update",{id:recordId,data,actor:requestActor(req)});
          if (value) saveData(); return send(res, value ? 200 : 404, value ?? { error: "Not found" });
        }
        if (req.method === "DELETE" && id) { const recordId=decodeURIComponent(id);authorize(req,entity,"delete",await store.get(entity,recordId));const deleted=await store.execute(entity,"delete",{id:recordId,actor:requestActor(req)});if(deleted)saveData();return send(res,deleted?204:404); }
      }

      const [, api, collection, id] = url.pathname.split("/");
      if (api !== "api") return send(res, 404, { error: "Not found" });
      const entity = entityFromPath(collection);
      if (!entity) return send(res, 404, { error: "Unknown entity" });
      if (req.method === "GET" && !id) { authorize(req,entity,"list");return send(res,200,await store.execute(entity,"list")); }
      if (req.method === "GET" && id) { const value=await store.execute(entity,"get",{id});authorize(req,entity,"get",value);return send(res,value?200:404,value??{error:"Not found"}); }
      if (req.method === "POST" && !id) { const data=await readBody(req);authorize(req,entity,"create",data);const value=await store.execute(entity,"create",{data,actor:requestActor(req)});saveData();return send(res,201,value); }
      if (req.method === "PATCH" && id) {
        const data=await readBody(req);authorize(req,entity,"update",{...await store.get(entity,id),...data});const value=await store.execute(entity,"update",{id,data,actor:requestActor(req)});
        if (value) saveData(); return send(res, value ? 200 : 404, value ?? { error: "Not found" });
      }
      if (req.method === "DELETE" && id) { authorize(req,entity,"delete",await store.get(entity,id));const deleted=await store.execute(entity,"delete",{id,actor:requestActor(req)});if(deleted)saveData();return send(res,deleted?204:404); }
      if (req.method === "POST" && id) { const operation=decodeURIComponent(id),data=await readBody(req);authorize(req,entity,operation,data.id?await store.get(entity,data.id):data);const value=await store.execute(entity,operation,{...data,actor:requestActor(req)});saveData();return send(res,200,value); }
      return send(res, 405, { error: "Method not allowed" });
    } catch (error) { return send(res, error.status || 400, { error: error.message, violations: error.violations || [] }); }
  }

  return async function loggedRequest(req, res) {
    return withCorrelationId(async () => {
      const start = process.hrtime.bigint();
      const { method } = req;
      const requestPath = req.url.split("?")[0];
      logLine("http", `→ ${method} ${requestPath}${requestRole(req) ? ` role=${requestRole(req)}` : ""}`);
      res.on("finish", () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        logLine("http", `← ${method} ${requestPath} ${res.statusCode} ${ms.toFixed(1)}ms`);
      });
      return handleRequest(req, res);
    }, accessLogFile);
  };
}
