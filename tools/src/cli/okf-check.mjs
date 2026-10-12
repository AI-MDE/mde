// OKF compliance of the Specs (method/metamodel/okf.md), the part a script can prove, judged per
// output: the requirements' (specs/requirements/), the architecture's (specs/architecture/), and the
// design's (specs/design/), each a row of the Target that writes them. For each Markdown file:
//
//   - a concept file opens with front matter whose `type` is present, lowercase-kebab-case, and a
//     concept type the Meta-model defines (a `type: concept-type` file in metamodel/, by its name);
//   - index.md carries no populated front matter, log.md none at all (the reserved files, §9.3);
//   - no sequential identifiers (UC-001) in file names or ids (compliance rule 3);
//   - every relative link resolves (rule 4). The requirements' links are the Requirement links
//     row's, so they are not repeated here.
//
// Whether a concept is the right type, duplicated, or a declared extension is the audit's.
import fs from 'node:fs';
import path from 'node:path';
import { knowledgeRoot } from '../paths.mjs';
import { evidenceRows } from './evidence-outline.mjs';
import { result, writeCheckReport } from './check-report.mjs';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const frontBlock = (text) => text.match(/^---\n([\s\S]*?)\n---/);
const mdFiles = (dir) => {
  const out = [];
  (function walk(d) { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) out.push(p); } })(dir);
  return out.sort();
};
const links = (text) => [...text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '').matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1]);
const SEQUENTIAL = /^[A-Z]{1,5}-?\d{2,}$/;

// The rows this module measures, by id, with the specs folder each judges.
export const OKF_ROWS = { 'okf-requirements': 'requirements', 'okf-architecture': 'architecture', 'okf-design': 'design' };

/** The concept types the Meta-model defines: the application's copy, else the tools' own. */
export function conceptTypes(project, manifest = {}) {
  const dirs = [path.join(path.resolve(project, manifest.method || 'method'), 'metamodel'), path.join(knowledgeRoot, 'method', 'metamodel')];
  const dir = dirs.find((d) => fs.existsSync(d));
  const types = new Set();
  // A type is named by its file; a folder's README.md defines the folder's type (architecture/README.md: `architecture`).
  for (const f of dir ? mdFiles(dir) : []) if (/^type:\s*concept-type\s*$/m.test(frontBlock(read(f))?.[1] || '')) types.add(path.basename(f) === 'README.md' ? path.basename(path.dirname(f)) : path.basename(f, '.md'));
  return types;
}

/** The OKF checks, one result per area: [result]. */
export function analyzeOkf({ project, manifest = {}, rows = evidenceRows(project, manifest) }) {
  const specs = path.resolve(project, manifest.specs || 'specs');
  const rel = (f) => path.relative(project, f).split(path.sep).join('/');
  const types = conceptTypes(project, manifest);
  return Object.entries(OKF_ROWS).map(([id, area]) => {
    const def = { id, ...(rows.get(id) || { title: id, proves: '', target: null }) };
    const dir = path.join(specs, area);
    const files = mdFiles(dir);
    if (!files.length) return result(def, [], { missing: `no ${area} Specs yet (${rel(dir)}/)` });
    const problems = [];
    const p = (file, problem) => problems.push({ where: rel(file), file: rel(file), problem });
    for (const file of files) {
      const text = read(file), name = path.basename(file), block = frontBlock(text);
      if (name === 'log.md') { if (block) p(file, 'log.md carries front matter; it must have none'); }
      else if (name === 'index.md') { if (block && block[1].trim()) p(file, 'index.md carries populated front matter; it must have none'); }
      else {
        const type = block?.[1].match(/^type:\s*(.*)$/m)?.[1].trim().replace(/^["']|["']$/g, '');
        if (!block) p(file, 'no front matter: a concept file opens with one, naming its `type`');
        else if (!type) p(file, 'front matter names no `type`');
        else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(type)) p(file, `type \`${type}\` is not lowercase-kebab-case`);
        else if (types.size && !types.has(type)) p(file, `type \`${type}\` is not a concept type of the Meta-model (declare it as an extension, or use the type it is)`);
        const ownId = block?.[1].match(/^id:\s*(.*)$/m)?.[1].trim();
        if (SEQUENTIAL.test(path.basename(file, '.md')) || (ownId && SEQUENTIAL.test(ownId))) p(file, `a sequential identifier (\`${ownId || path.basename(file, '.md')}\`): use a semantic name`);
      }
      if (area === 'requirements') continue;
      for (const href of links(text)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('/')) continue;
        let target;
        try { target = path.resolve(path.dirname(file), decodeURI(href.split('#')[0])); } catch { target = path.resolve(path.dirname(file), href.split('#')[0]); }
        if (!fs.existsSync(target)) p(file, `link \`${href}\` does not resolve`);
      }
    }
    return result(def, problems, { detail: problems.length ? undefined : `${files.length} files conform` });
  });
}

export function checkOkf({ project, manifest, reportFile, rows }) {
  const results = analyzeOkf({ project, manifest, ...(rows ? { rows } : {}) });
  writeCheckReport(reportFile, 'OKF compliance — what a script can prove', 'Each Spec as the OKF profile (method/metamodel/okf.md) requires: front matter with a concept type the Meta-model defines, the reserved files, semantic identifiers, and links that resolve, judged per output. Whether a concept is the right one, or duplicated, is the audit\'s.', results, project);
  return { results, report: reportFile };
}
