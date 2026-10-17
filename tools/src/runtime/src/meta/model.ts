// The application's model, from its design and nothing else (method/metamodel/design/capability-design.md):
// each capability's design.json, valid against the Method's schema, and the Authorization. The
// design carries the meaning compiled from the requirements (titles, descriptions, business types,
// rules with their conditions, use case steps, role titles), so no requirement is read here.
//
// Where the model lives, and how it is put together, is this module's to know: a client passes the
// application's specs folder and gets the model. Moving the design (to specs/model/), or one day
// linking it to the requirements instead of carrying their meaning, changes this module only.
//
//   loadModel(specsDir) -> { entities, useCases, rules, pages, roles, capabilities, files }
//
// An invalid design does not load: loadModel throws a ModelError listing every problem, by file.
import fs from "node:fs";
import path from "node:path";
import { knowledgeRoot } from "../../../paths.mjs";
import type { EntityDefinition, EntityMap, ModelField, SourceMap, UseCaseDefinition } from "../../model-types.ts";
import { validateJson } from "../../json-schema.js";
import { applyFeatureContributions } from "./features.ts";
import { deriveRelationships } from "./relationships.ts";
import { applyAuthorizationFile } from "./authorization-file.ts";

const SCHEMA = path.join("method", "metamodel", "design", "capability-design.schema.json");

// The runtime's attribute types for each business type (the requirement's Type).
const RUNTIME_TYPE: Record<string, string> = {
  uuid: "uuid", string: "string", text: "string", number: "number", integer: "number", decimal: "number",
  boolean: "boolean", date: "date", datetime: "datetime", enum: "enum",
};
// The operations the engine carries out from the model alone; any other is the application's code.
const CRUD = new Set(["create", "read", "update", "delete"]);

export interface RuleDefinition {
  id: string; capability: string; realizes: string; title: string; text: string; entity: string;
  kind: "precondition" | "constraint" | "code"; when?: Record<string, unknown>; forbid?: Record<string, unknown>; message: string;
}
export interface RoleDefinition { id: string; title: string; description?: string; reads?: "all" }
export interface PageDesign { id: string; capability: string; title: string; route: string; kind: string; [key: string]: any }

export interface ApplicationModel {
  entities: EntityMap;
  useCases: SourceMap<UseCaseDefinition>;
  rules: Map<string, RuleDefinition>;
  pages: Map<string, PageDesign>;
  roles: Map<string, RoleDefinition>;
  capabilities: string[];
  /** The files the model was read from, for a client that watches them. */
  files: string[];
}

export class ModelError extends Error {
  problems: string[];
  constructor(problems: string[]) {
    super(`The application's design is not valid:\n${problems.map((p) => `  ${p}`).join("\n")}`);
    this.name = "ModelError";
    this.problems = problems;
  }
}

/** The folder the model is read from. */
export const modelFolder = (specsDir: string) => path.join(specsDir, "design");

/** Whether the application has a design to load: at least one capability design. */
export function hasModel(specsDir: string): boolean {
  return capabilityFiles(specsDir).length > 0;
}

function capabilityFiles(specsDir: string): string[] {
  const root = path.join(modelFolder(specsDir), "capabilities");
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => path.join(root, d.name, "design.json")).filter((f) => fs.existsSync(f)).sort();
}

// The schema: the application's own Method copy, else the Method these tools ship (paths.mjs:
// the source checkout's mde/method, or an installed package's own method/).
function findSchema(specsDir: string): string {
  const own = path.join(path.dirname(path.resolve(specsDir)), SCHEMA);
  if (fs.existsSync(own)) return own;
  const shipped = path.join(knowledgeRoot, SCHEMA);
  if (fs.existsSync(shipped)) return shipped;
  throw new ModelError([`no ${SCHEMA.split(path.sep).join("/")} to validate the design against`]);
}

const readJson = (file: string, problems: string[]) => {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { problems.push(`${file}: ${(e as Error).message}`); return null; }
};

/** The application's model, read from its design. `schemaFile` overrides where the schema is found. */
export function loadModel(specsDir: string, { schemaFile }: { schemaFile?: string } = {}): ApplicationModel {
  const files = capabilityFiles(specsDir);
  const problems: string[] = [];
  const schema = files.length ? JSON.parse(fs.readFileSync(schemaFile ?? findSchema(specsDir), "utf8")) : null;
  const designs: { capability: string; file: string; json: any }[] = [];
  for (const file of files) {
    const json = readJson(file, problems);
    if (!json) continue;
    const capability = path.basename(path.dirname(file));
    for (const p of validateJson(json, schema)) problems.push(`${file}: ${p || "(the design)"}`);
    if (json.capability !== capability) problems.push(`${file}: names the capability ${json.capability}, not its folder's ${capability}`);
    designs.push({ capability, file, json });
  }
  if (problems.length) throw new ModelError(problems);

  const entities = Object.assign(new Map<string, EntityDefinition>(), { sourceFiles: new Map<string, string>(), appClasses: new Map<string, unknown>() }) as EntityMap;
  const useCases = Object.assign(new Map<string, UseCaseDefinition>(), { sourceFiles: new Map<string, string>() }) as SourceMap<UseCaseDefinition>;
  const rules = new Map<string, RuleDefinition>();
  const pages = new Map<string, PageDesign>();
  const project = path.dirname(path.resolve(specsDir));
  const once = (kind: string, map: Map<string, unknown>, name: string, d: { file: string }) => {
    if (map.has(name)) problems.push(`${d.file}: the ${kind} ${name} is designed in more than one capability`);
    return !map.has(name);
  };

  for (const d of designs) for (const [id, r] of Object.entries<any>(d.json.rules || {})) {
    if (once("rule", rules, id, d)) rules.set(id, { id, capability: d.capability, ...r });
  }
  for (const d of designs) for (const [name, e] of Object.entries<any>(d.json.entities || {})) {
    if (!once("entity", entities, name, d)) continue;
    entities.set(name, entityFrom(name, e, d.capability, rules));
    entities.sourceFiles.set(name, path.join(project, e.realizes));
  }
  for (const d of designs) for (const [id, u] of Object.entries<any>(d.json.useCases || {})) {
    if (!once("use case", useCases, u.title, d)) continue;
    useCases.set(u.title, useCaseFrom(id, u, d.capability));
    useCases.sourceFiles.set(u.title, path.join(project, u.realizes));
  }
  for (const d of designs) for (const [id, p] of Object.entries<any>(d.json.pages || {})) {
    if (once("page", pages, id, d)) pages.set(id, { id, capability: d.capability, ...p });
  }
  // What the design refers to must be in it: a rule's entity, a relationship's, an enforced rule.
  for (const r of rules.values()) if (!entities.has(r.entity)) problems.push(`the rule ${r.id} is evaluated on ${r.entity}, which is not designed`);
  for (const d of designs) for (const [name, e] of Object.entries<any>(d.json.entities || {})) {
    for (const [rel, x] of Object.entries<any>(e.relationships || {})) if (!entities.has(x.references)) problems.push(`${d.file}: ${name}.${rel} references ${x.references}, which is not designed`);
    for (const [op, o] of Object.entries<any>(e.operations || {})) for (const en of o.enforces || []) if (!rules.has(en.rule)) problems.push(`${d.file}: ${name}.${op} enforces ${en.rule}, which is not a designed rule`);
  }
  if (problems.length) throw new ModelError(problems);

  deriveRelationships(entities);
  const authorization = path.join(modelFolder(specsDir), "authorization.json");
  applyAuthorizationFile(entities, authorization);
  const roles = rolesFrom(authorization);
  return { entities, useCases, rules, pages, roles, capabilities: designs.map((d) => d.capability), files: [...files, ...(fs.existsSync(authorization) ? [authorization] : [])] };
}

/** One designed entity as the engine runs it. */
function entityFrom(name: string, e: any, capability: string, rules: Map<string, RuleDefinition>): EntityDefinition {
  const attributes: Record<string, ModelField> = {};
  let key = "id";
  for (const [attr, a] of Object.entries<any>(e.attributes)) {
    const field: ModelField = { type: RUNTIME_TYPE[a.businessType] ?? "string", label: a.title, column: a.column };
    if (a.businessType === "enum") field.values = a.values;
    if (a.description) field.description = a.description;
    if (a.default !== undefined) field.default = a.default;
    if (a.key === "primary") { key = attr; field.generated = true; }
    if (!a.nullable) field.required = true;
    attributes[attr] = field;
  }
  // A to-one relationship is a reference attribute, by the relationship's name.
  for (const [rel, r] of Object.entries<any>(e.relationships || {})) {
    attributes[rel] = { type: "reference", entity: r.references, label: r.title ?? r.references, column: r.column, ...(r.nullable ? {} : { required: true }), ...(r.description ? { description: r.description } : {}) };
  }

  // Transitions, by the operation that makes them; one operation to several states is named by each target.
  const transitions: Record<string, ModelField> = {};
  for (const t of e.states?.transitions || []) {
    const same = transitions[t.operation];
    if (!same) transitions[t.operation] = { from: [t.from], to: t.to };
    else if (same.to === t.to) same.from = [...new Set([...same.from, t.from])];
    else {
      transitions[`${t.operation}${String(same.to).replace(/\W/g, "")}`] = same;
      delete transitions[t.operation];
      transitions[`${t.operation}${String(t.to).replace(/\W/g, "")}`] = { from: [t.from], to: t.to };
    }
  }

  // The rules on this entity: preconditions an operation names, constraints that hold on every change.
  // A `code` rule is the application's code to carry out; it is kept for clients, not evaluated here.
  const own = [...rules.values()].filter((r) => r.entity === name);
  const entityRules: Record<string, ModelField> = Object.fromEntries(own.map((r) => [r.id, {
    kind: r.kind === "code" ? "code" : r.kind, title: r.title, description: r.text, message: r.message,
    ...(r.when ? { when: r.when } : {}), ...(r.forbid ? { forbid: r.forbid } : {}),
  }]));
  const preconditions = (o: any) => (o.enforces || []).map((x: any) => x.rule).filter((id: string) => rules.get(id)?.kind === "precondition" && rules.get(id)?.entity === name);

  const operations: Record<string, ModelField> = {};
  const designed = (o: any) => ({ ...(o.title ? { title: o.title } : {}), ...(o.description ? { description: o.description } : {}) });
  for (const [op, o] of Object.entries<any>(e.operations)) {
    const pre = preconditions(o);
    const withRules = pre.length ? { rules: pre } : {};
    if (op === "read") { operations.get = { action: "get", ...designed(o) }; operations.list = { action: "list", ...designed(o) }; }
    else if (CRUD.has(op)) operations[op] = { action: op, ...designed(o), ...withRules };
    else {
      const split = Object.keys(transitions).filter((t) => t === op || (t.startsWith(op) && /^[A-Z]/.test(t.slice(op.length))));
      for (const t of split) { operations[t] = { action: "transition", transition: t, ...designed(o) }; if (pre.length) transitions[t].rules = pre; }
    }
  }
  for (const t of Object.keys(transitions)) operations[t] ??= { action: "transition", transition: t };

  const def: EntityDefinition = {
    type: "entity", name, key, attributes, operations, relationships: {}, rules: entityRules, transitions,
    title: e.title, plural: e.plural ?? `${e.title}s`, description: e.description, capability,
    // The design as written, for clients that show it (the Workbench, /meta).
    design: e,
  };
  if (e.label?.length) def.display = e.label.length > 1 ? e.label : e.label[0];
  if (e.states) { def.states = { initial: e.states.initial, values: e.states.values }; def.stateAttribute = e.states.attribute; }
  if (e.features) def.features = e.features;
  applyFeatureContributions(def);
  return def;
}

/** One designed use case, in the form the Workbench's walkthrough reads (as use-case-markdown.ts gives it). */
function useCaseFrom(id: string, u: any, capability: string): UseCaseDefinition {
  const operations = u.operations.map((ref: string) => {
    const [entity, operation] = ref.split(".");
    return { entity, entityFile: entity.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase(), operation };
  });
  return {
    type: "use-case", id, name: u.title, title: u.title, walkthrough: true, capability,
    description: u.goal, goal: u.goal, actors: u.actors, preconditions: [], inputs: {}, input: [],
    flow: u.steps, alternatives: u.alternatives ?? [], outcome: "", operations, pages: u.pages,
    flowSteps: [], outcomes: [], branches: [], precededBy: [],
  } as unknown as UseCaseDefinition;
}

/** The application's roles, from the Authorization's `roles`. */
export function rolesFrom(file: string): Map<string, RoleDefinition> {
  const roles = new Map<string, RoleDefinition>();
  if (!fs.existsSync(file)) return roles;
  const content = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const [id, r] of Object.entries<any>(content.roles || {})) roles.set(id, { id, ...r });
  return roles;
}
