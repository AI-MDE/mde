// WizardRoutes: serves the browser-based setup wizard when the Workbench is started against a
// folder with no app.json yet — the HTTP equivalent of `mde init`'s terminal prompts,
// sharing the exact same file-writing/git logic (src/cli/app-scaffold.mjs) so a new
// application ends up identical regardless of which front-end created it. This is the ONLY
// route set active in wizard mode (see main.ts) — no app.json means no entities/use-cases/specs
// to serve, so none of the normal Workbench routes apply until the wizard actually creates one.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send, html } from "../server/http.ts";
import { setProjectCookie } from "../server/request-project.ts";
import {
  createApp, listStackPresets, listArchitecturePresets, listStrategyPresets, detectGit, suggestedGoals,
} from "../../../cli/app-scaffold.mjs";

export interface WizardContext {
  root: string;          // the MDE tools root
  frameworkDir: string;  // root/framework
  project: string;       // the folder mde workbench was pointed at (app.json's future home)
  // Called once /wizard/create has actually written app.json to disk AND the success response
  // has finished sending to the browser (never before — closing the server that's still
  // delivering this same response would itself turn into a client-side "Failed to fetch").
  // main.ts uses this to hand the process off from wizard mode into the real Workbench, on the
  // same port, without requiring a manual restart.
  onCreated?: () => void | Promise<void>;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const wizardPublicDir = path.join(here, "..", "..", "public", "wizard");

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }

export function createWizardRoutes(ctx: WizardContext) {
  return async function handleWizardRoutes(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      html(res, fs.readFileSync(path.join(wizardPublicDir, "index.html"), "utf8"));
      return true;
    }
    if (req.method === "GET" && url.pathname === "/wizard.js") {
      res.statusCode = 200;
      res.setHeader("content-type", "text/javascript; charset=utf-8");
      res.setHeader("cache-control", "no-store");
      res.end(fs.readFileSync(path.join(wizardPublicDir, "wizard.js"), "utf8"));
      return true;
    }
    if (req.method === "GET" && url.pathname === "/wizard.css") {
      res.statusCode = 200;
      res.setHeader("content-type", "text/css; charset=utf-8");
      res.setHeader("cache-control", "no-store");
      res.end(fs.readFileSync(path.join(wizardPublicDir, "wizard.css"), "utf8"));
      return true;
    }

    // Everything the wizard's 6 steps need to render, in one call: suggested name (folder's own
    // name), suggested Goals, and every catalog with its recommended/default entry already
    // marked — the client never has to know catalog file locations or defaulting rules itself.
    if (req.method === "GET" && url.pathname === "/wizard/setup") {
      const name = path.basename(ctx.project);
      send(res, 200, {
        project: ctx.project,
        name,
        suggestedGoals: suggestedGoals(name),
        strategies: listStrategyPresets(ctx.frameworkDir).map(({ file, ...rest }) => rest),
        architectures: listArchitecturePresets(ctx.frameworkDir),
        stacks: listStackPresets(ctx.frameworkDir),
        git: detectGit(ctx.project),
      });
      return true;
    }

    // Step 6 "GO" (or "Save Setup" — the client sends the same payload either way; "Save Setup"
    // is a client-side "keep the form filled in, don't navigate away yet" affordance, not a
    // different server action — there is no partial/draft app.json to save separately from a
    // real one).
    if (req.method === "POST" && url.pathname === "/wizard/create") {
      // Input files come base64-encoded in the same request: a larger limit than other routes.
      const data = await body(req, 32 * 1024 * 1024);
      const inputs = Array.isArray(data.inputs) ? data.inputs : [];
      if (inputs.some((f: any) => !f || typeof f.name !== "string" || !f.name.trim() || typeof f.data !== "string")) throw badRequest("Each input file needs a name and its content");
      if (typeof data.name !== "string" || !data.name.trim()) throw badRequest("Application name is required");
      const strategies = listStrategyPresets(ctx.frameworkDir);
      const architectures = listArchitecturePresets(ctx.frameworkDir);
      const stacks = listStackPresets(ctx.frameworkDir);
      const findById = <T extends { id: string }>(list: T[], id: unknown) => (typeof id === "string" && id ? list.find((p) => p.id === id) || null : null);
      const gitOptions = data.gitOptions && typeof data.gitOptions === "object" && !Array.isArray(data.gitOptions) ? data.gitOptions : {};
      const result = createApp({
        project: ctx.project,
        frameworkDir: ctx.frameworkDir,
        name: data.name,
        requirements: typeof data.requirements === "string" ? data.requirements : "",
        inputs: inputs.map((f: any) => ({ name: f.name, content: Buffer.from(f.data, "base64") })),
        goal: typeof data.goal === "string" ? data.goal : "",
        strategy: findById(strategies, data.strategy),
        architecture: findById(architectures, data.architecture),
        stack: findById(stacks, data.stack),
        gitOptions: {
          mode: gitOptions.mode === "existing" || gitOptions.mode === "init" ? gitOptions.mode : "none",
          branch: typeof gitOptions.branch === "string" ? gitOptions.branch : undefined,
          commit: gitOptions.commit !== false,
        },
      });
      if (!result.ok) { send(res, 409, { error: result.error }); return true; }
      // Set the project cookie on THIS response, before the client's follow-up polling
      // (waitForHandoff's /api/version fetches) — those requests carry no "?folder=" of their
      // own, so without this cookie they'd resolve to no project at all (the picker) instead of
      // the project that was just created, in a multi-project process (see request-project.ts).
      // Only `.path` is read back off this object (resolveRegisteredProject treats a raw path as
      // auto-registering), so the id/name/lastSeen here are placeholders — the registry's own
      // registerProject() call in onCreated below assigns the real id.
      const appConfigPath = path.join(ctx.project, "mde.json");
      setProjectCookie(res, { id: "", name: "", path: appConfigPath, lastSeen: "" });
      if (ctx.onCreated) res.once("finish", () => { Promise.resolve(ctx.onCreated!()).catch((err) => console.error("[wizard] onCreated handoff failed:", err)); });
      send(res, 201, result);
      return true;
    }

    return false;
  };
}
