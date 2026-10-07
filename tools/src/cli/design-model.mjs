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

const APPLIES_TO = new Set(['app', 'entity', 'attribute', 'operation', 'relationship']);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { $error: e.message }; } };
const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
export const snake = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
const camel = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

function section(text, heading) {
  const m = text.match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'));
  return m ? m[1] : '';
}

/** specs/design/catalog.json, or null when the application has none. */
export function readCatalog(specs) {
  const file = path.join(specs, 'design', 'catalog.json');
  return fs.existsSync(file) ? { file, ...readJson(file) } : null;
}

/** Every capability design: specs/design/capabilities/<capability>/design.json. */
export function readDesigns(specs) {
  const root = path.join(specs, 'design', 'capabilities');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())
    .map((e) => path.join(root, e.name, 'design.json')).filter((f) => fs.existsSync(f))
    .map((file) => ({ file, folder: path.basename(path.dirname(file)), ...readJson(file) }));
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

const termsOf = (applied) => (applied && typeof applied === 'object' && !Array.isArray(applied) ? Object.keys(applied) : []);

/**
 * An entity's storage under the design: the table and its columns, from the naming convention
 * (`naming.snake`: snake case, table + "s"), the overrides its capability design gives, and the
 * columns its terms add (a term's `adds`, for itself and the catalog's entity defaults). Null when
 * the application has no design catalog or no design for the entity's capability.
 */
export function storageFor(name, attributes, { catalog, designs }) {
  if (!catalog?.terms) return null;
  const design = designs.find((d) => d.entities && Object.hasOwn(d.entities, name));
  if (!design) return null;
  const entry = design.entities[name] || {};
  const storage = entry.storage || {};
  const columns = attributes.map((a) => ({ column: storage.columns?.[a] || snake(a), attribute: a }));
  const applied = [...(catalog.defaults?.entity || []), ...termsOf(entry.terms)];
  for (const term of applied) for (const col of catalog.terms[term]?.adds || []) {
    if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `aspect: ${term}` });
  }
  for (const [col, marker] of Object.entries(storage.extra || {})) if (!columns.some((c) => c.column === col)) columns.push({ column: col, attribute: `aspect: ${marker}` });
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
  const terms = catalog.terms || {};
  for (const [id, t] of Object.entries(terms)) {
    if (!APPLIES_TO.has(t?.appliesTo)) add('catalog.json', `\`${id}\` applies to \`${t?.appliesTo}\`; it must be one of ${[...APPLIES_TO].join(', ')}`);
    if (!t?.means?.trim()) add('catalog.json', `\`${id}\` does not say what it means`);
    if (!t?.realization?.trim()) add('catalog.json', `\`${id}\` does not say how the application realizes it`);
  }
  for (const [kind, list] of Object.entries(catalog.defaults || {})) for (const id of list || []) {
    if (!terms[id]) add('catalog.json', `the ${kind} default \`${id}\` is not a term`);
    else if (terms[id].appliesTo !== kind) add('catalog.json', `the ${kind} default \`${id}\` applies to ${terms[id].appliesTo}`);
  }
  const entities = readEntities(specs);
  const used = new Set(Object.values(catalog.defaults || {}).flat());
  const checkApplied = (where, applied, kind) => {
    for (const [id, options] of Object.entries(applied || {})) {
      const t = terms[id];
      if (!t) { add(where, `\`${id}\` is not a term of the design catalog`); continue; }
      used.add(id);
      if (t.appliesTo !== kind) add(where, `\`${id}\` applies to ${t.appliesTo}, not ${kind}`);
      for (const opt of Object.keys(options && typeof options === 'object' ? options : {})) if (!Object.hasOwn(t.options || {}, opt)) add(where, `\`${id}\` has no option \`${opt}\``);
    }
  };
  for (const d of designs) {
    const rel = path.relative(specs, d.file).split(path.sep).join('/');
    if (d.$error) { add(rel, `is not valid JSON: ${d.$error}`); continue; }
    if (d.type !== 'capability-design') add(rel, 'its `type` must be `capability-design`');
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
  for (const id of Object.keys(terms)) if (!used.has(id)) warnings.push(`\`${id}\` is defined but nothing applies it`);
  return { problems, warnings, catalog, designs };
}

/** The Design check of `mde verify`. Writes its report; returns { status, detail, report }. */
export function checkDesign({ project, manifest = {}, reportFile }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const { problems, warnings, catalog, designs } = analyzeDesign(specs);
  if (!catalog && !designs.length) return { status: 'passed', detail: 'no design catalog', report: null };
  const termCount = Object.keys(catalog?.terms || {}).length;
  const lines = [
    '# Design — the capability designs against the design catalog', '',
    `The design catalog defines ${termCount} terms; ${designs.length} capability design${designs.length === 1 ? '' : 's'} apply them. Every applied term exists, applies to what it is applied to, and takes only its options; every entity and operation exists in the requirements; delegations name real operations.`, '',
    problems.length ? `**${problems.length} problem${problems.length === 1 ? '' : 's'}.**` : '**Agrees.**', '',
    ...(problems.length ? ['| Where | Problem |', '|---|---|', ...problems.map((p) => `| ${p.where} | ${p.problem} |`), ''] : []),
    ...(warnings.length ? ['## Unused terms', '', ...warnings.map((w) => `- ${w}`), ''] : []),
  ];
  fs.mkdirSync(path.dirname(reportFile), { recursive: true });
  fs.writeFileSync(reportFile, lines.join('\n'), 'utf8');
  return {
    status: problems.length ? 'failed' : 'passed',
    detail: problems.length ? `${problems.length} problem${problems.length === 1 ? '' : 's'} in the design` : `${designs.length} capability designs agree with ${termCount} catalog terms`,
    report: reportFile,
  };
}
