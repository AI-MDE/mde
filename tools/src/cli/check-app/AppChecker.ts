// `mde check-app` (mde specs/design/tools/check-app.md): the application tested mechanically from its design, against it
// running. Built in steps; this one has the pages and the navigation: for every role the access control names, its menu
// and every page on it, opened in a headless browser of the tool's own (Playwright), checked and photographed. The
// application is started when it isn't running (and stopped after, its data as it was), as `mde prepare`'s dry run does.
// The report: evidence/check-app/report.json and report.md, the screenshots beside them in screens/<role>/.
import fs from "node:fs";
import path from "node:path";
import { AppRunner } from "@omnibuilder/runtime/runner";
import { RoleSessions } from "./RoleSessions.ts";
import { PagesCheck } from "./PagesCheck.ts";
import type { CheckReport, PartName } from "./types.ts";

type Json = Record<string, any>;

export class AppChecker {
  readonly project: string;
  readonly #manifest: Json;
  readonly #log: (line: string) => void;
  readonly #parts: Set<PartName>;
  readonly #onlyRole: string | null;

  constructor(project: string, { parts = ["pages", "navigation"], role = null, log = (l: string) => console.log(l) }: { parts?: PartName[]; role?: string | null; log?: (line: string) => void } = {}) {
    this.project = path.resolve(project);
    this.#manifest = JSON.parse(fs.readFileSync(path.join(this.project, "mde.json"), "utf8"));
    this.#parts = new Set(parts);
    this.#onlyRole = role;
    this.#log = log;
  }

  get #evidenceDir() { return path.resolve(this.project, this.#manifest.evidence || "evidence", "check-app"); }
  get #specs() { return path.resolve(this.project, this.#manifest.specs || "specs"); }

  async run(): Promise<CheckReport> {
    const runner = new AppRunner(this.project, { log: (l) => this.#log(`  ${l}`) });
    const wasRunning = (await runner.status()).status === "running";
    const dataFile = path.join(this.project, this.#manifest.app || "app", "data", "data.json");
    const hadData = fs.existsSync(dataFile);
    const report: CheckReport = { project: this.project, url: runner.url, at: new Date().toISOString(), passed: false, roles: [], pages: [], navigation: [], onNoMenu: [] };
    let browser: import("playwright").Browser | null = null;
    try {
      if (!wasRunning) await runner.start();
      const health = await (await fetch(`${runner.url}/health`)).json() as Json;
      const sessions = new RoleSessions(runner.url, health.auth === "local");
      report.roles = this.#roles().filter((r) => !this.#onlyRole || r === this.#onlyRole);
      if (!report.roles.length) throw new Error(this.#onlyRole ? `no role ${this.#onlyRole} in the access control` : "the access control names no role (specs/design/authorization.json)");
      const { chromium } = await import("playwright").catch(() => { throw new Error("no headless browser: install Playwright (npm install -D playwright, then npx playwright install chromium)"); });
      browser = await chromium.launch();
      fs.rmSync(path.join(this.#evidenceDir, "screens"), { recursive: true, force: true });
      const check = new PagesCheck({ browser, url: runner.url, screensDir: path.join(this.#evidenceDir, "screens"), project: this.project });
      for (const role of report.roles) {
        this.#log(`  ${role}`);
        const { navigation, pages } = await check.role(await sessions.as(role));
        report.navigation.push(navigation);
        if (this.#parts.has("pages")) report.pages.push(...pages);
        for (const p of pages) this.#log(`    ${p.status === "passed" ? "ok  " : "FAIL"} ${p.page}${p.problems.length ? `: ${p.problems[0]}` : ""}`);
      }
      // The catalog's pages no role reaches from its menu: reached only through a link (a record's page), or not at all.
      const catalog = await (await fetch(`${runner.url}/meta/ui/catalog`, { headers: await sessions.readerHeaders(report.roles) })).json().catch(() => ({})) as Json;
      const onMenus = new Set(report.navigation.flatMap((n) => n.menu.map((m) => m.page)));
      report.onNoMenu = ((catalog.pages ?? []) as Json[]).map((p) => String(p.id)).filter((id) => !onMenus.has(id));
      const failedPages = report.pages.filter((p) => p.status === "failed").length;
      const navProblems = this.#parts.has("navigation") ? report.navigation.reduce((n, r) => n + r.problems.length, 0) : 0;
      report.passed = failedPages === 0 && navProblems === 0;
    } catch (error) {
      report.error = (error as Error).message;
    } finally {
      await browser?.close().catch(() => {});
      if (!wasRunning) await runner.stop().catch(() => {});
      // the application's data as it was: a start that created it leaves none behind
      if (!wasRunning && !hadData) fs.rmSync(dataFile, { force: true });
    }
    this.#write(report);
    return report;
  }

  /** The roles to act as: the access control's (specs/design/authorization.json), else the navigation's (ui.json). */
  #roles(): string[] {
    const read = (f: string) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
    const access = read(path.join(this.#specs, "design", "authorization.json"));
    if (access?.roles && Object.keys(access.roles).length) return Object.keys(access.roles);
    return Object.keys(read(path.join(this.#specs, "design", "ui.json"))?.navigation ?? {});
  }

  #write(report: CheckReport) {
    fs.mkdirSync(this.#evidenceDir, { recursive: true });
    fs.writeFileSync(path.join(this.#evidenceDir, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    const rel = (f: string | null) => (f ? path.relative(this.#evidenceDir, path.join(this.project, f)).split(path.sep).join("/") : null);
    const lines = [
      "# mde check-app", "",
      `${report.at}, ${report.url}: ${report.error ? `**could not run**: ${report.error}` : report.passed ? "**passed**" : "**failed**"}`, "",
      ...(report.navigation.length ? ["## Navigation", "", "| Role | Landing | Menu | Problems |", "|---|---|---|---|",
        ...report.navigation.map((n) => `| ${n.role} | ${n.landing ?? "—"} | ${n.menu.map((m) => m.label).join(", ") || "—"} | ${n.problems.join("; ") || "none"} |`), ""] : []),
      ...(report.pages.length ? ["## Pages", "", "| Role | Page | Title | Result | Screenshot |", "|---|---|---|---|---|",
        ...report.pages.map((p) => `| ${p.role} | ${p.page} | ${p.title ?? "—"} | ${p.status === "passed" ? "passed" : `**failed**: ${p.problems.join("; ")}`} | ${p.screenshot ? `[screen](${rel(p.screenshot)})` : "—"} |`), ""] : []),
      ...(report.onNoMenu.length ? ["## On no menu", "", "Pages of the catalog no role's menu offers (reached only through a link, or not at all):", "", ...report.onNoMenu.map((id) => `- ${id}`), ""] : []),
    ];
    fs.writeFileSync(path.join(this.#evidenceDir, "report.md"), lines.join("\n"));
  }
}
