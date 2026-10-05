import fs from "node:fs";
import path from "node:path";

// Layout model follows mdex-layout-editor-spec.md: a Layout is structure only (Cell/Group),
// with no knowledge of the repository, entities, or bound content — that is the separate,
// not-yet-built Placement Editor's job (spec section 17).
export function defaultLayout() { return { type: "layout", name: "standard-detail", root: { id: "root", name: "root" } }; }

export function loadLayout(layoutFile) {
  if (!fs.existsSync(layoutFile)) return defaultLayout();
  const artifact = JSON.parse(fs.readFileSync(layoutFile, "utf8"));
  if (artifact.type !== "layout") throw new Error("Invalid layout artifact: " + layoutFile);
  return artifact;
}

export function saveLayout(layoutFile, applicationLayout) {
  fs.mkdirSync(path.dirname(layoutFile), { recursive: true });
  const temporary = layoutFile + ".tmp";
  fs.writeFileSync(temporary, JSON.stringify(applicationLayout, null, 2) + "\n");
  fs.renameSync(temporary, layoutFile);
}

const LAYOUT_ORIENTATIONS = new Set(["horizontal", "vertical"]);
const CLASS_NAME_RE = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/; // a valid CSS identifier/class name
const LAYOUT_PRESENTATIONS = new Set(["tabs"]); // unset default is side-by-side per orientation
const LAYOUT_VIEWS = new Set(["query", "list", "details"]);
const LAYOUT_ITEM_KINDS = new Set(["view", "attribute", "relation", "operation", "feature"]);

export function validLayout(data, entities) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return "Layout must be an object";
  if (data.type !== "layout" || !data.name?.trim()) return "Layout type and name are required";
  if (!data.root || typeof data.root !== "object" || Array.isArray(data.root)) return "Layout must have a root cell";
  const ids = new Set();
  function checkCell(cell) {
    if (!cell || typeof cell !== "object" || Array.isArray(cell) || !cell.id?.trim()) return "Every cell needs an id";
    if (ids.has(cell.id)) return `Duplicate cell id ${cell.id}`;
    ids.add(cell.id);
    if (cell.name !== undefined && typeof cell.name !== "string") return `Cell ${cell.id} name must be text`;
    if (cell.classNames !== undefined) {
      if (!Array.isArray(cell.classNames) || !cell.classNames.length) return `Cell ${cell.id} classNames must be a non-empty list, or omitted`;
      if (cell.classNames.some(name => typeof name !== "string" || !CLASS_NAME_RE.test(name))) return `Cell ${cell.id} has an invalid CSS class name`;
    }
    if (cell.items !== undefined) {
      if (cell.group) return `Cell ${cell.id} cannot hold bound items and a group at the same time — a split cell arranges others, it doesn't hold data itself`;
      if (!Array.isArray(cell.items) || !cell.items.length) return `Cell ${cell.id} items must be a non-empty list, or omitted`;
      for (const item of cell.items) {
        if (!item || typeof item !== "object" || Array.isArray(item)) return `Cell ${cell.id} has an invalid bound item`;
        if (!LAYOUT_ITEM_KINDS.has(item.kind)) return `Cell ${cell.id} item has an unknown kind "${item.kind}"`;
        if (!entities.has(item.entity)) return `Cell ${cell.id} item refers to unknown entity "${item.entity}"`;
        if (item.kind === "view") { if (!LAYOUT_VIEWS.has(item.name)) return `Cell ${cell.id} item refers to unknown view "${item.name}"`; continue; }
        const entity = entities.get(item.entity);
        const collection = item.kind === "attribute" ? entity.attributes : item.kind === "relation" ? entity.relationships : item.kind === "operation" ? entity.operations : entity.features;
        if (!collection?.[item.name]) return `Cell ${cell.id} item refers to unknown ${item.entity}.${item.kind}.${item.name}`;
      }
    }
    if (cell.group === undefined) return null;
    const group = cell.group;
    if (!group || typeof group !== "object" || Array.isArray(group)) return `Cell ${cell.id} group must be an object`;
    if (!LAYOUT_ORIENTATIONS.has(group.orientation)) return `Cell ${cell.id} group needs a horizontal or vertical orientation`;
    if (group.presentation !== undefined && !LAYOUT_PRESENTATIONS.has(group.presentation)) return `Cell ${cell.id} group presentation must be one of: ${[...LAYOUT_PRESENTATIONS].join(", ")}`;
    if (!Array.isArray(group.cells) || group.cells.length < 2) return `Cell ${cell.id} group needs at least two cells`;
    if (!Array.isArray(group.sizes) || group.sizes.length !== group.cells.length) return `Cell ${cell.id} group sizes must match its cells one for one`;
    if (group.sizes.some(size => typeof size !== "number" || !Number.isFinite(size) || size <= 0)) return `Cell ${cell.id} group sizes must be positive numbers`;
    for (const child of group.cells) { const problem = checkCell(child); if (problem) return problem; }
    return null;
  }
  return checkCell(data.root);
}

// An entity's data is shown as a Profile (records beside the selected one, the default) or a Grid.
export const ENTITY_VIEW_KINDS = new Set(["grid", "profile"]);

// The views that were removed, as saved in older files and pages: a List (a plain table) is a
// Grid now; a Split (records beside one record) is a Profile.
export function normalizeEntityView(view) {
  return view === "list" ? "grid" : view === "split" ? "profile" : view;
}

export function loadEntityViews(entityViewsFile) {
  if (!fs.existsSync(entityViewsFile)) return { defaultView: {} };
  const value = JSON.parse(fs.readFileSync(entityViewsFile, "utf8"));
  const defaultView = Object.fromEntries(Object.entries(value.defaultView || {}).map(([entity, view]) => [entity, normalizeEntityView(view)]));
  return { defaultView };
}

export function saveEntityViews(entityViewsFile, entityViews) {
  fs.mkdirSync(path.dirname(entityViewsFile), { recursive: true });
  const temporary = entityViewsFile + ".tmp";
  fs.writeFileSync(temporary, JSON.stringify({ type: "entity-view-defaults", defaultView: entityViews.defaultView }, null, 2) + "\n");
  fs.renameSync(temporary, entityViewsFile);
}
