// The concepts a Feature contributes (method/metamodel/shared/feature.md, A Feature that contributes
// concepts), as requirement entities of the capability that applies the Feature in its overview's
// `## Features`: each with the Feature's attributes and operations, what the capability's
// `### Extends <Concept>` adds, and those of the Features it uses (work-items brings comments'
// Comment). The checks and `mde authorization` read them where they read the entity specs.
import path from 'node:path';
import { featureApplications, conceptExtensions } from './features-check.mjs';
import { readFeatureCatalog } from './feature-catalog.mjs';

const camel = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

/**
 * Map of concept -> { name, feature, featurePath, capability, where, attributes, relationships,
 * operations, rules }. `featurePath` is the Feature's file under the Method's optional-features/,
 * which a use case links to name the concept; `rules` are the absolute rule files its extension links.
 */
export function contributedConcepts({ project, manifest = {} }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const fc = readFeatureCatalog(project, manifest);
  const extensions = conceptExtensions(specs);
  const out = new Map();
  for (const a of featureApplications({ project, manifest }).filter((x) => x.kind === 'capability' && x.in === 'requirements')) {
    const seen = new Set();
    const bring = (id) => {
      const f = fc.features.get(id);
      if (!f?.contributes || seen.has(id)) return;
      seen.add(id);
      for (const name of f.contributes) {
        if (out.has(name)) continue;
        const def = f.concepts?.[name] || { attributes: {}, operations: [] };
        const own = extensions.filter((x) => x.capability === a.capability && x.concept === name);
        // An attribute whose type names a concept (or an entity) is a relationship to it, as an entity spec's reference is.
        const relationships = Object.entries(def.attributes).filter(([, s]) => /^[A-Z]\w*$/.test(s.type)).map(([n, s]) => ({ name: n, references: s.type }));
        const attributes = [...Object.keys(def.attributes).filter((n) => !relationships.some((r) => r.name === n)), ...own.flatMap((x) => x.attributes)];
        out.set(name, {
          name, feature: id, featurePath: f.path, capability: a.capability, where: a.where,
          attributes, relationships, operations: [...new Set(['read', ...def.operations.map(camel)])],
          rules: own.flatMap((x) => x.rules),
        });
      }
      for (const u of f.uses || []) bring(u);
    };
    bring(a.id);
  }
  return out;
}

/** The concept a use case's link names: its text is a contributed concept, and it links that concept's Feature file. */
export function conceptOfLink(concepts, text, href) {
  const c = concepts.get(String(text).trim());
  return c && String(href).split('\\').join('/').split('#')[0].endsWith(`optional-features/${c.featurePath}`) ? c : null;
}
