// An application's design, as tools read it (method/metamodel/design/model/design-catalog.md,
// capability-design.md): its design catalog (specs/design/catalog.json — every term defined once,
// with what it means and how the application realizes it, and the defaults that apply unless a
// design says otherwise) and its capability designs (specs/design/capabilities/<capability>/
// design.json — the complete design of a capability: its entities as stored, operations as carried
// out, use cases, and pages; an older one holds only the terms each entity and operation applies,
// and storage names where they differ from the convention. Both are read).
//
// The facts the Features' checks read come from here (check-facts.mjs); the coverage report reads
// each entity's storage (storageFor). The rules are the Features' checks, not this module's.
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';
import { readFeatureCatalog, normalizeCatalog, normalizeApplied, canonicalId, kindOf } from './feature-catalog.mjs';

const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { $error: e.message }; } };
const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
export const snake = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const camel = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

function section(text, heading) {
  const m = text.match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'));
  return m ? m[1] : '';
}

// The Method's Features and design vocabulary, for the project whose Specs these are (its own Method copy, else the tools').
const featuresFor = (specs) => readFeatureCatalog(path.dirname(specs), {});

/**
 * specs/design/catalog.json, or null when the application has none, in one shape whichever form it is
 * written in (feature-catalog.mjs): `terms` keyed by canonical Feature id, Method Features filled from
 * the Method, the design vocabulary always present (`source: 'vocabulary'`).
 */
export function readCatalog(specs) {
  const file = path.join(specs, 'design', 'catalog.json');
  if (!fs.existsSync(file)) return null;
  const raw = readJson(file);
  return { file, ...(raw.$error ? raw : normalizeCatalog(raw, featuresFor(specs))) };
}

/** Every capability design: specs/design/capabilities/<capability>/design.json. */
export function readDesigns(specs) {
  const root = path.join(specs, 'design', 'capabilities');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())
    .map((e) => path.join(root, e.name, 'design.json')).filter((f) => fs.existsSync(f))
    .map((file) => ({ file, folder: path.basename(path.dirname(file)), ...readJson(file) }))
    .map((d) => normalizeDesign(d, featuresFor(specs)));
}

// The keys of an operation in the complete design (capability-design.md) that say how it is carried
// out, not what it applies. The rest of its map, and its own `features`, are Features and design vocabulary.
// An operation's own design (its meaning and its realization), apart from the Features and design words it applies.
const OPERATION_DESIGN_KEYS = new Set(['title', 'description', 'inputs', 'outputs', 'writes', 'calls', 'enforces', 'failures', 'why', 'features']);
const isMap = (a) => a && typeof a === 'object' && !Array.isArray(a);
export const operationApplied = (a) => (isMap(a) ? { ...Object.fromEntries(Object.entries(a).filter(([k]) => !OPERATION_DESIGN_KEYS.has(k))), ...(isMap(a.features) ? a.features : {}) } : a);
const operationDesign = (a) => (isMap(a) ? Object.fromEntries(Object.entries(a).filter(([k]) => OPERATION_DESIGN_KEYS.has(k) && k !== 'features')) : {});

// A capability design with canonical ids: an entity's `features` (or older `terms`) as `terms`, and each operation's map.
function normalizeDesign(d, fc) {
  if (d.$error || !d.entities) return d;
  // The retired forms it still uses (an entity's `terms`, a former name), reported by the Design check.
  const retired = [];
  const former = (where, applied) => { for (const n of Object.keys(applied && typeof applied === 'object' && !Array.isArray(applied) ? applied : {})) { const id = canonicalId(n, fc); if (id !== n) retired.push(`${where}: \`${n}\` is a former name of \`${id}\``); } };
  const entities = Object.fromEntries(Object.entries(d.entities).map(([name, e]) => {
    if (!e || typeof e !== 'object') return [name, e];
    if (e.terms) retired.push(`${name}: the retired \`terms\`: write \`features\``);
    former(name, e.terms); former(name, e.features);
    for (const [op, a] of Object.entries(e.operations || {})) former(`${name}.${op}`, operationApplied(a));
    const applied = { ...normalizeApplied(e.terms, fc), ...normalizeApplied(e.features, fc) };
    // An operation's map is what it applies (Features and design vocabulary); its realization
    // (inputs, outputs, enforces, failures…) is kept apart, as `operationDesigns`.
    const operations = e.operations && Object.fromEntries(Object.entries(e.operations).map(([op, a]) => [op, normalizeApplied(operationApplied(a), fc)]));
    const operationDesigns = e.operations && Object.fromEntries(Object.entries(e.operations).map(([op, a]) => [op, operationDesign(a)]));
    return [name, { ...e, terms: applied, ...(operations ? { operations, operationDesigns } : {}) }];
  }));
  return { ...d, entities, retired };
}

/** The application's entities: name -> { file, capability, attributes, operations }. */
export function readEntities(specs) {
  const out = new Map();
  for (const file of entityFiles(specs)) {
    const text = read(file);
    const name = text.match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '') || path.basename(file, '.md');
    const attributes = section(text, 'Attributes').split('\n').filter((l) => /^\s*\|/.test(l)).slice(2)
      .map((l) => l.replace(/^\s*\||\|\s*$/g, '').split('|')[0].replace(/[`*]/g, '').trim()).filter(Boolean);
    const operations = new Set([...section(text, 'Operations').matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*(.*)$/gm)].filter((m) => !/not permitted|prohibited|not allowed/i.test(m[2])).map((m) => camel(m[1])));
    // A transition marked provisional (or future, planned) has no operation yet.
    for (const m of section(text, 'Transitions').matchAll(/^\s*[-*]\s+.*?(?:→|->).*?:\s*([^(\n]+)(.*)$/gm)) if (!/\((?:provisional|future|planned)\b/i.test(m[2])) operations.add(camel(m[1].replace(/[`*]/g, '').trim()));
    const capability = path.relative(path.join(specs, 'requirements', 'capabilities'), file).split(path.sep)[0];
    out.set(name, { file, capability, attributes, operations });
  }
  return out;
}

/** Whether a Feature (or design word) applies to a kind of object; appliesTo may list several. */
// The Method's scope words (application, relation) and the tools' (app, relationship) are one.
export const appliesTo = (t, kind) => [].concat(t?.appliesTo ?? []).map(kindOf).includes(kindOf(kind));

const termsOf = (applied) => (applied && typeof applied === 'object' && !Array.isArray(applied) ? Object.keys(applied) : []);

/**
 * An entity's storage under the design: the table and its columns, from the naming convention
 * (`naming.snake`: snake case, table + "s"), the overrides its capability design gives, and the
 * columns its terms add (a term's `adds`, for itself and the catalog's entity defaults). Null when
 * the application has no design catalog or no design for the entity's capability.
 */
export function storageFor(name, attributes, { catalog, designs, references = [] }) {
  if (!catalog?.terms) return null;
  const design = designs.find((d) => d.entities && Object.hasOwn(d.entities, name));
  if (!design) return null;
  const entry = design.entities[name] || {};
  const storage = entry.storage || {};
  // The complete design states each column (its `attributes` and `relationships`); an older one
  // names only what differs from the convention (`storage.columns`).
  const columns = attributes.map((a) => ({ column: entry.attributes?.[a]?.column || storage.columns?.[a] || snake(a), attribute: a }));
  // Each to-one relationship is stored as <referenced entity>_id (storage-naming), unless the design names it.
  // Two relationships to one entity (an assessed employee and a reviewer) are matched in order, each once.
  const relationships = Object.values(isMap(entry.relationships) ? entry.relationships : {});
  const used = new Set();
  for (const ref of references) {
    const rel = relationships.find((r) => r?.references === ref && !used.has(r));
    if (rel) used.add(rel);
    const col = rel?.column || storage.columns?.[ref] || `${snake(ref)}_id`;
    if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `foreign key: ${ref}` });
  }
  const applied = [...(catalog.defaults?.entity || []), ...termsOf(entry.terms)];
  for (const term of applied) for (const col of catalog.terms[term]?.adds || []) {
    if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `feature: ${term}` });
  }
  // `extra` columns: the complete design's, on the entity ({ type, feature }), or an older design's, under storage (the Feature's id).
  const extra = { ...(storage.extra || {}), ...Object.fromEntries(Object.entries(isMap(entry.extra) ? entry.extra : {}).map(([col, x]) => [col, x?.feature || x])) };
  for (const [col, marker] of Object.entries(extra)) if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `feature: ${marker}` });
  return { table: storage.table || `${snake(name)}s`, columns, hasAttributeColumn: true, source: design.file };
}
