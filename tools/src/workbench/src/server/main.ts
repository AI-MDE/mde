import { packageRoot, repositoryRoot, workbenchRoot } from '../../../paths.mjs';
// One server process, with lazily constructed project bundles selected per request.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { loadProjectKeys, projectAllows } from "./project-keys.mjs";
import { createHostedAuth } from "./hosted-auth.mjs";
import { fileURLToPath } from "node:url";
import { parseCliArgs, resolveAppConfigPath, type CliArgs } from "./context.ts";
import { getOrBuildBundle, closeAllBundles } from "./project-bundle.ts";
import { registerProject, resolveRegisteredProject } from "./registry.ts";
import { loadWorkbenchConfig } from "./workbench-config.ts";
import { resolveProjectForRequest, setProjectCookie } from "./request-project.ts";
import { createWizardRoutes } from "../routes/wizard.ts";
import { createPickerRoutes } from "../routes/picker.ts";
import { WorkbenchSettings } from "./workbench-settings.ts";
import { servePageView } from "../routes/page-view.ts";
import { serveSharedAsset } from "../services/Files.ts";
import { RequestGuard } from "../core/server/RequestGuard.ts";

export async function startWorkbench(cliArgs: CliArgs = {}) {
  const root = repositoryRoot;

  const port = Number(cliArgs.port || process.env.MDE_WORKBENCH_PORT || 3091);
  // This machine only, by default: listening on every interface (--host 0.0.0.0) is a choice.
  const host = (cliArgs.host as string) || process.env.MDE_WORKBENCH_HOST || "127.0.0.1";
  // The first check on every request: a known Host, and no cross-site request (RequestGuard.ts).
  const secure = cliArgs.secure === true || cliArgs.secure === "true";
  const publicOrigin = secure ? process.env.MDE_WORKBENCH_PUBLIC_ORIGIN || "" : "";
  const guard = RequestGuard.fromEnvironment(host, secure ? { ...process.env, MDE_WORKBENCH_ALLOWED_HOSTS: [process.env.MDE_WORKBENCH_ALLOWED_HOSTS, new URL(publicOrigin).hostname].filter(Boolean).join(",") } : process.env);
  const refused = (req: http.IncomingMessage, res: http.ServerResponse) => {
    const reason = guard.refusal(req);
    if (!reason) return false;
    // Said in the log with where the request came from, so a refusal a person meets can be traced to its link or page.
    const h = req.headers;
    console.warn(`Refused (${reason}): ${req.method} ${req.url} host=${h.host ?? "-"} sec-fetch-site=${h["sec-fetch-site"] ?? "-"} sec-fetch-dest=${h["sec-fetch-dest"] ?? "-"} origin=${h.origin ?? "-"} referer=${h.referer ?? "-"}`);
    res.statusCode = 403;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end(`Refused (${reason}): this request came from another site${h.referer || h.origin ? ` (${h.origin ?? new URL(String(h.referer)).origin})` : ", which didn't say which"}. Open the Workbench from its own address, ${h.host ? `http://${h.host}/` : "its address"}.`);
    return true;
  };

  // The Workbench's own configuration (workbench-config.ts): its plugins, the site preset, and which
  // projects it may serve. Read once; it travels to every project's context with cliArgs.
  const config = loadWorkbenchConfig(cliArgs);
  cliArgs.workbenchConfig = config;
  const site = config.site;
  if (secure && (site || !config.accessRoot || !["127.0.0.1", "::1", "localhost"].includes(host))) throw new Error("Secure Workbench requires an existing root, loopback host and no public site mode");
  let hostedAuth: ReturnType<typeof createHostedAuth> | null = null;
  if (secure) {
    delete process.env.MDE_WORKBENCH_KEY;
    hostedAuth = createHostedAuth({ projectKeys: loadProjectKeys(config.accessRoot!, config.allows), origin: publicOrigin });
  }
  const pickerRoutes = createPickerRoutes({ allows: config.allows, readOnly: config.site, accessRoot: config.accessRoot, folders: config.folders, hosted: secure });
  // Plugins and families saved on the Settings page apply at once: every project is built again,
  // with them, on its next request.
  const settings = new WorkbenchSettings(config, cliArgs, () => closeAllBundles());
  const accessLogFile = path.join(root, ".server.log");
  // A site also creates no project (no setup wizard) and opens no folder by path.
  const refuse = (res: http.ServerResponse) => { res.statusCode = 403; res.setHeader("content-type", "text/plain; charset=utf-8"); res.end("This Workbench is a read-only site."); };
  const notFound = (res: http.ServerResponse) => { res.statusCode = 404; res.setHeader("content-type", "text/plain; charset=utf-8"); res.end("Project not found."); };
  const looksLikePath = (token: string) => /[/\\]/.test(token) || /^[a-zA-Z]:/.test(token);

  // Set once at the bottom of this file, when --app/--project was given at launch and its mde.json
  // already exists — the "convenience default" a request falls back to when NO project resolves at
  // all (no "?folder=", no cookie yet), so `mde workbench <folder> --port <port>` still behaves like the
  // single-project process it used to be: open the browser, land straight in the app, no picker
  // click required. Left null in true multi-project mode (no --project/--app at launch), where the
  // picker is the only sensible thing to show for a request that names no project.
  let defaultProject: string | null = null;

  function logStartup(message: string) {
    console.log(message);
    if (!config.plugins.logs) return;
    try { fs.mkdirSync(path.dirname(accessLogFile), { recursive: true }); fs.appendFileSync(accessLogFile, `${new Date().toISOString()} [-] ${message}\n`); } catch { /* best-effort */ }
  }

  // A project whose mde.json fails to load/validate gets its own small error page instead of
  // bringing down request handling for every OTHER already-working project sharing this process —
  // the multi-project equivalent of the old single-project startFailureServer(). Not cached: a
  // fixed-up mde.json should be retried on the very next request, not require a process restart.
  function sendBuildError(res: http.ServerResponse, appConfigPath: string, err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[main] Could not build Workbench context for ${appConfigPath}:`, err);
    res.statusCode = 500;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end(`This project could not be loaded:\n\n${message}\n\nFix the issue above, then reload.`);
  }

  const sharedAssets = path.join(workbenchRoot, "public", "workbench");
  const server = http.createServer((req, res) => {
    if (refused(req, res)) return;
    const url = new URL(req.url || "/", `http://${req.headers.host}`);

    (async () => {
      // Authenticate before ANY shared/project/management route, including rendered pages.
      if (hostedAuth && await hostedAuth.handle(req, res, url)) return;
      // Rendered project pages name their project in the path, not the cookie (see page-view.ts).
      const boundManifest: string | null = hostedAuth?.projectFor(req) ?? null;
      if (secure && !boundManifest) { res.writeHead(401); res.end("Project authentication required"); return; }
      const allows = (candidate: string) => config.allows(candidate) && (!boundManifest || projectAllows(boundManifest, candidate));
      if (servePageView(req, res, url, allows)) return;
      // The Workbench's stylesheets and scripts need no project: served before one is resolved.
      if (serveSharedAsset(sharedAssets, req, res, url)) return;
      const requested = url.searchParams.get("folder");
      // A project session cannot administer the server or browse/create other folders.
      if (secure && (url.pathname === "/new" || url.searchParams.get("setup") === "1" || url.pathname.startsWith("/wizard") || url.pathname === "/picker/folders" || url.pathname === "/picker/open" || url.pathname === "/picker/github" || (url.pathname === "/api/workbench-settings" && req.method !== "GET"))) { res.writeHead(403); res.end("Operator-only route"); return; }
      if (site) {
        const creates = url.pathname === "/new" || url.searchParams.get("setup") === "1" || url.pathname.startsWith("/wizard");
        const opens = req.method !== "GET" && url.pathname.startsWith("/picker/");
        if (creates || opens) { refuse(res); return; }
      }
      // A folder outside what the configuration allows is never opened, nor even registered.
      if (requested && looksLikePath(requested) && !allows(requested)) { notFound(res); return; }
      if (["/wizard.js", "/wizard.css"].includes(url.pathname)) {
        if (await createWizardRoutes({ root, frameworkDir: packageRoot, project: root })(req, res, url)) return;
      }
      if (url.pathname === "/new" || url.searchParams.get("setup") === "1") {
        const folder = url.searchParams.get("folder") || "";
        if (!path.isAbsolute(folder) || !isEffectivelyEmpty(folder)) {
          res.statusCode = 400;
          res.end("Choose an absolute path to a new or empty folder. Return to /picker to try again.");
          return;
        }
        const wizardUrl = new URL(url);
        if (wizardUrl.pathname === "/new") wizardUrl.pathname = "/";
        if (await createWizardRoutes({ root, frameworkDir: packageRoot, project: path.resolve(folder),
          onCreated: () => { registerProject(path.join(folder, "mde.json")); },
        })(req, res, wizardUrl)) return;
      }
      // "/picker/*" always wins, even when a project cookie/default is already set — otherwise,
      // once ANY project has ever resolved for this browser (including via defaultProject below),
      // the picker becomes permanently unreachable: project resolution would keep succeeding first
      // and dispatch straight into that project's own bundle (which 404s on a path it doesn't
      // recognize) instead of ever reaching pickerRoutes. Explicit navigation to the picker (a
      // "switch project" link/bookmark) must work regardless of what's currently resolved.
      // The Settings page's API (workbench-settings.ts): the Workbench's own configuration, the same
      // for every project, so answered before (and whatever) a project resolves.
      if (await settings.handle(req, res, url)) return;
      if (url.pathname === "/picker" || url.pathname.startsWith("/picker/") || url.pathname === "/picker.js" || url.pathname === "/picker.css") {
        const scopedPicker = boundManifest ? createPickerRoutes({ allows, readOnly: true, accessRoot: config.accessRoot, folders: [path.dirname(boundManifest)], hosted: true }) : pickerRoutes;
        if (await scopedPicker(req, res, url)) return;
      }

      const explicitOnly = url.pathname === "/" || url.pathname === "/index.html";
      const requestedFolder = url.searchParams.get("folder");
      let project = resolveProjectForRequest(req, res, url, { explicitOnly, allows });
      if (project && !allows(project.path)) { notFound(res); return; }
      if (requestedFolder && !project) {
        res.statusCode = 404;
        res.end("Project folder not found. Open /picker to choose a folder or create a project.");
        return;
      }
      // Nothing resolved from "?folder="/cookie, but this process DOES have a launch-time default
      // (--project/--app pointed at an existing mde.json) — fall back to it and set the cookie, so
      // a bare first visit lands directly in that app instead of the picker. Real multi-project use
      // (no launch-time default) still falls through to the picker below when nothing resolves.
      // The default obeys the configuration like any other project: one outside accessRoot/folders
      // (the folder the server happened to start in) is not served; the picker is shown instead.
      const fallback = boundManifest || defaultProject;
      if (!project && fallback && allows(fallback)) {
        project = resolveRegisteredProject(fallback, allows);
        if (project) setProjectCookie(res, project);
      }

      if (secure && !project) { notFound(res); return; }
      if (!project) {
        // No project resolved at all: the picker (list registered projects / open one by path).
        // Every route under it (picker.js/css, /picker/projects, /picker/open) also has to work
        // with no project resolved, which is exactly picker.ts's own scope.
        if (await pickerRoutes(req, res, url)) return;
        res.statusCode = 404;
        res.end("Not found");
        return;
      }

      const appConfigPath = project.path;
      // No mde.json — either genuinely gone (deleted/moved after being registered: the folder is
      // now empty or gone too) or a manifest-less-but-real folder being intentionally browsed as-is
      // (registerProject accepted it precisely because main.ts's own startup branch — or a picker
      // "open by path" — found real content there; see registry.ts's stillHasContent). Only the
      // former goes to the setup wizard; the latter falls through to buildContext(), which
      // synthesizes a default manifest for it (see context.ts's own comment on hasManifest).
      if (!secure && !site && !fs.existsSync(appConfigPath) && isEffectivelyEmpty(path.dirname(appConfigPath))) {
        // Registered once, but mde.json (and everything else) is gone now — send this one request
        // to the setup wizard scoped to that same folder rather than erroring, since re-running the
        // wizard there is the natural recovery.
        const wizardRoutes = createWizardRoutes({
          root, frameworkDir: packageRoot, project: path.dirname(appConfigPath),
          onCreated: async () => { registerProject(appConfigPath); },
        });
        if (await wizardRoutes(req, res, url)) return;
        res.statusCode = 404;
        res.end("Not found");
        return;
      }

      let bundle;
      try {
        bundle = await getOrBuildBundle(appConfigPath, cliArgs, root);
      } catch (err) {
        sendBuildError(res, appConfigPath, err);
        return;
      }
      await bundle.handleRequest(req, res);
    })().catch((err) => {
      console.error("[main] Request handling failed:", err);
      if (!res.headersSent) { res.statusCode = 500; res.end("Internal error"); }
    });
  });

  // A folder with real content but no mde.json yet (e.g. hand-authored specs, a project mid-
  // migration) is browsed as-is — not sent to the setup wizard, which is for a genuinely EMPTY
  // folder with nothing to lose by wizard-scaffolding it. "Empty" ignores dotfiles/dirs (a bare
  // ".git" from `git init` alone shouldn't count as real content) — anything else present means
  // there's something worth browsing.
  function isEffectivelyEmpty(dir: string): boolean {
    let entries: string[];
    try { entries = fs.readdirSync(dir); } catch { return true; }
    return entries.every((name) => name.startsWith("."));
  }

  // --app/--project at launch pre-registers that project, so a person running
  // `mde workbench app` still lands directly in it via the cookie set on first visit,
  // same as before multi-project serving existed — this is a convenience default, not a
  // requirement; the picker works with zero pre-registered projects too.
  const servers = new Set([server]);
  let stopping: Promise<void> | null = null;
  const shutdown = () => stopping ||= (async () => {
    const closed = Promise.all([...servers].map(current => new Promise<void>(resolve => current.close(() => resolve()))));
    await closeAllBundles();
    for (const current of servers) current.closeAllConnections();
    await closed;
    for (const signal of ["SIGINT", "SIGTERM"] as const) process.off(signal, onSignal);
  })();
  const onSignal = () => { void shutdown().catch(error => { console.error("Shutdown failed", error); process.exitCode = 1; }); };
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, onSignal);

  const launchAppConfigPath = resolveAppConfigPath(cliArgs, root);
  if (secure || (config.accessRoot && !cliArgs.project && !cliArgs.app)) {
    server.listen(port, host, () => logStartup(`MDE Workbench listening on ${host}:${port} — root: ${config.accessRoot}`));
  } else if (!config.allows(launchAppConfigPath)) {
    // A project outside what the configuration allows is never the default: the picker lists what is.
    server.listen(port, host, () => {
      logStartup(`MDE Workbench listening on ${host}:${port} — ${launchAppConfigPath} is outside the configured access, so no default project; open the picker to choose one.`);
    });
  } else if (fs.existsSync(launchAppConfigPath)) {
    registerProject(launchAppConfigPath);
    defaultProject = launchAppConfigPath;
    server.listen(port, host, () => {
      logStartup(`MDE Workbench listening on ${host}:${port} — default project: ${launchAppConfigPath}`);
    });
  } else if ((cliArgs.app || cliArgs.project) && !isEffectivelyEmpty(path.dirname(launchAppConfigPath))) {
    // No mde.json, but the folder isn't empty either — browse it as-is (context.ts's own
    // synthesized-manifest path: a plain filesystem tree, full viewer/editor/details/search/git
    // history, just no metamodel-link badge since there's no real manifest — see FileService.ts's
    // hasManifest). Registering it lets the SAME multi-project `server` (declared above) resolve it
    // like any other project from here on, no wizard hand-off needed at all.
    registerProject(launchAppConfigPath);
    defaultProject = launchAppConfigPath;
    server.listen(port, host, () => {
      logStartup(`MDE Workbench listening on ${host}:${port} — browsing ${path.dirname(launchAppConfigPath)} (no mde.json yet)`);
    });
  } else if (cliArgs.app || cliArgs.project) {
    // Explicitly pointed at a folder with no mde.json yet: run the setup wizard for JUST that one
    // request path, same as the old single-project behavior, rather than dropping to the generic
    // picker (which has nothing to show for a folder that was just explicitly named). On success,
    // hand off from wizard mode to the same multi-project `server` declared above, on the same
    // port, IN THIS SAME PROCESS — same fix as before multi-project serving existed ("refresh got
    // me back to the wizard" / "switched to full workbench then died"), just handing off to the
    // multi-project server this time instead of a single-project one.
    if (!config.allows(launchAppConfigPath)) throw new Error("Setup folder is outside the configured access root");
    const project = path.dirname(launchAppConfigPath);
    const wizardRoutes = createWizardRoutes({
      root, frameworkDir: packageRoot, project,
      onCreated: async () => {
        registerProject(launchAppConfigPath);
        defaultProject = launchAppConfigPath;
        console.log(`Application created at ${project} — switching this server from setup wizard to the Workbench...`);
        await new Promise<void>((resolve) => wizardServer.close(() => resolve()));
        servers.delete(wizardServer);
        server.listen(port, host, () => {
          logStartup(`MDE Workbench listening on ${host}:${port} — default project: ${launchAppConfigPath}`);
        });
      },
    });
    const wizardServer = http.createServer((req, res) => {
      if (refused(req, res)) return;
      const url = new URL(req.url || "/", `http://${req.headers.host}`);
      (async () => {
        if (hostedAuth && await hostedAuth.handle(req, res, url)) return true;
        return wizardRoutes(req, res, url);
      })().then((handled) => {
        if (!handled) { res.statusCode = 404; res.end("Not found"); }
      }).catch((err) => {
        res.statusCode = err?.status || 500;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ error: err?.message || "Internal error" }));
      });
    });
    servers.add(wizardServer);
    wizardServer.listen(port, host, () => {
      logStartup(`MDE Setup Wizard listening on ${host}:${port} — no mde.json found at ${launchAppConfigPath}`);
      console.log(`Open http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${port}/ to create the application.`);
    });
  } else {
    server.listen(port, host, () => {
      logStartup(`MDE Workbench listening on ${host}:${port} — no default project; open the picker to choose one.`);
    });
  }

  // Return only once the chosen HTTP server has bound successfully. Callers receive
  // startup failures directly rather than an opaque child-process exit code.
  const active = [...servers].find(current => current.listening) || [...servers].at(-1)!;
  if (!active.listening) await new Promise<void>((resolve, reject) => {
    const ready = () => { active.off("error", failed); resolve(); };
    const failed = (error: Error) => { active.off("listening", ready); void shutdown().then(() => reject(error), reject); };
    active.once("listening", ready); active.once("error", failed);
  });
  return { server: active, close: shutdown };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await startWorkbench(parseCliArgs(process.argv.slice(2)));
}
