// PagesService: the whole-application dashboard layout (/layout) and saved entity data-view
// pages (/pages/*, fields/panels/operations over one entity, wrapping runtime's own PageStore),
// plus which saved page is an entity's default view. Extracted from routes.js's inline /layout
// and /pages/* handlers.
import { validLayout, ENTITY_VIEW_KINDS, normalizeEntityView } from "../design-data/layout.ts";
import { pageFields, pagePanels } from "../design-data/pages.ts";

interface Page { id: string; type: string; entity: string; name: string; view: string; fields?: unknown; panels?: unknown; layout?: { regions: unknown[] }; }
interface PageStoreLike { pages: Page[]; save(page: Page): void; remove(id: string): boolean; }

export interface PagesServiceContext {
  applicationLayout: Record<string, unknown>;
  saveLayout(): void;
  entityViews: { defaultView: Record<string, string> };
  saveEntityViews(): void;
  pages: PageStoreLike;
  entities: unknown;
  entityFromPath(segment: string): string | undefined;
}

function badRequest(message: string) { return Object.assign(new Error(message), { status: 400 }); }
function notFound(message: string) { return Object.assign(new Error(message), { status: 404 }); }
function conflict(message: string) { return Object.assign(new Error(message), { status: 409 }); }

export class PagesService {
  private readonly context: PagesServiceContext;
  constructor(context: PagesServiceContext) { this.context = context; }

  getLayout() { return this.context.applicationLayout; }

  updateLayout(data: Record<string, unknown>) {
    const problem = validLayout(data, this.context.entities);
    if (problem) throw badRequest(problem as string);
    this.context.applicationLayout = { ...data, type: "layout", updatedAt: new Date().toISOString() };
    this.context.saveLayout();
    return this.context.applicationLayout;
  }

  listPages() {
    return { defaultView: this.context.entityViews.defaultView, pages: this.context.pages.pages };
  }

  setDefaultView(entitySegment: string, view: string) {
    view = normalizeEntityView(view);
    const name = this.context.entityFromPath(entitySegment);
    if (!name) throw notFound("Unknown entity");
    if (!ENTITY_VIEW_KINDS.has(view)) throw badRequest("View must be one of: " + [...ENTITY_VIEW_KINDS].join(", "));
    this.context.entityViews.defaultView[name] = view;
    this.context.saveEntityViews();
    return this.listPages();
  }

  createPage(data: { entity?: string; name?: string; view?: string; fields?: unknown; panels?: unknown }) {
    const { entities, entityFromPath, pages } = this.context;
    const name = data.entity ? entityFromPath(data.entity) : undefined;
    if (!name) throw badRequest("Unknown entity");
    if (data.view !== undefined) data.view = normalizeEntityView(data.view);
    if (!data.name?.trim()) throw badRequest("Page name is required");
    if (!ENTITY_VIEW_KINDS.has(data.view!)) throw badRequest("View must be one of: " + [...ENTITY_VIEW_KINDS].join(", "));
    if (pages.pages.some((p) => p.entity === name && p.name === data.name!.trim())) throw conflict("A page named " + data.name!.trim() + " already exists for " + name);
    const fields = pageFields(entities, name, data.fields);
    const panels = pagePanels(entities, entityFromPath, data.panels);
    const page: Page = { type: "page", id: crypto.randomUUID(), entity: name, name: data.name.trim(), view: data.view!, ...(fields ? { fields } : {}), ...(panels ? { panels } : {}) };
    pages.pages.push(page);
    pages.save(page);
    return page;
  }

  updatePage(id: string, data: { view?: string; fields?: unknown; panels?: unknown; name?: string; layout?: { regions?: unknown[] } }) {
    const { entities, entityFromPath, pages } = this.context;
    const page = pages.pages.find((p) => p.id === id);
    if (!page) throw notFound("Page not found");
    const fields = pageFields(entities, page.entity, data.fields);
    const panels = pagePanels(entities, entityFromPath, data.panels);
    if (data.view !== undefined) data.view = normalizeEntityView(data.view);
    if (data.view !== undefined && !ENTITY_VIEW_KINDS.has(data.view)) throw badRequest("View must be one of: " + [...ENTITY_VIEW_KINDS].join(", "));
    if (data.name !== undefined) {
      if (!data.name?.trim()) throw badRequest("Page name is required");
      if (pages.pages.some((p) => p.id !== id && p.entity === page.entity && p.name === data.name!.trim())) throw conflict("A page named " + data.name!.trim() + " already exists for " + page.entity);
      page.name = data.name.trim();
    }
    if (data.view !== undefined) page.view = data.view;
    if (fields) page.fields = fields;
    if (panels) page.panels = panels;
    if (data.layout !== undefined) {
      if (!data.layout || typeof data.layout !== "object" || !Array.isArray(data.layout.regions)) throw badRequest("Page layout requires regions");
      page.layout = data.layout as { regions: unknown[] };
    }
    pages.save(page);
    return page;
  }

  deletePage(id: string): boolean {
    return this.context.pages.remove(id);
  }
}
