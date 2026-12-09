// The left panel's navigation (work/current/navigation-model.md), from navigation.yaml: the
// project's own (beside mde.json), else the Workbench's default (src/workbench/navigation.yaml).
// A project whose workbench.json writes its own "navigation" keeps that tree until it writes a
// navigation.yaml. A folder that is not an MDE project (no mde.json) has no Specs, App, Work or
// Method: its default is navigation.folder.yaml, its files and the Activity tab.
//
// The file's top-level keys are the panel's parts (shown in the panel's own order; moving one is
// not applied yet). A part left out is hidden:
//
//   notes:                     the notes box
//   find:                      find by name
//   filters: [type, status]    the filters, on one row (either may be left out)
//   tabs:                      each { id, label, items } (or one `folder`); the active tab's sections are the tree
//   buttons: [types, …]        the row below the tree; a button left out is hidden
//
// The older form, one `panel: [notes, find, …]` list beside tabs and buttons, is still read.
//
// An item has an id and one kind: folder (a subject, read from disk, with `order`), view, list,
// file, link, concepts, or items (a group). Applied now: folders and their `order`, files, groups
// of them, the Activity tab's views and lists, the panel and the buttons. `concepts` and links are
// read and checked; the tree does not show them yet (a warning says so).
//
//   GET    /api/navigation   the file as written, where it is from, what it defines, its errors
//   PUT    /api/navigation   { text }: checked, then saved as the project's navigation.yaml
//                            (?check=1: checked only, its errors and warnings answered)
//   DELETE /api/navigation   the project's file removed: the default applies again
// Saving is refused while editing is off (project-bundle.ts), and a file with errors is not saved.
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { body, send } from "../../server/http.ts";
import { YamlSubset, YamlError } from "./YamlSubset.ts";

export const ItemKind = { Folder: "folder", File: "file", View: "view", List: "list", Link: "link", Concepts: "concepts", Group: "items" } as const;
export type ItemKind = typeof ItemKind[keyof typeof ItemKind];
export const NavigationSource = { Project: "project", WorkbenchJson: "workbench.json", Defaults: "defaults" } as const;

export const PANEL_PARTS = ["notes", "find", "type-filter", "status-filter", "tabs", "buttons"];
export const FILTERS = ["type", "status"];
// A part's key in the file, and the parts it shows.
const PART_KEYS: Record<string, string[]> = { notes: ["notes"], find: ["find"], filters: [], "type-filter": ["type-filter"], "status-filter": ["status-filter"], tabs: ["tabs"], buttons: ["buttons"] };
export const BUTTONS = ["types", "tags", "graph", "settings"];
export const VIEWS = ["types", "tags", "graph", "timeline", "current", "roles", "notes", "annotations", "settings"];
export const LISTS = ["reviews", "releases", "git-issues"];
const KINDS = Object.values(ItemKind) as string[];
const ID = /^[a-z0-9][a-z0-9-]*$/;

export interface NavItem { id: string; label: string | null; kind: ItemKind; target: string | null; order: string[]; items: NavItem[]; }
export interface NavTab { id: string; label: string; items: NavItem[]; }
export interface NavModel { panel: string[]; tabs: NavTab[]; buttons: string[]; }
/** A folder or file the tree shows, at the top of its tab, resolved to a project-relative path. */
export interface TreeSection { tab: string; id: string; label: string; path: string; order: string[]; kind: ItemKind; }
export interface Checked { model: NavModel | null; errors: string[]; warnings: string[]; }

export interface NavigationModelContext {
  appConfigDir: string;
  workbenchRoot: string;
  /** Whether the folder is an MDE project (has mde.json); false: a plain folder, with no areas. */
  mdeProject?: boolean;
  areas: Record<string, string>;
  customNavigation: boolean;
  uiModes: { edit: boolean };
}

function badRequest(message: string, extra: Record<string, unknown> = {}) { return Object.assign(new Error(message), { status: 400, ...extra }); }

export class NavigationModel {
  private readonly ctx: NavigationModelContext;
  constructor(ctx: NavigationModelContext) { this.ctx = ctx; }

  get projectFile(): string { return path.join(this.ctx.appConfigDir, "navigation.yaml"); }
  get defaultsFile(): string { return path.join(this.ctx.workbenchRoot, this.ctx.mdeProject === false ? "navigation.folder.yaml" : "navigation.yaml"); }

  source(): string {
    if (fs.existsSync(this.projectFile)) return NavigationSource.Project;
    return this.ctx.customNavigation ? NavigationSource.WorkbenchJson : NavigationSource.Defaults;
  }

  /** Whether the tree is drawn from this model (not from workbench.json's own "navigation"). */
  get active(): boolean { return this.source() !== NavigationSource.WorkbenchJson; }

  defaultsText(): string { try { return fs.readFileSync(this.defaultsFile, "utf8"); } catch { return ""; } }

  // The file in force: the project's, else the default.
  text(): string {
    if (fs.existsSync(this.projectFile)) { try { return fs.readFileSync(this.projectFile, "utf8"); } catch { /* the default */ } }
    return this.defaultsText();
  }

  // The model in force; a project file with errors falls back to the default, so the panel never
  // goes blank (the errors are shown in Settings).
  read(): Checked {
    const checked = this.check(this.text());
    if (checked.model || this.source() !== NavigationSource.Project) return checked;
    const fallback = this.check(this.defaultsText());
    return { model: fallback.model, errors: checked.errors, warnings: ["navigation.yaml has errors: the default navigation is shown until they are fixed.", ...checked.warnings] };
  }

  /** Reads and checks a navigation file's text. Errors make it unusable; warnings do not. */
  check(text: string): Checked {
    const errors: string[] = [], warnings: string[] = [];
    let raw: any;
    try { raw = YamlSubset.parse(text); }
    catch (error) { return { model: null, errors: [error instanceof YamlError ? error.message : String(error)], warnings }; }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { model: null, errors: ["the file is a mapping: its keys are the panel's parts, notes, find, filters, tabs, buttons"], warnings };
    const panel = raw.panel !== undefined ? this.names(raw.panel, PANEL_PARTS, "panel part", errors) : this.parts(raw, errors);
    for (const key of Object.keys(raw)) if (key !== "panel" && !(key in PART_KEYS)) errors.push(`unknown key "${key}": a part of the panel is one of ${Object.keys(PART_KEYS).filter((k) => !k.endsWith("-filter")).join(", ")}`);
    const buttons = raw.buttons === undefined || raw.buttons === null ? BUTTONS : this.names(raw.buttons, BUTTONS, "button", errors);
    // Tabs and items name different things: a tab may share an item's id (the Method tab, the Method folder).
    const ids = new Set<string>(), tabIds = new Set<string>();
    const tabs: NavTab[] = [];
    if (!Array.isArray(raw.tabs) || !raw.tabs.length) errors.push("tabs: a list of at least one tab");
    else for (const [index, tab] of raw.tabs.entries()) {
      const where = `tab ${index + 1}`;
      if (!tab || typeof tab !== "object") { errors.push(`${where}: a tab is { id, label, items }`); continue; }
      const id = this.id(tab.id, where, tabIds, errors);
      const label = typeof tab.label === "string" && tab.label.trim() ? tab.label.trim() : id;
      // A tab that is one folder: its contents directly, as one section with no label of its own.
      const items = tab.folder !== undefined
        ? [this.item({ id: `${id}-folder`, folder: tab.folder, order: tab.order }, `${where} folder`, ids, errors, warnings)]
        : Array.isArray(tab.items) ? tab.items.map((it: unknown, i: number) => this.item(it, `${where} (${id}) item ${i + 1}`, ids, errors, warnings)) : [];
      if (tab.folder === undefined && !Array.isArray(tab.items)) errors.push(`${where} (${id}): needs items, or one folder`);
      for (const key of Object.keys(tab)) if (!["id", "label", "items", "folder", "order"].includes(key)) errors.push(`${where} (${id}): unknown key "${key}"`);
      tabs.push({ id, label, items: items.filter((it): it is NavItem => Boolean(it)) });
    }
    return { model: errors.length ? null : { panel, tabs, buttons }, errors, warnings };
  }

  // The parts the file's keys name, in their order. A part that takes nothing is written alone ("notes:").
  private parts(raw: Record<string, unknown>, errors: string[]): string[] {
    const out: string[] = [];
    for (const [key, value] of Object.entries(raw)) {
      if (!(key in PART_KEYS)) continue;
      if (key === "filters") {
        const filters = value === null ? FILTERS : this.names(value, FILTERS, "filter", errors);
        out.push(...filters.map((f) => `${f}-filter`));
        continue;
      }
      if ((key === "notes" || key === "find" || key.endsWith("-filter")) && value !== null) {
        const onOneLine = typeof value === "string" && /:$/.test(value);
        errors.push(onOneLine ? `"${key}:" and "${value}" are on one line: give each part its own line, or write the filters as filters: [type, status]` : `${key}: takes nothing; write "${key}:" alone`);
      }
      out.push(...PART_KEYS[key]);
    }
    return out;
  }

  private names(given: unknown, allowed: string[], what: string, errors: string[]): string[] {
    if (!Array.isArray(given)) { errors.push(`${what}s: a list, such as [${allowed.join(", ")}]`); return []; }
    for (const name of given) if (!allowed.includes(String(name))) errors.push(`unknown ${what} "${name}": one of ${allowed.join(", ")}`);
    return given.map(String);
  }

  private id(given: unknown, where: string, ids: Set<string>, errors: string[]): string {
    const id = typeof given === "string" ? given.trim() : "";
    if (!ID.test(id)) errors.push(`${where}: an id in kebab-case is needed${given !== undefined ? `, not "${given}"` : ""}`);
    else if (ids.has(id)) errors.push(`${where}: the id "${id}" is used twice`);
    ids.add(id);
    return id;
  }

  private item(given: unknown, where: string, ids: Set<string>, errors: string[], warnings: string[]): NavItem | null {
    if (!given || typeof given !== "object" || Array.isArray(given)) { errors.push(`${where}: an item is { id, label, and one kind }`); return null; }
    const raw = given as Record<string, unknown>;
    const id = this.id(raw.id, where, ids, errors);
    const named = `${where} (${id})`;
    const kinds = KINDS.filter((k) => raw[k] !== undefined);
    if (kinds.length !== 1) { errors.push(`${named}: one kind is needed, of ${KINDS.join(", ")}${kinds.length ? `; it has ${kinds.join(" and ")}` : ""}`); return null; }
    for (const key of Object.keys(raw)) if (!["id", "label", "order", "icon", "hidden", ...KINDS].includes(key)) errors.push(`${named}: unknown key "${key}"`);
    const kind = kinds[0] as ItemKind;
    const label = typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : null;
    const order = raw.order === undefined ? [] : Array.isArray(raw.order) ? raw.order.map(String) : (errors.push(`${named}: order is a list of names`), []);
    if (raw.order !== undefined && kind !== ItemKind.Folder) errors.push(`${named}: only a folder has an order`);
    if (kind === ItemKind.Group) {
      if (!Array.isArray(raw.items)) { errors.push(`${named}: items is a list`); return null; }
      const items = raw.items.map((it, i) => this.item(it, `${named} item ${i + 1}`, ids, errors, warnings)).filter((it): it is NavItem => Boolean(it));
      return { id, label, kind, target: null, order, items };
    }
    const target = typeof raw[kind] === "string" ? String(raw[kind]).trim() : "";
    if (!target) { errors.push(`${named}: ${kind} needs a value`); return null; }
    if (kind === ItemKind.View && !VIEWS.includes(target)) errors.push(`${named}: unknown view "${target}": one of ${VIEWS.join(", ")}`);
    if (kind === ItemKind.List && !LISTS.includes(target)) errors.push(`${named}: unknown list "${target}": one of ${LISTS.join(", ")}`);
    if (kind === ItemKind.Folder || kind === ItemKind.File) this.checkPath(target, named, errors);
    if (kind === ItemKind.Concepts || kind === ItemKind.Link) warnings.push(`${named}: ${kind} items are read but not shown yet`);
    if (raw.hidden === true) return null;
    return { id, label, kind, target, order, items: [] };
  }

  private checkPath(target: string, named: string, errors: string[]): void {
    if (target.startsWith("@")) {
      if (this.ctx.mdeProject === false) { errors.push(`${named}: "${target}" names an area of an MDE project, and this folder has no mde.json: name a folder, such as "."`); return; }
      if (!(target.slice(1) in this.ctx.areas) && target !== "@mde-docs") errors.push(`${named}: unknown location "${target}": one of ${["@specs", "@app", "@work", "@evidence", "@method", "@mde-docs"].join(", ")}`);
      return;
    }
    const inside = path.relative(this.ctx.appConfigDir, path.resolve(this.ctx.appConfigDir, target));
    if (path.isAbsolute(target) || inside.startsWith("..")) errors.push(`${named}: "${target}" is not inside the project`);
  }

  /** A target's project-relative path ("@work" → mde.json's work area); null when it has none. */
  resolve(target: string | null): string | null {
    if (!target) return null;
    if (target.startsWith("@")) return this.ctx.areas[target.slice(1)] ?? null;
    return target;
  }

  /** The folders and files the tree shows, tab by tab, those that exist. */
  treeSections(model: NavModel): TreeSection[] {
    const out: TreeSection[] = [];
    const visit = (tab: string, items: NavItem[]) => {
      for (const item of items) {
        if (item.kind === ItemKind.Group) { visit(tab, item.items); continue; }
        if (item.kind !== ItemKind.Folder && item.kind !== ItemKind.File) continue;
        const rel = this.resolve(item.target);
        if (!rel || !fs.existsSync(path.resolve(this.ctx.appConfigDir, rel))) continue;
        const name = rel.replace(/\\/g, "/").replace(/\/+$/, "").split("/").pop() || rel;
        out.push({ tab, id: item.id, label: item.label || (name === "." ? "Files" : name), path: rel, order: item.order, kind: item.kind });
      }
    };
    for (const tab of model.tabs) visit(tab.id, tab.items);
    return out;
  }

  /** The tabs for the client: a tree tab shows sections; an activity tab, views and lists. */
  clientLayout(model: NavModel) {
    const flat = (items: NavItem[]): NavItem[] => items.flatMap((it) => (it.kind === ItemKind.Group ? flat(it.items) : [it]));
    return {
      panel: model.panel,
      buttons: model.buttons,
      tabs: model.tabs.map((tab) => {
        const items = flat(tab.items);
        const activity = items.length > 0 && items.every((it) => it.kind === ItemKind.View || it.kind === ItemKind.List);
        return { id: tab.id, label: tab.label, kind: activity ? "activity" : "tree", shows: activity ? items.map((it) => it.target) : [] };
      }),
    };
  }

  describe() {
    const checked = this.read();
    return {
      file: this.projectFile, exists: fs.existsSync(this.projectFile), source: this.source(),
      canSave: this.ctx.uiModes.edit, text: this.text(), defaultsText: this.defaultsText(),
      errors: checked.errors, warnings: checked.warnings,
      layout: checked.model ? this.clientLayout(checked.model) : null,
      sections: checked.model ? this.treeSections(checked.model).map(({ tab, label, path: p }) => ({ tab, label, path: p })) : [],
    };
  }

  save(change: { text?: unknown }) {
    const text = typeof change?.text === "string" ? change.text : null;
    if (text === null) throw badRequest("Send { text }: the navigation file.");
    const checked = this.check(text);
    if (!checked.model) throw badRequest(`navigation.yaml is not saved: ${checked.errors.length} error${checked.errors.length === 1 ? "" : "s"}.`, { errors: checked.errors });
    const tmp = `${this.projectFile}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, text.endsWith("\n") ? text : text + "\n");
    fs.renameSync(tmp, this.projectFile);
    return this.describe();
  }

  reset() {
    fs.rmSync(this.projectFile, { force: true });
    return this.describe();
  }

  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    if (url.pathname !== "/api/navigation") return false;
    try {
      if (req.method === "GET") send(res, 200, this.describe());
      else if (req.method === "PUT" && url.searchParams.get("check") === "1") {
        // Checked only, not saved: the editor's Check.
        const { errors, warnings } = this.check(String((await body(req) as { text?: unknown })?.text ?? ""));
        send(res, 200, { errors, warnings });
      }
      else if (req.method === "PUT") send(res, 200, this.save(await body(req)));
      else if (req.method === "DELETE") send(res, 200, this.reset());
      else send(res, 405, { error: "GET, PUT or DELETE" });
    } catch (error) {
      const e = error as { status?: number; message: string; errors?: string[] };
      send(res, e.status || 500, { error: e.message, errors: e.errors || [] });
    }
    return true;
  }

  /** Orders a folder's children by `order`: the names before "*" first, those after it last. */
  static ordered<T>(list: T[], nameOf: (item: T) => string, order: string[]): T[] {
    if (!order.length) return list;
    const star = order.indexOf("*");
    const rank = (name: string, index: number) => {
      const at = order.indexOf(name);
      if (at < 0) return 1_000 + index;
      return star >= 0 && at > star ? 1_000_000 + at : at;
    };
    return list.map((item, index) => ({ item, key: rank(nameOf(item), index) })).sort((a, b) => a.key - b.key).map((x) => x.item);
  }
}
