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

export function loadAspectCatalog(file) {
  if (!fs.existsSync(file)) return { type: "aspect-catalog", version: "0", description: "", aspects: [] };
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const artifact = raw.type === "feature-catalog" ? { ...raw, type: "aspect-catalog", aspects: raw.features } : raw;
  delete artifact.features;
  if (artifact.type !== "aspect-catalog" || !Array.isArray(artifact.aspects)) throw new Error("Invalid aspect catalog artifact: " + file);
  const seen = new Set();
  for (const feature of artifact.aspects) {
    if (!feature?.name || typeof feature.name !== "string") throw new Error(`Aspect catalog entry is missing a name: ${file}`);
    if (seen.has(feature.name)) throw new Error(`Duplicate aspect "${feature.name}" in catalog: ${file}`);
    seen.add(feature.name);
    if (!Array.isArray(feature.appliesTo) || !feature.appliesTo.length) throw new Error(`Aspect "${feature.name}" must declare appliesTo: ${file}`);
    for (const [optionName, option] of Object.entries<{ type: string; values?: unknown[] }>(feature.options || {})) {
      if (!["boolean", "enum", "string", "number"].includes(option?.type)) throw new Error(`Aspect "${feature.name}" option "${optionName}" has an unsupported type: ${file}`);
      if (option.type === "enum" && (!Array.isArray(option.values) || !option.values.length)) throw new Error(`Aspect "${feature.name}" option "${optionName}" must declare enum values: ${file}`);
    }
  }
  return artifact;
}

export function aspectsFor(catalog, concept) {
  return new Map((catalog.aspects || []).filter(a => a.appliesTo.includes(concept)).map(a => [a.name, a]));
}

// Compatibility adapters for existing runtime/editor callers; the authored vocabulary is Aspects.
export function loadFeatureCatalog(file) {
  const catalog = loadAspectCatalog(file);
  const { aspects, ...metadata } = catalog;
  return { ...metadata, type: "feature-catalog", features: aspects };
}
export function featuresFor(catalog, concept) {
  return aspectsFor({ ...catalog, aspects: catalog.aspects || catalog.features || [] }, concept);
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
