// An application's design, as tools read it (method/metamodel/design/design-catalog.md,
// capability-design.md): its design catalog (specs/design/catalog.json — every term defined once,
// with what it means and how the application realizes it, and the defaults that apply unless a
// design says otherwise) and its capability designs (specs/design/capabilities/<capability>/
// design.json — the terms each entity and operation applies, by name, and storage names where
// they differ from the convention).
//
// The Design check of `mde verify` (checkDesign) holds a design to its catalog; the Schema check
// reads each entity's storage from here (storageFor).
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';
import { readFeatureCatalog, normalizeCatalog, normalizeApplied, canonicalId, retiredInCatalog, kindOf } from './feature-catalog.mjs';

const APPLIES_TO = new Set(['app', 'entity', 'attribute', 'operation', 'relationship']);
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
    for (const [op, a] of Object.entries(e.operations || {})) former(`${name}.${op}`, a);
    const applied = { ...normalizeApplied(e.terms, fc), ...normalizeApplied(e.features, fc) };
    const operations = e.operations && Object.fromEntries(Object.entries(e.operations).map(([op, a]) => [op, normalizeApplied(a, fc)]));
    return [name, { ...e, terms: applied, ...(operations ? { operations } : {}) }];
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
  const columns = attributes.map((a) => ({ column: storage.columns?.[a] || snake(a), attribute: a }));
  // Each to-one relationship is stored as <referenced entity>_id (storage-naming), unless the design names it.
  for (const ref of references) {
    const col = storage.columns?.[ref] || `${snake(ref)}_id`;
    if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `foreign key: ${ref}` });
  }
  const applied = [...(catalog.defaults?.entity || []), ...termsOf(entry.terms)];
  for (const term of applied) for (const col of catalog.terms[term]?.adds || []) {
    if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `feature: ${term}` });
  }
  for (const [col, marker] of Object.entries(storage.extra || {})) if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `feature: ${marker}` });
  return { table: storage.table || `${snake(name)}s`, columns, hasAttributeColumn: true, source: design.file };
}

/** The design's problems against its catalog and the requirements. Returns { problems: [{ where, problem }], warnings, catalog, designs }. */
export function analyzeDesign(specs) {
  const catalog = readCatalog(specs);
  const designs = readDesigns(specs);
  const problems = [], warnings = [];
  const add = (where, problem) => problems.push({ where, problem });
  if (!catalog && !designs.length) return { problems, warnings, catalog, designs };
  if (!catalog) { add('catalog.json', 'capability designs exist, but no design catalog (specs/design/catalog.json) defines their terms'); return { problems, warnings, catalog, designs }; }
  if (catalog.$error) { add('catalog.json', `is not valid JSON: ${catalog.$error}`); return { problems, warnings, catalog, designs }; }
  // Phase 5 of the unified Feature: the retired `terms` form and former names are problems (`mde migrate-features` fixes them).
  for (const p of retiredInCatalog(catalog)) add('catalog.json', `${p}; run \`mde migrate-features\``);
  const terms = catalog.terms || {};
  for (const [id, t] of Object.entries(terms)) {
    if (t?.source === 'vocabulary') continue;
    const kinds = Array.isArray(t?.appliesTo) ? t.appliesTo : [t?.appliesTo];
    if (!kinds.length || kinds.some((k) => !APPLIES_TO.has(kindOf(k)))) add('catalog.json', `\`${id}\` applies to \`${t?.appliesTo}\`; it must be one of ${[...APPLIES_TO].join(', ')}`);
    if (!t?.means?.trim()) add('catalog.json', `\`${id}\` does not say what it means`);
    if (!t?.realization?.trim()) add('catalog.json', `\`${id}\` does not say how the application realizes it`);
  }
  // No operation default: what every operation does the same way is the architecture's, stated once.
  if ((catalog.defaults?.operation || []).length) add('catalog.json', `operation defaults (${catalog.defaults.operation.map((id) => `\`${id}\``).join(', ')}) are not kept: what every operation does the same way (one transaction, inputs checked against the model, the standard errors) is the architecture's, stated once; an operation's own design is its Entity Design`);
  for (const [kind, list] of Object.entries(catalog.defaults || {})) for (const id of list || []) {
    if (!terms[id]) add('catalog.json', `the ${kind} default \`${id}\` is not a Feature of the catalog`);
    else if (!appliesTo(terms[id], kind)) add('catalog.json', `the ${kind} default \`${id}\` applies to ${terms[id].appliesTo}`);
  }
  const entities = readEntities(specs);
  const used = new Set(Object.values(catalog.defaults || {}).flat());
  const checkApplied = (where, applied, kind) => {
    for (const [id, options] of Object.entries(applied || {})) {
      if (id === 'guard') { add(where, '`guard` is retired: a business rule is stated in the requirements, with its entity, and proven by scenarios tagged `@rule:<id>`; who may run an operation is the Authorization, and its inputs the model. Remove it from the design'); continue; }
      const t = terms[id];
      if (!t) { add(where, `\`${id}\` is neither a Feature of the design catalog nor a word of the design vocabulary`); continue; }
      used.add(id);
      if (!appliesTo(t, kind)) add(where, `\`${id}\` applies to ${t.appliesTo}, not ${kind}`);
      for (const opt of Object.keys(options && typeof options === 'object' ? options : {})) if (!Object.hasOwn(t.options || {}, opt)) add(where, `\`${id}\` has no option \`${opt}\``);
    }
  };
  for (const d of designs) {
    const rel = path.relative(specs, d.file).split(path.sep).join('/');
    if (d.$error) { add(rel, `is not valid JSON: ${d.$error}`); continue; }
    if (d.type !== 'capability-design') add(rel, 'its `type` must be `capability-design`');
    for (const p of d.retired || []) add(rel, `${p}; run \`mde migrate-features\``);
    if (d.capability !== d.folder) add(rel, `names capability \`${d.capability}\`, but it is in \`${d.folder}\``);
    for (const [name, entry] of Object.entries(d.entities || {})) {
      const where = `${rel} · ${name}`;
      const entity = entities.get(name);
      if (!entity) { add(where, 'is not an entity of the requirements'); continue; }
      if (entity.capability !== d.folder) add(where, `belongs to capability \`${entity.capability}\`; its design goes in that capability's design.json`);
      checkApplied(where, entry.terms, 'entity');
      for (const [op, applied] of Object.entries(entry.operations || {})) {
        if (!entity.operations.has(op)) add(`${where}.${op}`, `\`${name}\` has no operation \`${op}\` (it has ${[...entity.operations].join(', ')})`);
        checkApplied(`${where}.${op}`, applied, 'operation');
        const to = applied?.delegates?.to;
        if (to) {
          const [target, targetOp] = String(to).split('.');
          if (!entities.has(target)) add(`${where}.${op}`, `delegates to \`${to}\`, but \`${target}\` is not an entity`);
          else if (!entities.get(target).operations.has(targetOp)) add(`${where}.${op}`, `delegates to \`${to}\`, but \`${target}\` has no operation \`${targetOp}\``);
        }
      }
      for (const attr of Object.keys(entry.storage?.columns || {})) if (!entity.attributes.includes(attr)) add(where, `storage names a column for \`${attr}\`, which is not an attribute`);
    }
  }
  for (const [id, t] of Object.entries(terms)) if (!used.has(id) && t?.source !== 'vocabulary') warnings.push(`\`${id}\` is in the catalog but nothing applies it`);
  // A Feature applied to every operation is what every operation does the same way: the
  // architecture's, stated once, not a Feature (an operation's own design is its Entity Design).
  // Reads (read, list) are left out: a Feature on every operation that changes something counts.
  const operations = designs.flatMap((d) => Object.values(d.entities || {}).flatMap((e) => Object.entries(e?.operations || {})))
    .filter(([name]) => !/^(read|list)$/i.test(name)).map(([, applied]) => applied);
  if (operations.length > 2) {
    const counts = new Map();
    for (const applied of operations) for (const id of Object.keys(applied || {})) if (terms[id] && terms[id].source !== 'vocabulary') counts.set(id, (counts.get(id) || 0) + 1);
    for (const [id, n] of counts) if (n === operations.length) warnings.push(`\`${id}\` is applied to every operation that changes something (${n}): what every operation does the same way is the architecture's, stated once, not a Feature applied to each`);
  }
  return { problems, warnings, catalog, designs };
}

/** The Design check of `mde verify`. Writes its report; returns { status, detail, report }. */
export function checkDesign({ project, manifest = {}, reportFile }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const { problems, warnings, catalog, designs } = analyzeDesign(specs);
  if (!catalog && !designs.length) return { status: 'passed', detail: 'no design catalog', report: null };
  const termCount = Object.values(catalog?.terms || {}).filter((t) => t?.source !== 'vocabulary').length;
  const lines = [
    '# Design — the capability designs against the design catalog', '',
    `The design catalog records ${termCount} Features; ${designs.length} capability design${designs.length === 1 ? '' : 's'} apply them, with the design vocabulary. Every applied Feature or word exists, applies to what it is applied to, and takes only its options; every entity and operation exists in the requirements; delegations name real operations.`, '',
    problems.length ? `**${problems.length} problem${problems.length === 1 ? '' : 's'}.**` : '**Agrees.**', '',
    ...(problems.length ? ['| Where | Problem |', '|---|---|', ...problems.map((p) => `| ${p.where} | ${p.problem} |`), ''] : []),
    ...(warnings.length ? ['## Warnings', '', 'Features nothing applies, and Features applied to every operation that changes something.', '', ...warnings.map((w) => `- ${w}`), ''] : []),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return {
    status: problems.length ? 'failed' : 'passed',
    detail: problems.length ? `${problems.length} problem${problems.length === 1 ? '' : 's'} in the design` : `${designs.length} capability designs agree with ${termCount} catalog Features`,
    report: reportFile,
  };
}
