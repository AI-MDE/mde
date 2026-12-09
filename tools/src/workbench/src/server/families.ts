// The Workbench's core/plugin boundary, read from families.json. One entry per family: its client
// modules, its server routes and server plugins, and the older switch that also turns it off.
// FamilyManifest reads and answers questions about the manifest; FamilySwitches says which
// families are on (workbench.config.json's "families"). The server builds only the families that
// are on, and serves the client the manifest with each family's state (/api/families), from which
// it loads only the modules of families that are on. test/plugin-boundary.test.js holds the
// boundary (work/workbench enhancements.md, sections 3.1 and 5.9).
import fs from "node:fs";
import path from "node:path";
import { workbenchRoot } from "../../../paths.mjs";

export const FamilyClass = { Core: "core", Plugin: "plugin", MethodPlugin: "method-plugin" } as const;
export type FamilyClass = typeof FamilyClass[keyof typeof FamilyClass];

// The family ids in families.json, for code that names a family. test/plugin-boundary.test.js
// checks the two agree.
export const FamilyId = {
  Shell: "shell",
  Annotations: "annotations",
  Review: "review",
  AiAssist: "ai-assist",
  RunningApp: "running-app",
  EngineeringViews: "engineering-views",
  EntityData: "entity-data",
} as const;
export type FamilyId = typeof FamilyId[keyof typeof FamilyId];

/** A setting a family declares (specs/design/workbench/settings.md): saved in the configuration's "plugins". */
export interface SettingDeclaration {
  key: string;
  label: string;
  description: string;
  kind: "boolean" | "choice";
  choices?: { value: string; label: string }[];
  default: boolean | string;
  /** Its value in the read-only site preset; absent, the default. */
  site?: boolean | string;
}

/** A view a family can turn off: `key` is its id in the client's view registry, `links` what opens it. */
export interface ViewDeclaration { key: string; label: string; description: string; links: string; }

export interface FamilyDefinition {
  id: string;
  class: FamilyClass;
  label: string;
  // Relative to public/workbench/, POSIX separators.
  client: string[];
  // The HTML pages the family serves, relative to public/workbench/.
  pages: string[];
  // Relative to src/routes/.
  routes: string[];
  // Names in src/server/plugins.ts's PLUGIN_CONTRACTS.
  serverPlugins: string[];
  // The family's server plugin module, relative to src/server/family-plugins/, or null.
  serverModule: string | null;
  // The family's own folder, relative to src/ (families/<id>), holding its whole server part: its
  // plugin class, routes, services and tests. Absent while the family is still spread over
  // family-plugins/, routes/ and services/ (specs/architecture/workbench.md).
  folder?: string | null;
  // An older key in the Workbench configuration's "plugins" that also switches the family off
  // ("aiAssist": "off"), or null. Every family but the core is switched by "families": { id: false }.
  // It names one of the family's own settings.
  switch: string | null;
  /** The settings it declares, shown with it on the Settings page. */
  settings?: SettingDeclaration[];
  /** The views it can turn off. */
  views?: ViewDeclaration[];
}

export class FamilyManifest {
  readonly families: readonly FamilyDefinition[];

  constructor(families: FamilyDefinition[]) { this.families = families; }

  static manifestFile(): string { return path.join(workbenchRoot, "families.json"); }

  static load(file: string = FamilyManifest.manifestFile()): FamilyManifest {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return new FamilyManifest(parsed.families);
  }

  get(id: string): FamilyDefinition | undefined { return this.families.find((family) => family.id === id); }

  isCore(family: FamilyDefinition | undefined): boolean { return family?.class === FamilyClass.Core; }

  familyOfClientModule(modulePath: string): FamilyDefinition | undefined {
    return this.families.find((family) => family.client.includes(modulePath));
  }

  familyOfRoute(routeFile: string): FamilyDefinition | undefined {
    return this.families.find((family) => family.routes.includes(routeFile));
  }

  familyOfServerPlugin(name: string): FamilyDefinition | undefined {
    return this.families.find((family) => family.serverPlugins.includes(name));
  }

  // The family that serves a public file (a client module or a page), relative to public/workbench/.
  familyOfPublicFile(relativePath: string): FamilyDefinition | undefined {
    return this.families.find((family) => family.client.includes(relativePath) || family.pages.includes(relativePath));
  }

  allClientModules(): string[] { return this.families.flatMap((family) => family.client); }
  allPages(): string[] { return this.families.flatMap((family) => family.pages); }
  allRoutes(): string[] { return this.families.flatMap((family) => family.routes); }
  allServerPlugins(): string[] { return this.families.flatMap((family) => family.serverPlugins); }
  /** Every declared setting, with the family declaring it, in the manifest's order. */
  allSettings(): { family: FamilyDefinition; setting: SettingDeclaration }[] {
    return this.families.flatMap((family) => (family.settings || []).map((setting) => ({ family, setting })));
  }
  /** Every declared view, with the family declaring it. */
  allViews(): { family: FamilyDefinition; view: ViewDeclaration }[] {
    return this.families.flatMap((family) => (family.views || []).map((view) => ({ family, view })));
  }

  // Structural problems with the manifest itself: what the boundary test reports first.
  problems(): string[] {
    const problems: string[] = [];
    const classes = new Set<string>(Object.values(FamilyClass));
    const ids = new Set<string>();
    for (const family of this.families) {
      if (ids.has(family.id)) problems.push(`family "${family.id}" is defined twice`);
      ids.add(family.id);
      if (!classes.has(family.class)) problems.push(`family "${family.id}" has an unknown class "${family.class}"`);
    }
    const reportRepeats = (kind: string, items: string[]) => {
      const seen = new Set<string>();
      for (const item of items) {
        if (seen.has(item)) problems.push(`${kind} "${item}" belongs to more than one family`);
        seen.add(item);
      }
    };
    reportRepeats("client module", this.allClientModules());
    reportRepeats("page", this.allPages());
    reportRepeats("route", this.allRoutes());
    reportRepeats("server plugin", this.allServerPlugins());
    reportRepeats("server module", this.families.map((family) => family.serverModule).filter(Boolean) as string[]);
    reportRepeats("folder", this.families.map((family) => family.folder).filter(Boolean) as string[]);
    reportRepeats("setting", this.allSettings().map(({ setting }) => setting.key));
    reportRepeats("view", this.allViews().map(({ view }) => view.key));
    for (const { family, setting } of this.allSettings()) {
      const where = `family "${family.id}" setting "${setting.key}"`;
      if (setting.kind !== "boolean" && setting.kind !== "choice") problems.push(`${where} has an unknown kind "${setting.kind}"`);
      const allowed = setting.kind === "choice" ? (setting.choices || []).map((c) => c.value) : [true, false];
      if (setting.kind === "choice" && !allowed.length) problems.push(`${where} is a choice without choices`);
      if (!allowed.includes(setting.default as never)) problems.push(`${where} has a default that is not allowed`);
      if (setting.site !== undefined && !allowed.includes(setting.site as never)) problems.push(`${where} has a site value that is not allowed`);
    }
    for (const family of this.families) {
      if (family.switch && !(family.settings || []).some((setting) => setting.key === family.switch)) problems.push(`family "${family.id}" is switched by "${family.switch}", which it does not declare`);
    }
    for (const { family, view } of this.allViews()) {
      if (!view.links) problems.push(`family "${family.id}" view "${view.key}" names nothing that opens it`);
    }
    return problems;
  }
}

// Which families are on. Every family is on unless switched off; the core cannot be switched off.
// Read from workbench.config.json's "families" ({ "review": false, … }) by workbench-config.ts.
export class FamilySwitches {
  readonly manifest: FamilyManifest;
  private readonly off: ReadonlySet<string>;

  constructor(manifest: FamilyManifest, off: Iterable<string> = []) {
    this.manifest = manifest;
    this.off = new Set(off);
  }

  static allOn(manifest: FamilyManifest = FamilyManifest.load()): FamilySwitches { return new FamilySwitches(manifest); }

  // From the configuration's "families" object: false switches a family off, true or absent leaves
  // it on. `alsoOff` are families an older switch turned off. An unknown family, a value that is
  // not a boolean, or the core switched off is a mistake in the file, reported rather than ignored.
  static fromConfig(given: unknown, alsoOff: string[] = [], manifest: FamilyManifest = FamilyManifest.load()): FamilySwitches {
    const off = new Set(alsoOff);
    if (given !== undefined && given !== null) {
      if (typeof given !== "object" || Array.isArray(given)) throw new Error(`"families" must be an object of family ids and true or false`);
      for (const [id, value] of Object.entries(given as Record<string, unknown>)) {
        const family = manifest.get(id);
        if (!family) throw new Error(`"families" names an unknown family "${id}" (known: ${manifest.families.map((f) => f.id).join(", ")})`);
        if (typeof value !== "boolean") throw new Error(`"families"."${id}" must be true or false`);
        if (!value && manifest.isCore(family)) throw new Error(`"families"."${id}" is the core and cannot be switched off`);
        if (!value) off.add(id);
      }
    }
    return new FamilySwitches(manifest, off);
  }

  isOn(id: string): boolean { return !this.off.has(id); }

  offIds(): string[] { return this.manifest.families.map((family) => family.id).filter((id) => this.off.has(id)); }

  // Whether a request path names a public file (a client module or a page) of a family that is off:
  // the server then answers it as not found, so a family switched off cannot be opened by its URL
  // (the Entity Data window's entity-data.html, a plugin's script). The same paths Files.serveAsset
  // takes: "/x", or "/workbench/x".
  isPublicPathOff(pathname: string): boolean {
    if (!this.off.size) return false;
    const inWorkbench = pathname.startsWith("/workbench/") ? pathname.slice("/workbench".length) : pathname;
    let relative: string;
    try { relative = decodeURIComponent(inWorkbench).replace(/^\/+/, ""); } catch { return false; }
    const family = this.manifest.familyOfPublicFile(relative);
    return !!family && !this.isOn(family.id);
  }

  // What /api/families answers: each family's id, class, label, client modules, and whether it is on.
  describe(): { families: { id: string; class: FamilyClass; label: string; on: boolean; client: string[] }[] } {
    return {
      families: this.manifest.families.map((family) => ({
        id: family.id, class: family.class, label: family.label, on: this.isOn(family.id), client: family.client,
      })),
    };
  }
}
