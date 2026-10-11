// The Architecture spec checks of `mde verify` (the architecture Target): what a script can prove about
// specs/architecture/ before the Architecture Audit judges whether the code conforms.
//
//   architecture-overview   the overview names a stack of the Method and Targets that exist, and no
//                           placeholder (TBD, TODO, "not yet decided") is left in the architecture
//   architecture-decisions  every decision (each leaf section) says something
import fs from 'node:fs';
import path from 'node:path';
import { knowledgeRoot } from '../paths.mjs';
import { result, writeCheckReport } from './check-report.mjs';
import { evidenceRows } from './evidence-outline.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const front = (text) => (text.match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
const PLACEHOLDER = /\bTBD\b|\bTODO\b|\bFIXME\b|not yet (?:described|decided|chosen)|to be (?:decided|determined|confirmed)/i;

// The rows this module measures, by id; their words and Target are the architecture Target's `## Evidence`.
export const ARCHITECTURE_ROWS = ['architecture-overview', 'architecture-decisions'];
/** A row's definition, as its Target gives it (evidenceRows); an id the Method does not define keeps its id as title. */
const rowOf = (rows) => (id) => ({ id, ...(rows.get(id) || { title: id, proves: '', target: null }) });


/** The leaf sections of a Markdown file: a ### heading, or a ## heading with none under it, each with its body. */
function leafSections(text) {
  const lines = text.replace(/^---\n[\s\S]*?\n---\n?/, '').split('\n');
  const heads = [];
  lines.forEach((l, i) => { const m = l.match(/^(##|###) (.+)$/); if (m) heads.push({ level: m[1].length, name: m[2].trim(), at: i }); });
  return heads.map((h, i) => {
    const next = heads[i + 1];
    const leaf = h.level === 3 || !(next?.level === 3);
    return leaf ? { name: h.name, body: lines.slice(h.at + 1, next ? next.at : lines.length).join('\n').trim() } : null;
  }).filter(Boolean);
}

export function analyzeArchitecture({ project, manifest = {}, rows = evidenceRows(project, manifest) }) {
  const def = rowOf(rows);
  const specs = path.resolve(project, manifest.specs || 'specs');
  const dir = path.join(specs, 'architecture');
  const overview = path.join(dir, 'overview.md');
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  if (!fs.existsSync(overview)) return ARCHITECTURE_ROWS.map((id) => result(def(id), [], { missing: 'no architecture yet (specs/architecture/overview.md)' }));
  const docs = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f));
  const method = [path.resolve(project, manifest.method || 'method'), path.join(knowledgeRoot, 'method')];
  const out = [];

  // Overview: stack, Targets, placeholders.
  {
    const problems = [], text = read(overview), fm = front(text), where = rel(overview);
    const p = (problem, file = where) => problems.push({ where: file, file, problem });
    const stack = fm.match(/^stack:\s*(.+)$/m)?.[1].trim().replace(/^["']|["']$/g, '');
    if (!stack) p('names no `stack` in its front matter');
    else if (!method.some((m) => fs.existsSync(path.join(m, 'stacks', `${stack}.yaml`)))) p(`names the stack \`${stack}\`, which is not a stack of the Method (method/stacks/)`);
    const targets = (fm.match(/^targets:\s*\[(.*)\]\s*$/m)?.[1] || '').split(',').map((t) => t.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    let known = new Set();
    for (const m of method) { try { for (const t of JSON.parse(fs.readFileSync(path.join(m, 'targets', 'catalogue.json'), 'utf8'))) known.add(t.id); } catch { /* none */ } }
    if (!targets.length) p('names no `targets` in its front matter');
    for (const t of targets) if (known.size && !known.has(t)) p(`names the Target \`${t}\`, which the Method does not have`);
    for (const f of docs) read(f).split('\n').forEach((line, i) => { if (PLACEHOLDER.test(line)) p(`line ${i + 1} is left as a placeholder: "${line.trim().slice(0, 80)}"`, rel(f)); });
    out.push(result(def('architecture-overview'), problems, { detail: problems.length ? null : `stack \`${stack}\`, ${targets.length} Targets` }));
  }

  // Decisions: each leaf section says something.
  {
    const problems = [];
    let count = 0;
    for (const f of docs) for (const s of leafSections(read(f))) {
      if (/diagram/i.test(s.name)) continue;
      count++;
      if (!s.body.replace(/^\s*$/gm, '').trim()) problems.push({ where: `${rel(f)} · ${s.name}`, file: rel(f), problem: 'the decision is an empty heading' });
    }
    out.push(result(def('architecture-decisions'), problems, { missing: count ? null : 'no decisions yet', detail: problems.length ? null : `${count} decisions stated` }));
  }
  return out;
}

export function checkArchitecture({ project, manifest, reportFile, rows }) {
  const results = analyzeArchitecture({ project, manifest, ...(rows ? { rows } : {}) });
  writeCheckReport(reportFile, 'Architecture — what a script can prove', 'The architecture as written: its stack, its Targets, and its decisions. Where each decision is realized, and whether the code conforms, is the Architecture Audit\'s.', results, project);
  return { results, report: reportFile };
}
