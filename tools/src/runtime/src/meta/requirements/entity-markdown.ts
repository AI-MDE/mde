// Reads an Entity spec written the Method's way (method/metamodel/requirements/entity.md, Markdown
// with frontmatter `type: entity`) into the runtime's entity definition, so the runtime runs the
// Specs as written: one entity, one file, no JSON copy to drift from it.
//
//   ## Attributes      `Attribute | Type | Required | Description`; a Type naming another entity is
//                      a reference; `enum` takes its values from `enum(A, B)` or the Description
//   ## Relationships   `- [Entity](entity.md) — one …`: a single-valued link becomes a reference
//                      (a "zero or more" link needs nothing: the parent's side is derived)
//   ## Operations      `- **Create** — …`; Read gives get and list; "not permitted" is skipped
//   ## States          `- **Active** — …`, the first being the initial state
//   ## Transitions     `- Active → Inactive: Deactivate`, running the Deactivate operation
//   ## Authorization   `| Operation | <Role> | <Role> |` with Yes, No, or Conditional (prose
//                      authorization stays readable but enforces nothing)
// Rules stay prose: they are not executed.
import type { EntityDefinition, ModelField } from "../../model-types.ts";
import path from "node:path";

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const camel = (s: string) => slug(s).replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
// An entity's name as an attribute or relationship name: LeaveRequest -> leaveRequest.
const lowerFirst = (s: string) => /\s/.test(s) ? camel(s) : s.charAt(0).toLowerCase() + s.slice(1);
const clean = (s: string) => s.replace(/`|\*\*/g, "").trim();

function section(text: string, heading: string): string | null {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join("\n");
}

function table(text: string | null): Record<string, string>[] {
  const rows = (text || "").split("\n").filter((l) => /^\s*\|/.test(l));
  if (rows.length < 2) return [];
  const split = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map(clean);
  const header = split(rows[0]).map((h) => h.toLowerCase());
  return rows.slice(2).map(split).map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""])));
}

const bullets = (text: string | null) => (text || "").split("\n").filter((l) => /^\s*[-*]\s+/.test(l)).map((l) => l.replace(/^\s*[-*]\s+/, ""));
const boldName = (bullet: string) => bullet.match(/^\*\*([^*]+)\*\*/)?.[1]?.trim() ?? null;

// `**Display label:** fullName`, or several attributes (`firstName lastName`, `firstName + lastName`):
// the attributes of this entity it names, in order; undefined when the spec declares none it has.
function displayLabel(text: string, attributes: string[]): string | string[] | undefined {
  const line = text.match(/^\s*\*\*Display label:?\*\*:?\s*(.+)$/im)?.[1];
  if (!line) return undefined;
  const byName = new Map(attributes.map((a) => [a.toLowerCase(), a]));
  const names = clean(line).split(/\s[—–-]\s/)[0].replace(/\([^)]*\)/g, " ").split(/[\s,+]+|\band\b/).map((w) => byName.get(w.replace(/[.;:]+$/, "").toLowerCase())).filter(Boolean) as string[];
  return names.length > 1 ? names : names[0];
}

/** The entity's name: its frontmatter title, else its first heading, else its file name. */
export function entityName(text: string, file: string): string {
  text = text.replace(/\r\n/g, "\n");
  const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] || "";
  return fm.match(/^title:\s*(.+)$/m)?.[1].trim() || text.match(/^# (.+)$/m)?.[1].trim() || path.basename(file, ".md");
}

export const isEntityMarkdown = (text: string) => /^type:\s*entity\s*$/m.test(text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/)?.[1] || "");

const SCALAR: Record<string, string> = {
  uuid: "uuid", id: "uuid", string: "string", text: "string", email: "string", url: "string",
  number: "number", integer: "number", int: "number", decimal: "number", float: "number", money: "number", currency: "number", percent: "number",
  boolean: "boolean", bool: "boolean", date: "date", datetime: "datetime", timestamp: "datetime", time: "string",
};

/**
 * Parses one entity spec. `names` maps an entity file's base name (`leave-request`) and its
 * lower-cased name to the entity's name, so links and types resolve across files.
 */
export function parseEntityMarkdown(text: string, file: string, names: Map<string, string>): EntityDefinition {
  text = text.replace(/\r\n/g, "\n");
  const name = entityName(text, file);
  const resolveEntity = (raw: string) => names.get(slug(raw)) ?? names.get(raw.toLowerCase()) ?? null;

  const attributes: Record<string, ModelField> = {};
  for (const row of table(section(text, "Attributes"))) {
    const attr = row.attribute;
    if (!attr) continue;
    const typeText = row.type || "string";
    const required = /^(yes|y|true|required)$/i.test(row.required || "");
    const enumValues = typeText.match(/^enum\s*\((.+)\)$/i)?.[1];
    const lower = typeText.toLowerCase().replace(/\(.*\)$/, "").trim();
    // A reference names its entity: "Client", "Client ref", "reference to Client", "ref → Client".
    const target = SCALAR[lower] ? null : resolveEntity(typeText.replace(/^(reference|ref)\s*(to|→|->)?\s*/i, "").replace(/\s+(ref|reference)$/i, ""));
    let field: ModelField;
    if (target) field = { type: "reference", entity: target };
    else if (lower === "enum") {
      const values = (enumValues || row.description || "").split(/,|;/).map((v) => v.replace(/\.$/, "").trim()).filter((v) => v && v.length < 40);
      field = { type: "enum", values };
    } else field = { type: SCALAR[lower] || "string" };
    if (required) field.required = true;
    if (row.description) field.description = row.description;
    attributes[attr] = field;
  }

  // Relationships written as the table (Related | Role | Cardinality | Kind | Cascade | Description):
  // read exactly. A `1` or `0..1` row becomes a reference on this entity (required for `1`) when the
  // attribute table has none; every row is kept, with its role, kind, and cascade, for clients.
  const relationshipSpecs: RelationshipSpec[] = [];
  for (const row of table(section(text, "Relationships"))) {
    const cell = row.related || row.entity || row.target || "";
    const link = cell.match(/\[([^\]]+)\]\(([^)]+)\)/);
    const target = link ? resolveEntity(path.basename(link[2].split("#")[0], ".md")) ?? resolveEntity(link[1]) : resolveEntity(cell);
    if (!target) continue;
    const cardinality = (row.cardinality || "").replace(/\s+/g, "");
    relationshipSpecs.push({ entity: target, role: row.role || "", cardinality, kind: (row.kind || "").toLowerCase(), cascade: parseCascade(row.cascade || ""), description: row.description || "" });
    if (target === name || (cardinality !== "1" && cardinality !== "0..1")) continue;
    if (Object.values(attributes).some((a) => a.type === "reference" && a.entity === target)) continue;
    const attr = lowerFirst(target);
    if (attributes[attr]) continue;
    attributes[attr] = { type: "reference", entity: target, ...(cardinality === "1" ? { required: true } : {}) };
  }

  // Older specs: relationships as bullets. Single-valued links become references when the
  // attribute table has none, the cardinality guessed from the words.
  for (const b of bullets(section(text, "Relationships"))) {
    const link = b.match(/\[([^\]]+)\]\(([^)]+)\)/);
    if (!link) continue;
    const target = resolveEntity(path.basename(link[2], ".md")) ?? resolveEntity(link[1]);
    if (!target || target === name) continue;
    // The whole line but the link, without notes in parentheses: "Has one or more [Contact](…)
    // records (one must be primary)" is a many-valued link, whatever the note says.
    const rest = b.replace(link[0], " ").replace(/\([^)]*\)/g, " ").toLowerCase();
    // The target named in the plural ("requests" for LeaveRequest) also means many.
    const lastWord = target.replace(/([a-z])([A-Z])/g, "$1 $2").split(/\s+/).pop()!.toLowerCase();
    const many = /zero or more|one or more|\bmany\b|0\.\.\*|1\.\.\*|\*\)|collection|list of/.test(rest) || new RegExp(`\\b${lastWord}e?s\\b`).test(rest);
    if (many) continue;
    if (Object.values(attributes).some((a) => a.type === "reference" && a.entity === target)) continue;
    const attr = lowerFirst(target);
    if (attributes[attr]) continue;
    attributes[attr] = { type: "reference", entity: target, ...( /exactly one|\bone\b|\b1\b|required/.test(rest) && !/zero or one|0\.\.1|optional/.test(rest) ? { required: true } : {}) };
  }

  const key = Object.keys(attributes).find((a) => a.toLowerCase() === "id") ?? Object.keys(attributes).find((a) => attributes[a].type === "uuid");
  if (key) attributes[key].generated = true;
  else attributes.id = { type: "uuid", generated: true };
  // A record's label, how people recognize it: the spec's `**Display label:** fullName` (or several
  // attributes, `firstName lastName`); without one, a naming attribute, else first and last name
  // together, else the first required text attribute.
  const attrNames = Object.keys(attributes);
  const declared = displayLabel(text, attrNames);
  const named = attrNames.find((a) => /^(name|title|label|full_?name|display_?name|code)$/i.test(a));
  const first = attrNames.find((a) => /^first_?name$/i.test(a)), last = attrNames.find((a) => /^last_?name$/i.test(a));
  const display = declared ?? named ?? (first && last ? [first, last] : attrNames.find((a) => !attributes[a].generated && attributes[a].required && attributes[a].type === "string"));

  // States, the attribute that holds them, and transitions.
  const states = bullets(section(text, "States")).map(boldName).filter(Boolean) as string[];
  const stateSet = new Set(states.map((s) => s.toLowerCase()));
  const stateAttribute = states.length
    ? Object.keys(attributes).find((a) => attributes[a].type === "enum" && (attributes[a].values || []).some((v: string) => stateSet.has(v.toLowerCase())))
      ?? Object.keys(attributes).find((a) => /^(status|state)$/i.test(a))
    : undefined;
  const canonical = (s: string) => states.find((x) => x.toLowerCase() === s.trim().toLowerCase()) ?? s.trim();
  const transitions: Record<string, ModelField> = {};
  for (const line of bullets(section(text, "Transitions"))) {
    const m = clean(line).match(/^(.+?)\s*(?:→|->)\s*(.+?)\s*:\s*(.+)$/);
    if (!m) continue;
    // "Approve operation (HR Manager)." -> approve; "Close(Completed)" -> close.
    const op = camel(m[3].split("(")[0].replace(/\boperation\b/i, "").replace(/[.;]+$/, ""));
    if (!op) continue;
    const from = m[1].split(/,|\bor\b/).map(canonical).filter(Boolean), to = canonical(m[2]);
    const same = transitions[op];
    if (!same) transitions[op] = { from, to };
    else if (same.to === to) same.from = [...new Set([...same.from, ...from])]; // one operation from several states
    else { // one operation name to several states: each is named by its target
      transitions[`${op}${same.to.replace(/\W/g, "")}`] = same;
      delete transitions[op];
      transitions[`${op}${to.replace(/\W/g, "")}`] = { from, to };
    }
  }

  // Operations.
  const operations: Record<string, ModelField> = {};
  for (const b of bullets(section(text, "Operations"))) {
    const opName = boldName(b);
    if (!opName || /not permitted|prohibited|not allowed/i.test(b)) continue;
    const op = camel(opName);
    if (op === "create") operations.create = { action: "create" };
    else if (op === "read") { operations.get = { action: "get" }; operations.list = { action: "list" }; }
    else if (op === "update") operations.update = { action: "update" };
    else if (op === "delete") operations.delete = { action: "delete" };
    else if (transitions[op]) operations[op] = { action: "transition", transition: op };
  }
  // Every transition is callable, including one split by target state (closeCompleted, closeCancelled).
  for (const t of Object.keys(transitions)) if (!operations[t]) operations[t] = { action: "transition", transition: t };

  // Authorization: an operation-by-role table.
  const authorization: Record<string, Record<string, string>> = {};
  for (const row of table(section(text, "Authorization"))) {
    const opName = row.operation;
    if (!opName) continue;
    const grants = Object.fromEntries(Object.entries(row).filter(([h]) => h !== "operation").map(([role, v]) => [role, /^yes$/i.test(v) ? "Yes" : /^conditional/i.test(v) ? "Conditional" : "No"]));
    const op = camel(opName);
    // Read covers get and list; an operation split by target state (close -> closeCompleted,
    // closeCancelled) takes the row of its name.
    const split = Object.keys(operations).filter((o) => o !== op && o.startsWith(op) && /^[A-Z]/.test(o.slice(op.length)));
    for (const target of op === "read" ? ["get", "list"] : split.length && !operations[op] ? split : [op]) authorization[target] = grants;
  }
  // Role names as the runtime receives them (x-role): the table's headers in their written form.
  const header = (section(text, "Authorization") || "").split("\n").find((l) => /^\s*\|/.test(l));
  if (header && Object.keys(authorization).length) {
    const roles = header.trim().replace(/^\||\|$/g, "").split("|").map(clean).slice(1);
    for (const [op, grants] of Object.entries(authorization)) authorization[op] = Object.fromEntries(roles.map((r) => [r, grants[r.toLowerCase()] ?? "No"]));
  }

  const def: EntityDefinition = { type: "entity", name, key: key ?? "id", attributes, operations, relationships: {}, rules: {}, transitions };
  if (display) def.display = display;
  if (states.length) def.states = { initial: states[0], values: states };
  if (stateAttribute) def.stateAttribute = stateAttribute;
  if (Object.keys(authorization).length) def.authorization = authorization;
  const description = entityDescription(text);
  if (description) def.description = description;
  if (relationshipSpecs.length) def.relationshipSpecs = relationshipSpecs;
  return def;
}

/** One row of an entity's Relationships table. */
export interface RelationshipSpec {
  entity: string; role: string; cardinality: string; kind: string;
  cascade: { update?: string; delete?: string }; description: string;
}

/** "delete: cascade; update: none" (or "delete cascade") -> { delete: "cascade", update: "none" }. */
function parseCascade(text: string): { update?: string; delete?: string } {
  const out: { update?: string; delete?: string } = {};
  for (const m of text.toLowerCase().matchAll(/\b(update|delete)\b\s*:?\s*(cascade|restrict|detach|none)\b/g)) out[m[1] as "update" | "delete"] = m[2];
  return out;
}

/**
 * A brief description of the entity, for people: the frontmatter `description`, else the first
 * paragraph of its Purpose (or Description) section, as plain text.
 */
export function entityDescription(text: string): string {
  text = text.replace(/\r\n/g, "\n");
  const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] || "";
  const declared = fm.match(/^description:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, "");
  if (declared) return declared;
  const body = section(text, "Purpose") ?? section(text, "Description") ?? "";
  const paragraph = body.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^[|#\-*>]/.test(p)) || "";
  return paragraph.replace(/\s*\n\s*/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`|\*\*/g, "").trim();
}

/** Each parent gets the relationships its children's references imply. */
export function deriveRelationships(entities: Map<string, EntityDefinition>) {
  for (const child of entities.values()) {
    for (const [attr, field] of Object.entries(child.attributes || {})) {
      if (field.type !== "reference" || !field.entity) continue;
      const parent = entities.get(field.entity);
      if (!parent) continue;
      parent.relationships ||= {};
      const name = lowerFirst(child.name) + "s";
      if (parent.relationships[name]) continue;
      // The parent's own Relationships table row for this child, when it has one, gives its role,
      // cardinality, kind, and cascade.
      const spec = (parent.relationshipSpecs as RelationshipSpec[] | undefined)?.find((r) => r.entity === child.name);
      parent.relationships[name] = { entity: child.name, foreignKey: attr, cardinality: spec?.cardinality || "0..*", label: `${child.name}s`,
        ...(spec?.role ? { role: spec.role } : {}), ...(spec?.kind ? { kind: spec.kind } : {}), ...(spec && Object.keys(spec.cascade).length ? { cascade: spec.cascade } : {}) };
    }
  }
}
