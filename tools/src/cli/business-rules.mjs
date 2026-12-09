// The application's Business Rules, from the requirements (method/metamodel/requirements/behavior/business-rule.md):
// each rule with its id, as the scenarios that prove it are tagged (`@rule:<id>`) and a refusal names
// it (`error.rule`). A rule lives with its entity when it can, in the entity's `## Rules` (or, across an entity and its parts, the
// owning entity's), written `- **Team membership** — …` (its id: `team-membership`); only a rule that
// spans entities that are not one's parts has its own file, under `rules/` or `business-rules/` (its id: the file name).
import fs from 'node:fs';
import path from 'node:path';
import { entityFiles } from './entity-files.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
export const ruleId = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const titleOf = (text) => text.match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '') || null;

function section(text, heading) {
  const m = text.match(new RegExp(`^## ${heading}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'));
  return m ? m[1] : '';
}

/** The rule files under the requirements: every .md in a `rules/` or `business-rules/` folder. */
function ruleFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'rules' || e.name === 'business-rules') out.push(...fs.readdirSync(p).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').map((f) => path.join(p, f)));
      else out.push(...ruleFiles(p));
    }
  }
  return out;
}

/**
 * Every Business Rule: [{ id, name, file, entity }] (entity: the entity whose `## Rules` holds it, or
 * null for a rule of its own file). A rule written twice under one id is listed once.
 */
export function readBusinessRules(specs) {
  const rules = new Map();
  const requirements = path.join(specs, 'requirements');
  for (const file of ruleFiles(requirements)) {
    const id = path.basename(file, '.md');
    if (!rules.has(id)) rules.set(id, { id, name: titleOf(read(file)) || id, file, entity: null });
  }
  for (const file of entityFiles(specs)) {
    const text = read(file);
    const entity = titleOf(text) || path.basename(file, '.md');
    for (const m of section(text, 'Rules').matchAll(/^\s*[-*]\s+\*\*(.+?)\*\*\s*(?:[—–:-]|$)/gm)) {
      const id = ruleId(m[1]);
      if (id && !rules.has(id)) rules.set(id, { id, name: m[1].trim(), file, entity });
    }
  }
  return [...rules.values()].sort((a, b) => a.id.localeCompare(b.id));
}
