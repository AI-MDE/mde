// Whether the design reaches every entity it designs: the people who use the application can see each one, and find
// it. Not something the runtime refuses (it starts, with pages nobody may open), so `mde verify` reports it:
//
//   unreadable   no role may read the entity: no use case invokes it, so the Authorization grants nobody its page
//                or its API (a reference table a reverse-engineered model brings, that no use case maintains)
//   unreachable  a role may read it, but no menu of that role offers its page, nor a page on that menu leads to it
//                (a related list of an entity on the menu)
//   undrawn      a menu names a page of kind `page` with no panels: the framework draws dashboards and entity pages;
//                a use case is served by its guide (How do I…) and the pages of the entities it invokes
//   mutual       two entities each reference the other with a column of its own: one is the other's reverse view
//                (a foreign key read from the table it points to), with a column the source never had; the to-many
//                side is derived from the reference, never designed as one (a reverse-engineered model, most often)
//   flatTree     a parent kept as a plain attribute (parentOrganizationId), not a reference to the entity itself:
//                no tree is drawn and the hierarchy's rules don't hold; make it the parent relationship, with hierarchy
//
// Read from the design as the runtime loads it (loadModel), the Authorization, and ui.json with the pages' files.
import fs from "node:fs";
import path from "node:path";
import { loadModel, hasModel, modelFolder } from "@omnibuilder/runtime/meta";

export type CoverageResult = { entities: number; unreadable: string[]; unreachable: string[]; undrawn: string[]; mutual: string[]; flatTree: string[] };

export class DesignCoverage {
  readonly #specs: string;

  constructor(specsDir: string) {
    this.#specs = specsDir;
  }

  /** Whether there is a design with navigation to judge. */
  get present(): boolean {
    return hasModel(this.#specs) && fs.existsSync(path.join(modelFolder(this.#specs), "ui.json")) && fs.existsSync(this.#authorizationFile);
  }

  /** What the design leaves out; null when the design doesn't load (the runtime-design check reports why). */
  check(): CoverageResult | null {
    let model: any;
    try { model = loadModel(this.#specs); } catch { return null; }
    const names = [...model.entities.keys()] as string[];
    const grants = JSON.parse(fs.readFileSync(this.#authorizationFile, "utf8")) as Record<string, Record<string, string[]>>;
    const readers = (entity: string) => grants[entity]?.read ?? [];
    const ui = JSON.parse(fs.readFileSync(path.join(modelFolder(this.#specs), "ui.json"), "utf8"));
    const pagesDir = path.join(modelFolder(this.#specs), "pages");
    const pageFile = (id: string) => { try { return JSON.parse(fs.readFileSync(path.join(pagesDir, `${id}.json`), "utf8")); } catch { return null; } };

    // A root's page id is its name in kebab case (the framework's convention); a composition child has none.
    const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
    const children = new Set<string>();
    for (const e of model.entities.values()) for (const r of Object.values<any>(e.relationships ?? {})) if (r.kind === "composition" && r.entity) children.add(r.entity);
    const entityOfPage = new Map(names.filter((n) => !children.has(n)).map((n) => [kebab(n), n]));
    // The entities a page leads to: its own, and those its entity relates to (its related lists).
    const related = (entity: string) => {
      const e = model.entities.get(entity);
      return new Set<string>([entity, ...Object.values<any>(e?.relationships ?? {}).map((r) => r.entity).filter(Boolean),
        ...names.filter((n) => Object.values<any>(model.entities.get(n)?.relationships ?? {}).some((r) => r.entity === entity))]);
    };

    const unreadable = names.filter((n) => !readers(n).length);
    const reached = new Map<string, Set<string>>(); // role -> entities its menu leads to
    const undrawn = new Set<string>();
    for (const [role, nav] of Object.entries<any>(ui.navigation ?? {})) {
      const set = reached.set(role, new Set()).get(role)!;
      for (const id of [nav.landing, ...(nav.menu ?? [])].filter(Boolean) as string[]) {
        const entity = entityOfPage.get(id);
        if (entity) { for (const r of related(entity)) set.add(r); continue; }
        const file = pageFile(id), page = file?.page ?? model.pages?.get?.(id);
        if (page && page.kind === "page" && !Object.keys(page.panels ?? file?.panels ?? {}).length && !page.layout && !file?.layout) undrawn.add(id);
      }
    }
    const unreachable = names.filter((n) => readers(n).length && !readers(n).some((role) => reached.get(role)?.has(n)));
    // The design's own references (with their columns), as written, not the to-many lists the runtime derives.
    const designed = new Map<string, { field: string; to: string }[]>();
    for (const n of names) designed.set(n, Object.entries<any>(model.entities.get(n)?.attributes ?? {})
      .filter(([, a]) => a?.type === "reference" && a.entity).map(([field, a]) => ({ field, to: a.entity })));
    const mutual = new Set<string>();
    for (const [a, refs] of designed) for (const r of refs) if (r.to !== a && designed.get(r.to)?.some((x) => x.to === a)) mutual.add([a, r.to].sort().join(" and "));
    const flatTree = names.filter((n) => {
      const e = model.entities.get(n);
      // a parent as a number (parentOrganizationId), whatever else refers to the entity itself (a reversed
      // "has organizations" row makes a self-reference that is no parent)
      return Object.entries<any>(e?.attributes ?? {}).some(([a, x]) => x?.type !== "reference" && /^parent[A-Z]\w*Id$|^parentId$/.test(a));
    });
    return { entities: names.length, unreadable, unreachable, undrawn: [...undrawn], mutual: [...mutual].sort(), flatTree };
  }

  get #authorizationFile() { return path.join(modelFolder(this.#specs), "authorization.json"); }
}
