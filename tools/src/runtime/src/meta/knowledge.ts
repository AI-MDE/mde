import type { EntityMap, SourceMap } from "../../model-types.ts";
import fs from "node:fs";
import path from "node:path";

// Minimal frontmatter reader for per-role .md files (see loadRoles below) — deliberately not
// reusing wb/wp's client-side markdown.js (that's browser code); this is the one server-side
// place that needs just the "---\nkey: value\n---" block, not full markdown rendering.
function parseFrontmatter(text) {
  const match = String(text).replace(/\r\n?/g, "\n").match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return {};
  const frontmatter: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) frontmatter[pair[1]] = pair[2];
  }
  return frontmatter;
}

const EMPTY_ARCHITECTURE = { type: "architecture", name: "Architecture", principles: [], constraints: {} };

export function loadArchitecture(file) {
  if (!fs.existsSync(file)) return EMPTY_ARCHITECTURE;
  // The Method's architecture is a Markdown document (specs/architecture/overview.md): it declares
  // no machine-checkable constraints, which is normal, not worth a warning on every start.
  if (/\.(md|markdown)$/i.test(file)) return EMPTY_ARCHITECTURE;
  const raw = fs.readFileSync(file, "utf8");
  let artifact;
  try {
    artifact = JSON.parse(raw);
  } catch (err) {
    // The configured architecture file exists but isn't JSON — e.g. a Markdown-authored
    // architecture document (see the Verified Generation strategy), which has no equivalent for
    // the structured, executable `constraints` this function's callers check. Treat it the same
    // as "no architecture file configured" (no machine-checkable constraints declared) rather
    // than crashing startup; the Markdown document itself is still readable/editable normally,
    // it's just not consulted for validateArchitecture's checks.
    console.warn(`[knowledge] architecture file is not JSON, skipping constraints: ${file} (${err.message})`);
    return EMPTY_ARCHITECTURE;
  }
  if (artifact.type !== "architecture") throw new Error("Invalid architecture artifact");
  const sections = artifact.entityDesign?.sections;
  if (sections && Object.hasOwn(sections, "children")) {
    if (Object.hasOwn(sections, "relationships")) throw new Error("Ambiguous architecture: declare relationships only, not both relationships and children");
    sections.relationships = sections.children;
    delete sections.children;
  }
  if (artifact.constraints && Object.hasOwn(artifact.constraints, "childrenDisplay")) {
    if (Object.hasOwn(artifact.constraints, "relationshipsDisplay")) throw new Error("Ambiguous architecture: declare relationshipsDisplay only");
    artifact.constraints.relationshipsDisplay = artifact.constraints.childrenDisplay;
    delete artifact.constraints.childrenDisplay;
  }
  return artifact;
}

// `file` is either a single roles.json (legacy: one artifact declaring all actors) or a directory
// of one file per role (.md with --- frontmatter, or .json with {type:"role",...}) — file name is
// the actor name, per-role title/description live in the file itself rather than a flat actors[]
// list. Directory form wins when it exists, since that's what a role-authoring workflow that adds
// one file per role over time actually produces; both forms report actors[] the same way so every
// existing consumer (authorization checks, entity-design.ts, the /roles endpoint) is unaffected.
export function loadRoles(file) {
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    const actors = [];
    const roleFiles = new Map();
    for (const entry of fs.readdirSync(file).filter(f => f.endsWith(".md") || f.endsWith(".json"))) {
      const fullPath = path.join(file, entry);
      const base = entry.replace(/\.(md|json)$/, "");
      let name = base, description = "";
      if (entry.endsWith(".json")) {
        const artifact = JSON.parse(fs.readFileSync(fullPath, "utf8"));
        if (artifact.type !== "role") throw new Error(`Invalid role artifact: ${entry}`);
        name = artifact.name || artifact.title || base;
        description = artifact.description || "";
      } else {
        const frontmatter = parseFrontmatter(fs.readFileSync(fullPath, "utf8"));
        if (frontmatter.type && frontmatter.type !== "role") throw new Error(`Invalid role artifact: ${entry}`);
        name = frontmatter.title || base;
        description = frontmatter.description || "";
      }
      actors.push(name);
      roleFiles.set(name, fullPath);
    }
    const roles = { type: "roles", name: "Roles", actors, sourceFiles: roleFiles };
    return roles;
  }
  if (!fs.existsSync(file)) return { type: "roles", name: "Roles", actors: [] };
  const artifact = JSON.parse(fs.readFileSync(file, "utf8"));
  if (artifact.type !== "roles") throw new Error("Invalid roles artifact");
  return artifact;
}

/**
 * The optional Feature catalog (method/optional-features/catalog.json, metamodel/feature.md), as the
 * runtime and the entity designer read it: { type: "feature-catalog", features: [{ name (the Feature's
 * id), label, description, appliesTo (its scope), options: { <parameter>: { type, values?, default?,
 * description } } }] }. A missing file is an empty catalog.
 */
export function loadFeatureCatalog(file) {
  if (!file || !fs.existsSync(file)) return { type: "feature-catalog", description: "", features: [] };
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  if (raw.type !== "optional-feature-catalog" || !Array.isArray(raw.features)) throw new Error("Invalid optional Feature catalog: " + file);
  const seen = new Set();
  const features = raw.features.map((f) => {
    if (!f?.id || typeof f.id !== "string") throw new Error(`Optional Feature catalog entry is missing an id: ${file}`);
    if (seen.has(f.id)) throw new Error(`Duplicate Feature "${f.id}" in catalog: ${file}`);
    seen.add(f.id);
    if (!Array.isArray(f.scope) || !f.scope.length) throw new Error(`Feature "${f.id}" must declare its scope: ${file}`);
    const options = {};
    for (const p of f.parameters || []) {
      if (!["boolean", "enum", "string", "number"].includes(p?.type)) throw new Error(`Feature "${f.id}" parameter "${p?.name}" has an unsupported type: ${file}`);
      if (p.type === "enum" && (!Array.isArray(p.values) || !p.values.length)) throw new Error(`Feature "${f.id}" parameter "${p.name}" must declare enum values: ${file}`);
      options[p.name] = { type: p.type, ...(p.values ? { values: p.values } : {}), ...(p.default !== undefined ? { default: p.default } : {}), description: p.description || "" };
    }
    return { name: f.id, label: f.name, description: f.description, appliesTo: f.scope, options };
  });
  return { type: "feature-catalog", description: raw.description || "", features };
}

/** The Features of the catalog that apply to a kind of object (`entity`, `attribute`…), by id. */
export function featuresFor(catalog, concept) {
  return new Map((catalog.features || []).filter((f) => f.appliesTo.includes(concept)).map((f) => [f.name, f]));
}

export function validateArchitecture(architecture, entities: Map<string, import("../../model-types.ts").EntityDefinition>, useCases: Map<string, Record<string, any>>) {
  const findings = [];
  const add=(status,subject,message)=>findings.push({status,subject,message});
  for (const [name,e] of entities) {
    if (architecture.constraints?.entitiesRequireKey) add(e.key && e.attributes?.[e.key] ? "Pass":"Fail",name,e.key && e.attributes?.[e.key] ? "Entity key is defined.":"Entity key is missing or not an attribute.");
    if (architecture.constraints?.referencesMustTargetEntity) {
      for (const [a,s] of Object.entries(e.attributes||{})) if(s.type==="reference") add(entities.has(s.entity)?"Pass":"Fail",name+"."+a,entities.has(s.entity)?"Reference target exists.":`Unknown reference target ${s.entity}.`);
      for (const [relationship,s] of Object.entries(e.relationships||{})) { const child=entities.get(s.entity),foreignKey=child?.attributes?.[s.foreignKey];add(!!child&&foreignKey?.type==="reference"&&foreignKey.entity===name?"Pass":"Fail",name+"."+relationship,child?`Relationship uses ${s.entity}.${s.foreignKey}.`:`Unknown related entity ${s.entity}.`); }
    }
    if (architecture.constraints?.operationsMustDeclareAction) for (const [op,s] of Object.entries(e.operations||{})) add(s.action?"Pass":"Fail",name+"."+op,s.action?"Operation action is declared.":"Operation action is missing.");
    if (architecture.constraints?.rulesMustResolve) {
      for (const [operation,spec] of Object.entries(e.operations||{})) for (const rule of spec.rules||[]) add(!!e.rules?.[rule]?"Pass":"Fail",name+"."+operation,!!e.rules?.[rule]?`Rule ${rule} exists.`:`Unknown rule ${name}.${rule}.`);
      for (const [transition,spec] of Object.entries(e.transitions||{})) for (const rule of spec.rules||[]) add(!!e.rules?.[rule]?"Pass":"Fail",name+"."+transition,!!e.rules?.[rule]?`Rule ${rule} exists.`:`Unknown rule ${name}.${rule}.`);
    }
  }
  if (architecture.constraints?.useCaseInvokesDeclaredOperations) for (const [name,u] of useCases) for (const step of u.steps||[]) if(step.invoke){const ref=step.invoke.entity;const input=typeof ref==="string"&&ref.startsWith("$")?u.inputs?.[ref.slice(1)]:null;const entity=input?.entity||ref;add(entities.get(entity)?.operations?.[step.invoke.operation]?"Pass":"Fail",name,entities.get(entity)?.operations?.[step.invoke.operation]?`Operation ${entity}.${step.invoke.operation} exists.`:`Unknown operation ${entity}.${step.invoke.operation}.`);}
  return findings;
}
