// The pages and navigation parts of `mde check-app` (mde specs/design/tools/check-app.md): for each role, the menu its
// pages show (each entry must open the page it names, and the first is the landing page), then every page on it opened
// in a headless browser of the tool's own, checked (no error shown, no failed request, no script error, finished
// loading) and photographed, evidence/check-app/screens/<role>/<page>.png. Nothing is clicked that changes a record.
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "playwright";
import type { RoleAccess } from "./RoleSessions.ts";
import type { NavigationResult, PageResult } from "./types.ts";
import { Screenshot } from "./Screenshot.ts";

/** How long a page may take to settle, and to show its first content. */
const SETTLE_MS = 15_000;
const VIEWPORT = { width: 1366, height: 820 };

export class PagesCheck {
  readonly #browser: Browser;
  readonly #url: string;
  readonly #screens: string;
  readonly #project: string;

  constructor({ browser, url, screensDir, project }: { browser: Browser; url: string; screensDir: string; project: string }) {
    this.#browser = browser;
    this.#url = url;
    this.#screens = screensDir;
    this.#project = project;
  }

  /** One role: its navigation, then each page on its menu. */
  async role(access: RoleAccess): Promise<{ navigation: NavigationResult; pages: PageResult[] }> {
    const context = await this.#browser.newContext({ viewport: VIEWPORT, extraHTTPHeaders: access.headers });
    const page = await context.newPage();
    const navigation: NavigationResult = { role: access.role, landing: null, menu: [], problems: [] };
    const pages: PageResult[] = [];
    try {
      await page.goto(this.#address(access, null), { timeout: 60_000 });
      await this.#settle(page);
      const menu = page.locator('nav[aria-label="Pages"] a');
      for (const a of await menu.all()) {
        const href = (await a.getAttribute("href")) ?? "";
        const id = new URLSearchParams(href.replace(/^[^?]*\?/, "")).get("page");
        const label = ((await a.locator(".lbl").innerText().catch(() => "")) || (await a.innerText())).trim();
        if (id) navigation.menu.push({ page: id, label });
        else navigation.problems.push(`the menu entry "${label}" names no page (${href})`);
      }
      if (!navigation.menu.length) {
        const said = await this.#shownErrors(page);
        navigation.problems.push(said.length ? `no menu: ${said.join("; ")}` : "no menu: the role sees no page");
      }
      navigation.landing = navigation.menu[0]?.page ?? null;
      for (const entry of navigation.menu) pages.push(await this.#page(page, access, entry.page, navigation));
    } finally {
      await context.close();
    }
    return { navigation, pages };
  }

  /** One page, as the role sees it: opened, checked, photographed. */
  async #page(page: Page, access: RoleAccess, id: string, navigation: NavigationResult): Promise<PageResult> {
    const problems: string[] = [];
    const onConsole = (m: { type(): string; text(): string }) => { if (m.type() === "error") problems.push(`script error: ${m.text().slice(0, 300)}`); };
    const onPageError = (e: Error) => problems.push(`script error: ${e.message.slice(0, 300)}`);
    const onResponse = (r: { status(): number; url(): string; request(): { method(): string } }) => {
      if (r.status() >= 400 && !/favicon/.test(r.url())) problems.push(`${r.request().method()} ${r.url().replace(this.#url, "")} answered ${r.status()}`);
    };
    page.on("console", onConsole); page.on("pageerror", onPageError); page.on("response", onResponse);
    let title: string | null = null, screenshot: string | null = null;
    try {
      await page.goto(this.#address(access, id), { timeout: 60_000 });
      await this.#settle(page);
      title = await page.locator("main h1, .custom-page h1, .guide h1, .inbox h1").first().innerText({ timeout: 2_000 }).catch(() => null);
      problems.push(...await this.#shownErrors(page));
      if (await page.locator(".busy, .loading").filter({ hasText: /Loading/ }).count()) problems.push("still loading after 15 seconds");
      // the menu entry must open its own page, not another (the menu marks the page shown)
      const current = await page.locator('nav[aria-label="Pages"] a[aria-current="page"]').getAttribute("href").catch(() => null);
      const shown = current ? new URLSearchParams(current.replace(/^[^?]*\?/, "")).get("page") : null;
      if (shown && shown !== id) navigation.problems.push(`the menu entry for ${id} opens ${shown}`);
      const file = path.join(this.#screens, PagesCheck.#safe(access.role || "all"), `${PagesCheck.#safe(id)}.png`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      await Screenshot.take(page, file);
      screenshot = path.relative(this.#project, file).split(path.sep).join("/");
    } catch (error) {
      problems.push(`did not open: ${(error as Error).message.split("\n")[0]}`);
    } finally {
      page.off("console", onConsole); page.off("pageerror", onPageError); page.off("response", onResponse);
    }
    const unique = [...new Set(problems)];
    return { role: access.role, page: id, title, status: unique.length ? "failed" : "passed", problems: unique, screenshot };
  }

  /** What the page itself says went wrong: its error messages and alerts. */
  async #shownErrors(page: Page): Promise<string[]> {
    const texts = await page.locator('.error, [role="alert"]').allInnerTexts().catch(() => [] as string[]);
    const none = await page.getByText("There is no page for your roles").count();
    return [...texts.map((t) => t.trim()).filter(Boolean).map((t) => `shows: ${t.slice(0, 200)}`), ...(none ? ["shows: There is no page for your roles"] : [])];
  }

  /** Waits until the page has read what it needs: no request for a moment, then its first content. */
  async #settle(page: Page) {
    await page.waitForLoadState("networkidle", { timeout: SETTLE_MS }).catch(() => {});
    await page.locator("main.page, .custom-page, .guide, .inbox, .runtime-roles, .error").first().waitFor({ timeout: SETTLE_MS }).catch(() => {});
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  }

  #address(access: RoleAccess, id: string | null): string {
    const q = new URLSearchParams(access.query);
    if (id) q.set("page", id);
    const s = q.toString();
    return `${this.#url}/${s ? `?${s}` : ""}`;
  }

  static #safe(name: string) { return name.replace(/[^A-Za-z0-9_-]+/g, "-"); }
}
