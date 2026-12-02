// `mde migrate-features`: moves an application from Aspects and Design Terms to the unified Feature
// (method/metamodel/shared/feature.md), through the aliases of the optional Feature catalog. Tools read the
// older forms unchanged; this makes the application say what they now mean:
//
//   - requirement specs: `## Aspects` -> `## Features`, an attribute table's Aspects column -> Features,
//     each name -> its Feature id;
//   - specs/design/catalog.json: `terms` -> `features`, by Feature id. A Method Feature keeps only this
//     application's realization, adds and options (its meaning is the Method's; where it is implemented is not the design's); the
//     design vocabulary (sets, delegates, unique…) leaves the catalog (the Method defines it); an
//     application's own term stays whole. `defaults.app` -> `defaults.application`;
//   - capability designs: an entity's `terms` -> `features`, every map by Feature id;
//   - Storage View markers `aspect: <name>` -> `feature: <id>`;
//   - scenario tags: `@term:<name>` -> `@feature:<id>`, and `@check:<feature>.<n>` -> its promise id.
//     A `@feature:<id>` names no promise yet: the report lists them, for a person to say which promise
//     each scenario proves (`@feature:<id>/<promise>`). Nothing guesses that.
//
// Without --write it only reports.
import fs from 'node:fs';
import path from 'node:path';
import { knowledgeRoot } from '../paths.mjs';
import { readFeatureCatalog, canonicalId } from './feature-catalog.mjs';
import { featureFiles } from './scenarios.mjs';

const read = (f) => fs.readFileSync(f, 'utf8');
const eol = (raw) => (raw.includes('\r\n') ? '\r\n' : '\n');
function walk(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? (e.name === 'node_modules' || e.name.startsWith('.') ? [] : walk(p, ext)) : e.name.endsWith(ext) ? [p] : [];
  });
}

/** The positional Check ids and the promise ids they became: Map("<feature>.<n>" -> "<feature>/<promise>"). */
function checkAliases(project, manifest) {
  const files = [path.join(path.resolve(project, manifest.method || 'method'), 'targets', 'catalogue.json'), path.join(knowledgeRoot, 'method', 'targets', 'catalogue.json')];
  const out = new Map();
  for (const f of files) { try { for (const t of JSON.parse(read(f))) for (const c of t.checks || []) if (c.alias && !out.has(c.alias)) out.set(c.alias, c.id); } catch { /* none */ } }
  return out;
}

export function migrateFeatures({ project, manifest = {}, write = false }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const app = path.resolve(project, manifest.app || 'app');
  const fc = readFeatureCatalog(project, manifest);
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  const changes = [];   // { file, what }
  const needsPromise = []; // { file, line, feature }
  const unknown = new Set();
  const id = (name) => { const c = canonicalId(name, fc); if (!fc.features.has(c) && !fc.vocabulary.has(c)) unknown.add(name); return c; };
  const save = (file, raw, text, what) => {
    if (text === raw) return;
    changes.push({ file: rel(file), what });
    if (write) fs.writeFileSync(file, text);
  };

  // Requirement specs, and Storage View markers wherever Specs hold them.
  for (const file of walk(specs, '.md')) {
    const raw = read(file); const nl = eol(raw);
    let t = raw.replace(/\r\n/g, '\n');
    const what = [];
    t = t.replace(/^## Aspects[ \t]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m, (m, body) => {
      what.push('## Aspects -> ## Features');
      return `## Features\n${body.replace(/^(\s*[-*]\s+[`*]*)([A-Za-z][\w.-]*)/gm, (x, pre, name) => `${pre}${id(name)}`)}`;
    });
    t = t.replace(/^(\|.*\|\s*)Aspects(\s*\|.*)$/m, (m, a, b) => { what.push('Aspects column -> Features'); return `${a}Features${b}`; });
    t = t.replace(/\baspect:\s*([A-Za-z][\w.-]*)/g, (m, name) => { what.push('aspect: markers -> feature:'); return `feature: ${id(name)}`; });
    save(file, raw, t.replace(/\n/g, nl), [...new Set(what)].join('; '));
  }

  // The catalog.
  const catalogFile = path.join(specs, 'design', 'catalog.json');
  if (fs.existsSync(catalogFile)) {
    const raw = read(catalogFile);
    const c = JSON.parse(raw);
    if (c.terms) {
      const features = { ...(c.features || {}) };
      for (const [name, term] of Object.entries(c.terms)) {
        let to = id(name);
        if (!fc.features.has(to) && !fc.vocabulary.has(to) && term?.adopts && fc.features.has(canonicalId(term.adopts, fc))) to = canonicalId(term.adopts, fc);
        if (fc.vocabulary.has(to)) continue;
        if (fc.features.has(to)) {
          const keep = Object.fromEntries(['realization', 'adds', 'options', 'parameters'].filter((k) => term?.[k] !== undefined).map((k) => [k, term[k]]));
          features[to] = { ...(features[to] || {}), ...keep };
        } else features[name] = { ...term };
      }
      const defaults = c.defaults ? Object.fromEntries(Object.entries(c.defaults).map(([k, list]) => [k === 'app' ? 'application' : k, (list || []).map(id).filter((x) => !fc.vocabulary.has(x))])) : undefined;
      const { terms, ...rest } = c;
      const next = { ...rest, features, ...(defaults ? { defaults } : {}) };
      save(catalogFile, raw, JSON.stringify(next, null, 2) + eol(raw), `terms -> features (${Object.keys(features).length})`);
    }
  }

  // Capability designs.
  for (const file of walk(path.join(specs, 'design', 'capabilities'), '.json').filter((f) => path.basename(f) === 'design.json')) {
    const raw = read(file);
    const d = JSON.parse(raw);
    let changed = false;
    const remap = (m) => (m && typeof m === 'object' && !Array.isArray(m) ? Object.fromEntries(Object.entries(m).map(([k, v]) => { const to = id(k); if (to !== k) changed = true; return [to, v]; })) : m);
    for (const e of Object.values(d.entities || {})) {
      if (!e || typeof e !== 'object') continue;
      if (e.terms) { e.features = { ...remap(e.terms), ...(e.features || {}) }; delete e.terms; changed = true; }
      if (e.features) e.features = remap(e.features);
      for (const op of Object.keys(e.operations || {})) e.operations[op] = remap(e.operations[op]);
      if (e.storage?.extra) for (const [col, marker] of Object.entries(e.storage.extra)) { const to = id(marker); if (to !== marker) { e.storage.extra[col] = to; changed = true; } }
    }
    if (changed) save(file, raw, JSON.stringify(d, null, 2) + eol(raw), 'terms -> features, by Feature id');
  }

  // Scenario tags.
  const checks = checkAliases(project, manifest);
  for (const file of featureFiles(app)) {
    const raw = read(file); const nl = eol(raw);
    const lines = raw.replace(/\r\n/g, '\n').split('\n');
    let n = 0;
    const out = lines.map((line, i) => {
      if (!line.trim().startsWith('@')) return line;
      return line.replace(/@term:(\S+)/g, (m, name) => {
        const to = id(name);
        if (fc.vocabulary.has(to)) return m; // a design word: the operation's own scenario proves it
        n++; needsPromise.push({ file: rel(file), line: i + 1, feature: to });
        return `@feature:${to}`;
      }).replace(/@check:(\S+)/g, (m, alias) => { n++; return checks.has(alias) ? `@feature:${checks.get(alias)}` : m; });
    });
    if (n) save(file, raw, out.join('\n').replace(/\n/g, nl), `${n} tag${n === 1 ? '' : 's'}`);
  }
  return { write, changes, needsPromise, unknown: [...unknown] };
}
