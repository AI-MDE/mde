// The unified Feature, as tools read it (method/metamodel/shared/feature.md):
//
//   - the Method's optional Feature catalog (method/optional-features/catalog.json): each Feature's
//     id, scope, appliedIn, meaning, promises, and the former Aspect and Design Term names (aliases);
//   - the design vocabulary (method/metamodel/design/model/design-vocabulary.json): the operation verbs and
//     entity model properties a capability design uses that are not Features;
//   - an application's catalog (specs/design/catalog.json), in either form: the unified `features`
//     (realization and implementing component of each Feature it uses, and its own Features), or the
//     older `terms`, whose ids (or `adopts`) resolve through the aliases.
//
// normalizeCatalog() gives every reader one shape, keyed by canonical id: `terms[id]` with appliesTo,
// description, means, realization, adds, options, promises, and `source` (method, app,
// vocabulary). Older and newer catalogs read the same.
import fs from 'node:fs';
import path from 'node:path';
import { knowledgeRoot } from '../paths.mjs';

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

/** A Method file: the application's own copy of the Method, else the one these tools ship. */
// `rel` may be several paths, newest layout first: an application whose copy of the Method predates
// the Meta-model's folders by purpose (Method 0.6.0) keeps design-vocabulary.json in metamodel/design/.
function methodFile(project, manifest, rel) {
  const rels = Array.isArray(rel) ? rel : [rel];
  const own = project ? path.resolve(project, manifest?.method || 'method') : null;
  const candidates = [...(own ? rels.map((r) => path.join(own, r)) : []), ...rels.map((r) => path.join(knowledgeRoot, 'method', r))];
  return candidates.find((f) => fs.existsSync(f)) || null;
}

// Method scope names to the design's kinds (design-model.mjs APPLIES_TO).
const KIND = { application: 'app', entity: 'entity', attribute: 'attribute', relation: 'relationship', operation: 'operation' };
export const kindOf = (scope) => KIND[scope] || scope;

const cache = new Map();
/**
 * The optional Feature catalog and design vocabulary: { features: Map(id -> Feature), aliases: Map(name -> id),
 * vocabulary: Map(word -> { kind, description, options }), vocabularyAliases: Map }.
 */
export function readFeatureCatalog(project, manifest = {}) {
  const catFile = methodFile(project, manifest, 'optional-features/catalog.json');
  const vocFile = methodFile(project, manifest, ['metamodel/design/model/design-vocabulary.json', 'metamodel/design/design-vocabulary.json']);
  const key = `${catFile}|${vocFile}`;
  if (cache.has(key)) return cache.get(key);
  const cat = (catFile && readJson(catFile)) || { features: [], aliases: {} };
  const voc = (vocFile && readJson(vocFile)) || {};
  const features = new Map((cat.features || []).map((f) => [f.id, f]));
  const aliases = new Map(Object.entries(cat.aliases || {}));
  const vocabulary = new Map(), vocabularyAliases = new Map();
  for (const kind of ['operation', 'entity']) for (const [word, w] of Object.entries(voc[kind] || {})) {
    vocabulary.set(word, { kind, description: w.description, options: w.options || {} });
    for (const a of w.aliases || []) vocabularyAliases.set(a, word);
  }
  const out = { features, aliases, vocabulary, vocabularyAliases };
  cache.set(key, out);
  return out;
}

/** The canonical id of a name: a Feature's id or alias, a vocabulary word or alias, else the name itself. */
export function canonicalId(name, fc) {
  if (fc.features.has(name) || fc.vocabulary.has(name)) return name;
  return fc.aliases.get(name) || fc.vocabularyAliases.get(name) || name;
}

/** Every name a Feature has been known by: its id and its aliases. */
export function namesOf(id, fc) {
  return [id, ...[...fc.aliases].filter(([, to]) => to === id).map(([a]) => a), ...[...fc.vocabularyAliases].filter(([, to]) => to === id).map(([a]) => a)];
}

/**
 * An application's catalog (specs/design/catalog.json, already parsed), in one shape keyed by canonical id.
 * Returns { ...raw, terms, defaults, form: 'features' | 'terms', renamed: [[old, id]] }.
 */
export function normalizeCatalog(raw, fc) {
  if (!raw || raw.$error) return raw;
  const terms = {};
  const renamed = [];
  const fromMethod = (id) => {
    const f = fc.features.get(id);
    if (!f) return null;
    const scopes = (f.scope || []).map(kindOf).filter((k) => k !== 'use-case' && k !== 'page');
    return { appliesTo: scopes.length === 1 ? scopes[0] : scopes, description: f.description, means: f.meaning, promises: Object.fromEntries((f.promises || []).map((p) => [p.id, p.text])), options: Object.fromEntries((f.parameters || []).map((p) => [p.name ?? p, p.description || ''])), appliedIn: f.appliedIn, source: 'method' };
  };
  const fromVocabulary = (id) => {
    const w = fc.vocabulary.get(id);
    return w ? { appliesTo: w.kind, description: w.description, means: w.description, realization: 'the design vocabulary', options: w.options, source: 'vocabulary' } : null;
  };
  // The older form: each term resolves by its id, then by the Aspect it adopts.
  // A term whose own name is no Feature's takes the Feature it adopts, unless another term already is that Feature.
  const oldTerms = Object.entries(raw.terms || {});
  const byName = new Map(oldTerms.map(([old]) => [old, canonicalId(old, fc)]));
  const taken = new Set([...byName.values()].filter((id) => fc.features.has(id) || fc.vocabulary.has(id)));
  for (const [old, t] of oldTerms) {
    if (taken.has(byName.get(old)) || !t?.adopts) continue;
    const via = canonicalId(t.adopts, fc);
    if (fc.features.has(via) && !taken.has(via)) { byName.set(old, via); taken.add(via); }
  }
  for (const [old, t] of oldTerms) {
    const id = byName.get(old);
    if (id !== old) renamed.push([old, id]);
    const base = fromMethod(id) || fromVocabulary(id) || { source: 'app' };
    terms[id] = { ...base, ...t, appliesTo: t?.appliesTo || base.appliesTo, promises: t?.promises || base.promises, source: base.source, formerly: id !== old ? old : undefined };
  }
  // The unified form: a Method Feature takes its meaning from the Method; an application Feature is defined here.
  for (const [name, e] of Object.entries(raw.features || {})) {
    const id = canonicalId(name, fc);
    if (id !== name) renamed.push([name, id]);
    const base = fromMethod(id) || fromVocabulary(id) || { source: 'app' };
    terms[id] = { ...base, ...(e || {}), appliesTo: e?.appliesTo || base.appliesTo, means: e?.means || base.means, description: e?.description || base.description, realization: e?.realization || base.realization, promises: e?.promises || base.promises, source: base.source };
  }
  // The design vocabulary is the Method's: present whether or not the catalog lists it.
  for (const word of fc.vocabulary.keys()) if (!terms[word]) terms[word] = { ...fromVocabulary(word), auto: true };
  const defaults = {};
  for (const [kind, list] of Object.entries(raw.defaults || {})) defaults[kind === 'application' ? 'app' : kind] = (list || []).map((n) => canonicalId(n, fc));
  return { ...raw, terms, defaults, form: raw.features ? 'features' : 'terms', renamed };
}

/** A design's applied map ({ name: options }) with canonical keys. */
export function normalizeApplied(applied, fc) {
  if (!applied || typeof applied !== 'object' || Array.isArray(applied)) return applied;
  return Object.fromEntries(Object.entries(applied).map(([n, o]) => [canonicalId(n, fc), o]));
}

/**
 * What a scenario's tags prove of a Feature: { feature: true when tagged for it at all, promises: Set of
 * the promise ids it names }. Reads `@feature:<id>/<promise>` and `@feature:<id>`, by the Feature's id.
 * The retired `@term:<name>` proves nothing (retiredTags lists it; `mde migrate-features` converts it).
 */
export function provesOf(tags, id) {
  const out = { feature: false, promises: new Set() };
  for (const tag of tags || []) {
    const m = tag.match(/^@feature:([^/\s]+)(?:\/([\w-]+))?$/);
    if (m && m[1] === id) { out.feature = true; if (m[2]) out.promises.add(m[2]); }
  }
  return out;
}

/** The retired tags among a scenario's: `@term:<name>` and `@check:<feature>.<n>` (`mde migrate-features` converts them). */
export const retiredTags = (tags) => (tags || []).filter((t) => /^@(term|check):/.test(t));

/**
 * The retired forms an application's catalog still uses (Phase 5 of the unified Feature): the `terms`
 * form, and former Aspect or Design Term names. Each is a problem; `mde migrate-features` fixes them.
 */
export function retiredInCatalog(catalog) {
  if (!catalog || catalog.$error) return [];
  const out = [];
  if (catalog.form === 'terms') out.push('the catalog still uses the retired `terms` form: write `features`');
  for (const [old, id] of catalog.renamed || []) out.push(`\`${old}\` is a former name of \`${id}\``);
  return out;
}
