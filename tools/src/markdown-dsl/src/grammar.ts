import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ConceptGrammar } from './types';

// Grammars are read from the meta-model (the source of truth), never kept here. Format: see
// "Concept Grammars" in mde/method/markdown-dsl.md.
// From source (tools/src/markdown-dsl/src) the Method is the repo's sibling mde/method; from a
// built/installed package (dist/markdown-dsl/src) it is the package's own method/ snapshot (see
// scripts/build.mjs and paths.mjs's knowledgeRoot).
const METAMODEL_CANDIDATES = ['../../../../method/metamodel/', '../../../method/metamodel/']
  .map(rel => fileURLToPath(new URL(rel, import.meta.url)));
const DEFAULT_METAMODEL_DIR = METAMODEL_CANDIDATES.find(dir => fs.existsSync(dir)) ?? METAMODEL_CANDIDATES[0];

const toType = (heading: string) => heading.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function parseGrammars(markdown: string): ConceptGrammar[] {
  const out: ConceptGrammar[] = [];
  let heading: string | undefined, inFence = false, inOutline = false, current: ConceptGrammar | undefined;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) { heading = h[1]; inOutline = false; current = undefined; continue; }
    if (heading && /^Recommended outline:\s*$/.test(line)) {
      inOutline = true;
      current = { type: toType(heading), required: [], canonical: [] };
      out.push(current);
      continue;
    }
    if (!inOutline || !current) continue;
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      const text = bullet[1];
      const name = text.replace(/\s*\(.*$/, '').replace(/,.*$/, '').trim();
      if (!name) continue;
      current.canonical.push(name);
      if (/\(required\)/i.test(text)) current.required.push(name);
    } else if (line.trim() && current.canonical.length) {
      inOutline = false;
    }
  }
  return out;
}

export function loadGrammars(metamodelDir = DEFAULT_METAMODEL_DIR): Record<string, ConceptGrammar> {
  const grammars: Record<string, ConceptGrammar> = {};
  // The meta-model is organized in area folders; walk the whole tree.
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) files.push(full);
    }
  };
  walk(metamodelDir);
  for (const full of files.sort()) {
    const file = path.relative(metamodelDir, full);
    for (const g of parseGrammars(fs.readFileSync(full, 'utf8'))) {
      if (grammars[g.type]) throw new Error(`Concept type "${g.type}" has an outline in more than one meta-model file (also ${file})`);
      grammars[g.type] = g;
    }
  }
  return grammars;
}

export const grammars: Record<string, ConceptGrammar> = loadGrammars();

export function canonicalSection(type: string, name: string) {
  const g = grammars[type];
  const n = name.trim();
  if (!g) return n;
  return g.canonical.find(x => x.toLowerCase() === n.toLowerCase()) ?? g.aliases?.[n.toLowerCase()] ?? n;
}
