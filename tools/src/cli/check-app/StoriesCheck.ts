// The stories part of `mde check-app` (mde specs/design/tools/check-app.md, "A story per use case"): each use case's
// scenario played through the application's pages, as its actor, in a headless browser of the tool's own, against the
// scratch application with its pages served; at each step a screenshot, and the story written for people to read,
// app/docs/stories/<use-case>.md, its pictures beside it. The words are the use case's (its flow) and the scenario's;
// nothing is written here but where each picture was taken. A step that can't be done through the pages stops the story
// there, with the screen where it stopped.
//
// How a step is done, from the design alone: the operation's entity has its profile page (UiDefinition.profileId); a
// record is chosen by its label in a list; a field is found by its label (the attribute's Name, as the model gives it);
// an operation's button by its name (its title); a new record by the panel's add button; changes by Save.
import fs from "node:fs";
import path from "node:path";
import type { Browser, Locator, Page } from "playwright";
import { UiDefinition } from "@omnibuilder/runtime/meta";
import type { RoleAccess } from "./RoleSessions.ts";
import type { Scenario, ScenarioStep } from "./ScenarioFiles.ts";
import { Screenshot } from "./Screenshot.ts";

type Json = Record<string, any>;
export type StoryStep = { step: number; text: string; did: string; screenshot: string | null; status: "done" | "failed"; problem?: string };
export type StoryResult = { useCase: string; title: string; actor: string; file: string | null; status: "passed" | "failed" | "no scenario"; steps: StoryStep[]; problems: string[] };

const SETTLE_MS = 15_000;

export class StoriesCheck {
  readonly #browser: Browser;
  readonly #url: string;
  readonly #model: Json;
  readonly #storiesDir: string;
  readonly #project: string;

  constructor({ browser, url, model, storiesDir, project }: { browser: Browser; url: string; model: Json; storiesDir: string; project: string }) {
    this.#browser = browser;
    this.#url = url;
    this.#model = model;
    this.#storiesDir = storiesDir;
    this.#project = project;
  }

  /** One use case's story, played from its scenario as `access` (its actor). */
  async play(useCase: Json, scenario: Scenario, access: RoleAccess): Promise<StoryResult> {
    const id = StoriesCheck.#slug(scenario.useCase);
    const result: StoryResult = { useCase: scenario.useCase, title: String(useCase.title ?? useCase.name), actor: scenario.actor, file: null, status: "passed", steps: [], problems: [...scenario.problems] };
    const shots = path.join(this.#storiesDir, id);
    fs.rmSync(shots, { recursive: true, force: true });
    fs.mkdirSync(shots, { recursive: true });
    const context = await this.#browser.newContext({ viewport: { width: 1366, height: 820 }, extraHTTPHeaders: access.headers });
    const page = await context.newPage();
    const created = new Map<string, string>();   // entity -> the key of the record a step made
    try {
      for (const [i, s] of scenario.steps.entries()) {
        const text = String((useCase.flow ?? [])[s.step - 1] ?? `Step ${s.step}`);
        const step: StoryStep = { step: s.step, text, did: this.#describe(s), screenshot: null, status: "done" };
        try {
          await this.#do(page, access, s, created);
        } catch (error) {
          step.status = "failed"; step.problem = (error as Error).message.split("\n")[0];
        }
        const file = path.join(shots, `${String(i + 1).padStart(2, "0")}.png`);
        await Screenshot.take(page, file).catch(() => {});
        step.screenshot = path.relative(this.#storiesDir, file).split(path.sep).join("/");
        result.steps.push(step);
        if (step.status === "failed") { result.status = "failed"; break; }
      }
    } finally {
      await context.close();
    }
    if (result.problems.length) result.status = "failed";
    result.file = this.#write(id, useCase, scenario, result);
    return result;
  }

  /** A step, through the pages: its entity's page, the record, the values, the operation. */
  async #do(page: Page, access: RoleAccess, s: ScenarioStep, created: Map<string, string>) {
    const e = this.#model[s.entity];
    if (!e) throw new Error(`no entity ${s.entity}`);
    const op = e.operations?.[s.operation] ?? (s.operation === "read" ? e.operations?.list : undefined);
    if (!op) throw new Error(`${s.entity} has no operation ${s.operation}`);
    const ctx = s.entity[0].toLowerCase() + s.entity.slice(1);
    const key = s.record === "created" ? created.get(s.entity) : undefined;
    if (s.record === "created" && !key) throw new Error(`no ${s.entity} was made by a step before`);
    await page.goto(this.#address(access, UiDefinition.profileId(s.entity), key ? { [ctx]: key } : {}), { timeout: 60_000 });
    await this.#settle(page);
    if (s.record && s.record !== "created") {
      const rows = page.locator("[data-panel] tbody tr");
      const at = await StoriesCheck.#rowOf(rows, s.record);
      if (at < 0) throw new Error(`no ${s.entity} "${s.record}" in its list`);
      await rows.nth(at).locator("td").first().click();
      await this.#settle(page);
    }
    const action = op.action;
    if (action === "list" || action === "get" || s.operation === "read") return;
    if (action === "create") {
      const add = page.locator("[data-panel] button").filter({ hasText: /^\+ Add/ }).first();
      if (!(await add.count())) throw new Error(`no add button for ${s.entity} on its page`);
      await add.click();
      await this.#settle(page);
    }
    if (action === "create" || action === "update") {
      await this.#fill(page, s.entity, s.values);
      const save = page.locator('[aria-label="Unsaved changes"] button').filter({ hasText: /^Save$/ });
      if (!(await save.count())) throw new Error("nothing to save: no change was made on the page");
      await save.click();
      await this.#settle(page);
    } else {
      const title = op.title ?? s.operation;
      const button = page.locator("[data-panel] .actions button").filter({ hasText: new RegExp(`^${StoriesCheck.#escape(title)}…?$`) }).first();
      if (!(await button.count())) throw new Error(`no "${title}" on the record's page (not offered for its state or role?)`);
      await button.click();
      await this.#settle(page);
      if (Object.keys(s.values).length) {
        await this.#fill(page, s.entity, s.values);
        await page.locator("form button[type=submit], .op-form button").last().click();
        await this.#settle(page);
      }
    }
    const failed = await page.locator(".message.failed, .error[role=alert]").first().innerText({ timeout: 1_000 }).catch(() => null);
    if (s.refused) { if (!failed) throw new Error(`expected a refusal (${s.refused}); the page showed none`); return; }
    if (failed) throw new Error(`refused: ${failed}`);
    if (action === "create") {
      const at = new URL(page.url()).searchParams.get(ctx);
      if (at) created.set(s.entity, at);
    }
  }

  /** The row a record's label names: its cells read as people see them, one after another (a label made of two
   *  attributes, "Ava Chen", spans two cells), with what an editable cell holds (an input's value, a select's choice). */
  static async #rowOf(rows: Locator, label: string): Promise<number> {
    const want = label.replace(/\s+/g, " ").trim().toLowerCase();
    const texts = await rows.evaluateAll((trs) => trs.map((tr) => Array.from(tr.querySelectorAll("td")).map((td) => {
      const field = td.querySelector("input, select, textarea") as HTMLInputElement | HTMLSelectElement | null;
      if (!field) return (td as HTMLElement).innerText;
      return field instanceof HTMLSelectElement ? field.selectedOptions[0]?.text ?? "" : field.value;
    }).join(" ")));
    return texts.findIndex((t) => t.replace(/\s+/g, " ").toLowerCase().includes(want));
  }

  /** The values entered, each in the field its attribute is labelled with (its Name); a reference chosen by its label. */
  async #fill(page: Page, entity: string, values: Record<string, string>) {
    for (const [attribute, value] of Object.entries(values)) {
      const label = this.#model[entity]?.attributes?.[attribute]?.label ?? attribute;
      const field = page.locator(`[aria-label="${label.replace(/"/g, '\\"')}"]`).last();
      if (!(await field.count())) throw new Error(`no field "${label}" (${attribute}) on the page`);
      const tag = await field.evaluate((el) => el.tagName.toLowerCase());
      if (tag === "select") await field.selectOption({ label: value }).catch(async () => field.selectOption(value));
      else await field.fill(value);
    }
  }

  #describe(s: ScenarioStep): string {
    const op = this.#model[s.entity]?.operations?.[s.operation];
    const name = this.#model[s.entity]?.title ?? s.entity;
    const what = s.operation === "read" ? `opens ${name}` : `${op?.title ?? s.operation}`;
    const on = s.record ? (s.record === "created" ? " (the one just made)" : ` "${s.record}"`) : "";
    const vals = Object.entries(s.values).map(([k, v]) => `${this.#model[s.entity]?.attributes?.[k]?.label ?? k}: ${v}`).join("; ");
    return `${what}${on}${vals ? ` — ${vals}` : ""}${s.refused ? ` — expected refused (${s.refused})` : ""}`;
  }

  #write(id: string, useCase: Json, scenario: Scenario, r: StoryResult): string {
    const file = path.join(this.#storiesDir, `${id}.md`);
    const lines = [
      `# ${r.title}`, "",
      `**Actor:** ${r.actor} · **Goal:** ${useCase.goal ?? ""}`, "",
      ...(scenario.title ? [`*${scenario.title}*`, ""] : []),
      ...r.steps.flatMap((s, i) => [
        `## ${i + 1}. ${s.text}`, "",
        `*${r.actor} ${s.did}*${s.status === "failed" ? ` — **stopped here: ${s.problem}**` : ""}`, "",
        ...(s.screenshot ? [`![Step ${i + 1}](${s.screenshot})`, ""] : []),
      ]),
      r.status === "passed"
        ? (() => { const said = [...[].concat(useCase.outcome ?? []), ...[].concat(useCase.outcomes ?? [])].map(String).filter((x) => x.trim()); return said.length ? `**Outcome:** ${said.join(" ")}` : "**Outcome:** the use case states none (its Outcome section is empty)."; })()
        : `**Not completed.** ${[...r.steps.filter((x) => x.status === "failed").map((x) => x.problem), ...r.problems].join("; ")}`, "",
      `---`, `Played by \`mde check-app\` from \`${path.relative(this.#project, scenario.file).split(path.sep).join("/")}\`; regenerated on each run.`, "",
    ];
    fs.mkdirSync(this.#storiesDir, { recursive: true });
    fs.writeFileSync(file, lines.join("\n"));
    return path.relative(this.#project, file).split(path.sep).join("/");
  }

  async #settle(page: Page) {
    await page.waitForLoadState("networkidle", { timeout: SETTLE_MS }).catch(() => {});
    await page.locator("main.page, .custom-page").first().waitFor({ timeout: SETTLE_MS }).catch(() => {});
    await page.waitForTimeout(300);
  }

  #address(access: RoleAccess, pageId: string, extra: Record<string, string>): string {
    const q = new URLSearchParams(access.query);
    q.set("page", pageId);
    for (const [k, v] of Object.entries(extra)) q.set(k, v);
    return `${this.#url}/?${q}`;
  }

  static #slug(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  static #escape(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
}
