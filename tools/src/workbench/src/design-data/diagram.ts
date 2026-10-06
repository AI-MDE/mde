import fs from "node:fs";
import path from "node:path";

export function loadDiagram(diagramFile) {
  if (!fs.existsSync(diagramFile)) return { type: "diagram", name: "erd", positions: {}, sizes: {}, styles: {}, contacts: {}, canvas: { width: 1000, height: 720 } };
  const artifact = JSON.parse(fs.readFileSync(diagramFile, "utf8"));
  if (artifact.type !== "diagram") throw new Error("Invalid diagram artifact: " + diagramFile);
  return { positions: {}, sizes: {}, styles: {}, contacts: {}, canvas: { width: 1000, height: 720 }, ...artifact };
}

export function saveDiagram(diagramFile, diagram) {
  fs.mkdirSync(path.dirname(diagramFile), { recursive: true });
  const temporary = diagramFile + ".tmp";
  fs.writeFileSync(temporary, JSON.stringify(diagram, null, 2));
  fs.renameSync(temporary, diagramFile);
}

const SIDES = ["left", "right", "top", "bottom"];

export function validDiagram(data, entities) {
  const point = value => value && typeof value === "object" && Number.isFinite(value.x) && Number.isFinite(value.y);
  const contact = value => value && typeof value === "object" && SIDES.includes(value.side) && Number.isFinite(value.t) && value.t >= 0 && value.t <= 1;
  if (!data || typeof data !== "object") return "Diagram layout must be an object";
  if (data.positions !== undefined) {
    if (!data.positions || typeof data.positions !== "object" || Array.isArray(data.positions)) return "Positions must be a named collection";
    for (const [name, value] of Object.entries(data.positions)) { if (!entities.has(name)) return `Unknown entity “${name}”`; if (!point(value)) return `Position for “${name}” needs numeric x and y`; }
  }
  if (data.sizes !== undefined) {
    if (!data.sizes || typeof data.sizes !== "object" || Array.isArray(data.sizes)) return "Sizes must be a named collection";
    for (const [name, value] of Object.entries<{ width: number; height: number }>(data.sizes)) { if (!entities.has(name)) return `Unknown entity “${name}”`; if (!value || !Number.isFinite(value.width) || !Number.isFinite(value.height) || value.width < 120 || value.height < 44) return `Size for “${name}” needs a width of at least 120 and height of at least 44`; }
  }
  if (data.styles !== undefined) {
    if (!data.styles || typeof data.styles !== "object" || Array.isArray(data.styles)) return "Styles must be a named collection";
    for (const [name, value] of Object.entries<{ shape?: string }>(data.styles)) {
      if (!entities.has(name)) return `Unknown entity “${name}”`;
      if (!value || Array.isArray(value) || typeof value !== "object") return `Style for “${name}” must be a definition`;
      for (const color of ["bodyColor", "headerColor", "borderColor"]) if (value[color] !== undefined && !/^#[0-9a-f]{6}$/i.test(value[color])) return `Style color “${name}.${color}” must be a six-digit hex color`;
      if (value.shape !== undefined && !["rounded", "square", "dashed"].includes(value.shape)) return `Style for “${name}” has an unknown box shape`;
    }
  }
  if (data.contacts !== undefined) {
    if (!data.contacts || typeof data.contacts !== "object" || Array.isArray(data.contacts)) return "Contacts must be a named collection";
    for (const [key, value] of Object.entries(data.contacts)) {
      if (!value || typeof value !== "object") return `Contact “${key}” must be an object`;
      for (const end of ["from", "to"]) if (value[end] !== undefined && !contact(value[end])) return `Contact “${key}.${end}” needs a side of ${SIDES.join("/")} and a position between 0 and 1`;
    }
  }
  if (data.canvas !== undefined) {
    if (!data.canvas || typeof data.canvas !== "object" || !Number.isFinite(data.canvas.width) || !Number.isFinite(data.canvas.height) || data.canvas.width < 500 || data.canvas.height < 500) return "Canvas size needs a width and height of at least 500";
  }
  return null;
}
