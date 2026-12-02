// Where the optional Features are applied (method/metamodel/shared/feature.md): in the requirements (an
// entity's, use case's, or the Domain's `## Features` section; an attribute table's Features column),
// in the capability designs (an entity's or an operation's map), or as a catalog default. A fact the
// Features' checks read (check-facts.mjs); the rules about them are the checks of
// method/features/application-design/aspect-realization.md, written as steps.
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';
import { readCatalog, readDesigns } from './design-model.mjs';
import { readFeatureCatalog, canonicalId } from './feature-catalog.mjs';
import { frontMatter } from './evidence-outline.mjs';

const read = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const section = (text, names) => {
  for (const n of names) { const m = text.match(new RegExp(`^## ${n}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm')); if (m) return m[1]; }
  return '';
};
const titleOf = (text, file) => text.match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '') || path.basename(file, '.md');

/** The Feature names a `## Features` section lists: "- id", "- `id`: options", "- **id** (options)". */
export function listedFeatures(text) {
  return [...text.matchAll(/^\s*[-*]\s+[`*]*([A-Za-z][\w.-]*)[`*]*/gm)].map((m) => m[1]).filter((n) => !/^(none|n\/a)$/i.test(n));
}

/** The Feature names in an attribute table's Features column: [{ attribute, name }]. */
function attributeFeatures(text) {
  const rows = section(text, ['Attributes']).split('\n').filter((l) => /^\s*\|/.test(l));
  if (rows.length < 3) return [];
  const head = rows[0].replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim().toLowerCase());
  const col = head.findIndex((h) => h === 'features');
  if (col < 0) return [];
  return rows.slice(2).flatMap((r) => {
    const cells = r.replace(/^\s*\||\|\s*$/g, '').split('|').map((c) => c.trim());
    return (cells[col] || '').split(/[,;]/).map((x) => x.replace(/[`*]/g, '').trim().split(/[\s(:]/)[0]).filter(Boolean).map((name) => ({ attribute: cells[0].replace(/[`*]/g, ''), name }));
  });
}

/** Each capability's overview: specs/requirements/capabilities/<capability>/overview.md. */
export function capabilityOverviews(specs) {
  const root = path.join(specs, 'requirements', 'capabilities');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())
    .map((d) => ({ capability: d.name, file: path.join(root, d.name, 'overview.md') })).filter((c) => fs.existsSync(c.file));
}

/**
 * What a capability adds to the concepts a Feature contributes (`### Extends <Concept>` under its
 * `## Features`): [{ capability, concept, attributes, file }], the attributes from its table.
 */
export function conceptExtensions(specs) {
  const out = [];
  for (const { capability, file } of capabilityOverviews(specs)) {
    const parts = section(read(file), ['Features']).split(/^### /m).slice(1);
    for (const part of parts) {
      const concept = part.match(/^Extends\s+([A-Z]\w*)/)?.[1];
      if (!concept) continue;
      const attributes = part.split('\n').filter((l) => /^\|\s*`?[a-z]\w*`?\s*\|/.test(l)).map((l) => l.split('|')[1].replace(/`/g, '').trim()).filter((a) => a && a.toLowerCase() !== 'attribute');
      // Its rules: the business rule files it links (`Rules: [Case structure](business-rules/case-structure.md)`).
      const rules = [...part.matchAll(/\]\(([^)#\s]+\.md)[^)]*\)/g)].map((m) => path.resolve(path.dirname(file), m[1])).filter((f) => /[\\/](business-)?rules[\\/]/.test(f));
      out.push({ capability, concept, attributes, rules, file });
    }
  }
  return out;
}

function walkMd(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); return e.isDirectory() ? walkMd(p) : e.name.endsWith('.md') ? [p] : []; });
}

/**
 * Every application of an optional Feature: [{ id, name (as written), object, kind, entity, in: 'requirements'
 * | 'design' | 'default', where }].
 */
export function featureApplications({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const fc = readFeatureCatalog(project, manifest);
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  const out = [];
  const add = (name, a) => out.push({ id: canonicalId(name, fc), name, ...a });
  for (const file of entityFiles(specs)) {
    const text = read(file);
    const entity = titleOf(text, file);
    for (const name of listedFeatures(section(text, ['Features']))) add(name, { object: entity, kind: 'entity', entity, in: 'requirements', where: rel(file) });
    for (const { attribute, name } of attributeFeatures(text)) add(name, { object: `${entity}.${attribute}`, kind: 'attribute', entity, in: 'requirements', where: rel(file) });
  }
  for (const file of walkMd(path.join(specs, 'requirements'))) {
    const text = read(file);
    const type = frontMatter(text).type;
    if (type === 'use-case') for (const name of listedFeatures(section(text, ['Features']))) add(name, { object: titleOf(text, file), kind: 'use-case', entity: null, in: 'requirements', where: rel(file) });
    if (type === 'domain' || path.basename(file) === 'domain.md') for (const name of listedFeatures(section(text, ['Features']))) add(name, { object: 'the application', kind: 'app', entity: null, in: 'requirements', where: rel(file) });
  }
  // A capability's Features: those that contribute concepts to it (work-items), each with its
  // parameters; its `### Extends <Concept>` parts are not Features.
  for (const { capability, file } of capabilityOverviews(specs)) {
    const listed = section(read(file), ['Features']).split(/^### /m)[0];
    for (const name of listedFeatures(listed)) add(name, { object: capability, kind: 'capability', entity: null, capability, in: 'requirements', where: rel(file) });
  }
  for (const d of readDesigns(specs)) {
    if (d.$error) continue;
    for (const [entity, e] of Object.entries(d.entities || {})) {
      for (const id of Object.keys(e?.terms || {})) out.push({ id, name: id, object: entity, kind: 'entity', entity, in: 'design', where: rel(d.file) });
      for (const [op, applied] of Object.entries(e?.operations || {})) for (const id of Object.keys(applied || {})) out.push({ id, name: id, object: `${entity}.${op}`, kind: 'operation', entity, operation: op, in: 'design', where: rel(d.file) });
    }
  }
  const catalog = readCatalog(specs);
  for (const [kind, list] of Object.entries(catalog?.defaults || {})) for (const id of list || []) out.push({ id, name: id, object: 'the application', kind, entity: null, in: 'default', where: 'specs/design/catalog.json' });
  // The design vocabulary (sets, delegates, unique…) is not a Feature.
  return out.filter((a) => !fc.vocabulary.has(a.id) && catalog?.terms?.[a.id]?.source !== 'vocabulary');
}
