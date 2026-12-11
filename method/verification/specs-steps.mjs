// Steps about the Specs as written (the requirements, the architecture, OKF compliance, the
// diagrams, the page set, the guides): what can be proven of the documents before any judgment of
// their content, which stays the Audit's. Part of the step vocabulary (steps.mjs).

const list = (xs) => xs.join(', ');
const doc = (facts, file) => facts.specs.docs.find((d) => d.file.toLowerCase() === String(file).toLowerCase());
const under = (dir, file) => file.toLowerCase().startsWith(`${dir.toLowerCase()}/`);
const req = (facts) => `${facts.specs.root}/requirements`;
const caps = (facts) => `${req(facts)}/capabilities`;
const reqDocs = (facts) => facts.specs.docs.filter((d) => under(req(facts), d.file));
const base = (file) => file.split('/').pop().replace(/\.md$/, '');
const dirOf = (file) => file.split('/').slice(0, -1).join('/');
// A `## Heading` section's body (the heading matched as written, case-insensitive), or null.
function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading}\\s*$`, 'i').test(l.trim()));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}
function table(text) {
  const rows = (text || '').split('\n').filter((l) => /^\s*\|/.test(l));
  if (rows.length < 2) return null;
  const split = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const head = split(rows[0]).map((h) => h.toLowerCase());
  return { head, rows: rows.slice(2).map(split).map((c) => Object.fromEntries(head.map((h, i) => [h, c[i] ?? '']))) };
}
// The links of a section of a document, resolved: [{ href, target, exists }].
const sectionLinks = (d, heading) => {
  const body = section(d.text, heading) || '';
  return d.links.filter((l) => !l.external && body.includes(`(${l.href}`));
};
const problems = (out) => out.map((p) => `${p.where}: ${p.problem}`);

const TYPES = new Set(['uuid', 'string', 'text', 'number', 'integer', 'decimal', 'boolean', 'date', 'datetime', 'enum']);
const CARDINALITY = new Set(['1', '0..1', '0..*', '1..*']);
const KIND = new Set(['association', 'composition', 'reference']);
const RESERVED = new Set(['use-cases', 'business-rules', 'events', 'workflows']);
const PLACEHOLDER = /\bTBD\b|\bTODO\b|\bFIXME\b|not yet (?:described|decided|chosen)|to be (?:decided|determined|confirmed)/i;
const SEQUENTIAL = /^[A-Z]{1,5}-?\d{2,}$/;

export const steps = [
  // ---- Conditions ----
  { given: true, missing: 'no requirements yet (specs/requirements/)', pattern: 'the application has requirements', run: (facts) => facts.specs.dirs.some((d) => d.toLowerCase() === req(facts).toLowerCase()) },
  { given: true, missing: 'no architecture yet (specs/architecture/overview.md)', pattern: 'the application has an architecture', run: (facts) => facts.specs.exists(`${facts.specs.root}/architecture/overview.md`) },

  // ---- The requirements ----
  {
    pattern: 'every `entity` must be under its capability, each folder there holding the spec of the entity it is named after, and every entity name used once',
    run: (facts) => {
      const files = facts.specs.entityFiles;
      if (!files.length) return { missing: 'no entities yet' };
      const out = [];
      for (const f of files) if (!under(caps(facts), f)) out.push({ where: f, problem: 'not under its capability (specs/requirements/capabilities/<capability>/<entity>.md)' });
      // A folder inside a capability (at any depth) is an entity's folder: it holds the spec of the entity it is named after, and its parts.
      const capDirs = new Set(facts.specs.dirs.filter((d) => dirOf(d).toLowerCase() === caps(facts).toLowerCase()).map((d) => d.toLowerCase()));
      for (const dir of facts.specs.entityFolders.filter((d) => under(caps(facts), d) && !capDirs.has(d.toLowerCase()))) {
        const owner = doc(facts, `${dir}/${dir.split('/').pop()}.md`);
        if (!owner || owner.fields.type !== 'entity') out.push({ where: dir, problem: `a folder inside a capability is an entity's folder: it holds that entity's spec, named after it (\`${dir.split('/').pop()}.md\`), and its parts` });
      }
      const names = new Map();
      for (const f of files) { const n = doc(facts, f)?.fields.title || base(f); names.set(n.toLowerCase(), [...(names.get(n.toLowerCase()) || []), f]); }
      for (const [, fs] of names) if (fs.length > 1) out.push({ where: list(fs), problem: `the entity name \`${doc(facts, fs[0])?.fields.title}\` is used ${fs.length} times` });
      return out.length ? problems(out) : { detail: `${files.length} entities placed` };
    },
  },
  {
    pattern: 'every `entity` must have typed attributes, each with a business name, a key, a `display-label` naming its attributes, its relationships as the table, and its states held by an enum attribute',
    run: (facts) => {
      const files = facts.specs.entityFiles;
      if (!files.length) return { missing: 'no entities yet' };
      const names = new Set([...facts.requirements.entities.keys()].map((n) => n.toLowerCase()));
      const entityFiles = new Set(files.map((f) => f.toLowerCase()));
      const out = [];
      for (const f of files) {
        const d = doc(facts, f), text = d.text, p = (problem) => out.push({ where: f, problem });
        // What people call it, one and many (Method 0.7.19): the front matter's `name` and `plural`, its `title` the identifier.
        const said = (k) => String(d.fields?.[k] ?? '').trim();
        if (!said('name')) p('no business name: `name:` in its front matter says what people call one (`Settlement decision`); `title:` is its identifier');
        else if (said('name') === said('title')) p(`its business name is its identifier (\`${said('name')}\`): \`name:\` says what people call it`);
        if (!said('plural')) p('no plural: `plural:` in its front matter says what people call several (`Settlement decisions`)');
        const attrs = table(section(text, 'Attributes'));
        if (!attrs) { p('no `## Attributes` table'); continue; }
        if (!attrs.head.includes('name')) p('the Attributes table has no `Name` column: `Attribute | Name | Type | Required | Description`, Name being what people call each attribute');
        const typeOf = (r) => String(r.type || '').replace(/[`*]/g, '').trim();
        for (const r of attrs.rows) {
          const t = typeOf(r), lower = t.toLowerCase();
          if (!String(r.name || '').replace(/[`*]/g, '').trim()) p(`attribute \`${String(r.attribute).replace(/[`*]/g, '')}\` has no business name: the Name column says what people call it`);
          if (!(TYPES.has(lower) || /^enum\s*\(.+\)$/i.test(t) || names.has(lower) || names.has(lower.replace(/\s+ref$/, '')))) p(`attribute \`${r.attribute}\` has type \`${t}\`, which is not a type of the Method or an entity`);
        }
        if (!attrs.rows.some((r) => /^id$/i.test(String(r.attribute).replace(/[`*]/g, '')) || typeOf(r).toLowerCase() === 'uuid')) p('no key: an `id` attribute, or a `uuid` one');
        const label = text.match(/^\s*\*\*Display label:?\*\*:?\s*(.+)$/im)?.[1];
        if (!label) p('no Display label: `**Display label:** <attribute>` under the Attributes table, the attribute people recognize a record by');
        else {
          const own = new Set(attrs.rows.map((r) => String(r.attribute).replace(/[`*]/g, '').trim().toLowerCase()));
          const named = label.replace(/[`*]/g, '').split(/\s[—–-]\s/)[0].replace(/\([^)]*\)/g, ' ').split(/[\s,+]+|\band\b/).map((w) => w.replace(/[.;:]+$/, '').toLowerCase()).filter((w) => own.has(w));
          if (!named.length) p(`the Display label \`${label.trim()}\` names none of its attributes`);
          else if (named.every((w) => w === 'id')) p('the Display label is the technical id: name the attribute people recognize a record by');
        }
        const rel = section(text, 'Relationships');
        if (rel !== null && rel.trim()) {
          const t = table(rel);
          if (!t) { if (/^\s*[-*]\s+\[/m.test(rel)) p('relationships are bullets: write them as the table (Related, Role, Cardinality, Kind, Cascade)'); }
          else {
            for (const col of ['related', 'role', 'cardinality', 'kind', 'cascade']) if (!t.head.includes(col)) p(`the Relationships table has no \`${col[0].toUpperCase()}${col.slice(1)}\` column`);
            for (const r of t.rows) {
              const href = (r.related || '').match(/\]\(([^)\s]+)/)?.[1];
              const target = href && d.links.find((l) => l.href === href)?.target;
              if (!target || !entityFiles.has(target.toLowerCase())) p(`relationship \`${r.related}\` does not link an entity spec`);
              if (r.cardinality !== undefined && !CARDINALITY.has(r.cardinality.replace(/[`\\]/g, '').trim())) p(`relationship \`${r.related}\` has cardinality \`${r.cardinality}\` (1, 0..1, 0..*, or 1..*)`);
              if (r.kind !== undefined && !KIND.has(r.kind.replace(/[`*]/g, '').toLowerCase())) p(`relationship \`${r.related}\` has kind \`${r.kind}\` (association, composition, or reference)`);
            }
          }
        }
        const states = [...(section(text, 'States') || '').matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*/gm)].map((m) => m[1].trim());
        // Spelled exactly the same everywhere (Method 0.7.19): the runtime and the pages compare a record's state as written.
        const known = new Set(states);
        for (const m of (section(text, 'Transitions') || '').matchAll(/^\s*[-*]\s+(.+?)\s*(?:→|->)\s*(.+?)\s*:\s*([^(\n]+)/gm)) {
          for (const s of [...m[1].split(','), m[2]].map((x) => x.replace(/[`*]/g, '').trim()).filter(Boolean)) if (!known.has(s)) p(`the transition \`${m[0].trim().replace(/^[-*]\s+/, '')}\` names \`${s}\`, which is not one of its States`);
        }
        if (states.length) {
          const holder = attrs.rows.find((r) => {
            const t = typeOf(r), values = (t.match(/^enum\s*\((.+)\)$/i)?.[1] || (t.toLowerCase() === 'enum' ? r.description || '' : '')).split(/[,;]/).map((v) => v.replace(/[`*.]/g, '').trim());
            return states.every((s) => values.includes(s));
          });
          if (!holder) p(`no enum attribute holds its states as they are spelled (${list(states)}): the attribute's values and the States must be written exactly alike, case included`);
        }
      }
      return out.length ? problems(out) : { detail: `${files.length} entities well formed` };
    },
  },
  {
    pattern: 'every link in the requirements must resolve',
    run: (facts) => {
      let count = 0;
      const out = [];
      for (const d of reqDocs(facts)) for (const l of d.links) { if (l.external) continue; count++; if (!l.exists) out.push({ where: d.file, problem: `links \`${l.href}\`, which does not exist` }); }
      return out.length ? problems(out) : { detail: `${count} links resolve` };
    },
  },
  {
    pattern: 'every `use-case` must name roles as its actors, and invoke only operations its entities declare',
    run: (facts) => {
      const ucs = facts.requirements.useCases;
      if (!ucs.length) return { missing: 'no use cases yet' };
      const rolesDir = `${req(facts)}/roles`;
      const out = [];
      for (const u of ucs) {
        const p = (problem) => out.push({ where: u.file, problem });
        for (const x of u.problems) p(x);
        const actors = sectionLinks(doc(facts, u.file), 'Actors');
        if (!actors.length) p('names no actor (a link to its role in `## Actors`)');
        for (const a of actors) if (!a.exists || !under(rolesDir, a.target)) p(`actor \`${a.href}\` is not a role of specs/requirements/roles/`);
        for (const ref of u.operations) {
          const [e, op] = ref.split('.');
          if (op === 'read' || op === 'list') continue;
          if (!(facts.requirements.entities.get(e) || facts.requirements.concepts?.get(e))?.operations.includes(op)) p(`invokes \`${ref}\`, which \`${e}\` does not declare`);
        }
      }
      return out.length ? problems(out) : { detail: `${ucs.length} use cases reference real roles and operations` };
    },
  },
  {
    pattern: 'every `operation` that changes something must be invoked by some `use-case`',
    run: (facts) => {
      const invoked = new Set(facts.requirements.useCases.flatMap((u) => u.operations));
      let total = 0;
      const out = [];
      for (const [name, e] of facts.requirements.entities) for (const op of e.operations) {
        if (op === 'read' || op === 'list') continue;
        total++;
        if (!invoked.has(`${name}.${op}`)) out.push({ short: true, text: `${name}.${op}: invoked by no use case: no role has a reason to run it` });
      }
      if (!total) return { missing: 'no operations yet' };
      return { failures: out, detail: `${total - out.length} of ${total} operations invoked by a use case` };
    },
  },
  {
    pattern: 'every `role` must be at the top level, and the actor of some `use-case`',
    run: (facts) => {
      const rolesDir = `${req(facts)}/roles`;
      const roleDocs = facts.specs.docs.filter((d) => dirOf(d.file).toLowerCase() === rolesDir.toLowerCase() && d.name.toLowerCase() !== 'readme.md');
      if (!roleDocs.length) return { missing: 'no roles yet' };
      const out = [];
      for (const d of reqDocs(facts)) if (!under(rolesDir, d.file) && d.fields.type === 'role') out.push({ where: d.file, problem: 'a role outside specs/requirements/roles/: roles are shared at the top level' });
      const actors = facts.requirements.useCases.flatMap((u) => sectionLinks(doc(facts, u.file), 'Actors').map((l) => l.target.toLowerCase()));
      for (const r of roleDocs) if (!actors.includes(r.file.toLowerCase())) out.push({ where: r.file, problem: 'the actor of no use case' });
      return out.length ? problems(out) : { detail: `${roleDocs.length} roles, each an actor` };
    },
  },
  {
    pattern: 'every business rule file must be linked from an `entity`, and every rule id used once',
    run: (facts) => {
      const out = [];
      const entityDocs = facts.specs.entityFiles.map((f) => doc(facts, f)).filter(Boolean);
      const ruleDocs = reqDocs(facts).filter((d) => ['rules', 'business-rules'].includes(dirOf(d.file).split('/').pop()) && d.name.toLowerCase() !== 'readme.md');
      // A rule on a concept a Feature contributes is linked from the capability's `### Extends <Concept>`, as it has no entity spec.
      const extended = new Set((facts.features.extensions || []).flatMap((x) => x.rules || []).map((f) => f.toLowerCase()));
      for (const r of ruleDocs) if (!extended.has(r.file.toLowerCase()) && !entityDocs.some((e) => sectionLinks(e, 'Rules').some((l) => l.target.toLowerCase() === r.file.toLowerCase()))) out.push({ where: r.file, problem: "linked from no entity's `## Rules` (nor a capability's `### Extends <Concept>`): the entities it governs link it" });
      const ids = new Map();
      for (const r of ruleDocs) ids.set(base(r.file), [...(ids.get(base(r.file)) || []), r.file]);
      for (const e of entityDocs) for (const m of (section(e.text, 'Rules') || '').matchAll(/^\s*[-*]\s+\*\*(.+?)\*\*/gm)) { const id = facts.ruleId(m[1]); ids.set(id, [...(ids.get(id) || []), `${e.file} (${m[1].trim()})`]); }
      for (const [id, where] of ids) if (where.length > 1) out.push({ where: list(where), problem: `the rule id \`${id}\` is used ${where.length} times` });
      return out.length ? problems(out) : { detail: `${ids.size} rules, each id once` };
    },
  },
  {
    pattern: "every `capability` must have its overview, listing its own entities first and linking its workflows",
    run: (facts) => {
      const capDirs = facts.specs.dirs.filter((d) => dirOf(d).toLowerCase() === caps(facts).toLowerCase());
      if (!capDirs.length) return { missing: 'no capabilities yet' };
      const out = [];
      for (const cap of capDirs) {
        const overview = doc(facts, `${cap}/overview.md`);
        if (!overview) { out.push({ where: cap, problem: 'no `overview.md`' }); continue; }
        const p = (problem) => out.push({ where: overview.file, problem });
        // Its own main entities: the entity specs directly in its folder, and each entity's folder (listed by its spec).
        const folders = facts.specs.dirs.filter((d) => dirOf(d).toLowerCase() === cap.toLowerCase() && !RESERVED.has(d.split('/').pop().toLowerCase()));
        const own = [...folders, ...facts.specs.entityFiles.filter((f) => dirOf(f).toLowerCase() === cap.toLowerCase())];
        const mine = (l) => own.some((o) => under(o, l) || l.toLowerCase() === o.toLowerCase());
        // Its entities: `## Entities`, or `## ABEs` in an overview from before Method 0.7.0.
        const heading = section(overview.text, 'Entities') !== null ? 'Entities' : section(overview.text, 'ABEs') !== null ? 'ABEs' : null;
        const listed = heading ? sectionLinks(overview, heading).map((l) => l.target) : [];
        if (own.length) {
          if (!heading) p('no `## Entities` section listing the entities it uses');
          for (const o of own) if (!listed.some((l) => under(o, l) || l.toLowerCase() === o.toLowerCase())) p(`does not list its own entity \`${base(o)}\``);
          if (listed.length && !mine(listed[0])) p("its first entity listed is another capability's: list its own first");
        }
        const workflows = facts.specs.docs.filter((d) => dirOf(d.file).toLowerCase() === `${cap}/workflows`.toLowerCase());
        const all = overview.links.filter((l) => !l.external).map((l) => l.target.toLowerCase());
        for (const wf of workflows) if (!all.includes(wf.file.toLowerCase())) p(`does not link its workflow \`${wf.name}\``);
      }
      return out.length ? problems(out) : { detail: `${capDirs.length} capabilities with their overview` };
    },
  },
  {
    pattern: 'the `domain` must have its Purpose and its Scope written',
    run: (facts) => {
      const d = doc(facts, `${req(facts)}/domain.md`);
      if (!d) return ['specs/requirements: no `domain.md`'];
      const out = [];
      for (const [heading, name] of [['Purpose', 'Purpose'], ['Scope(?:\\s*/\\s*Boundaries)?', 'Scope / Boundaries']]) {
        const body = section(d.text, heading);
        if (body === null) out.push({ where: d.file, problem: `no \`## ${name}\`` });
        else if (!body.trim() || /^not yet described\.?$/i.test(body.trim())) out.push({ where: d.file, problem: `\`## ${name}\` is not written yet` });
      }
      return out.length ? problems(out) : { detail: 'Purpose and Scope written' };
    },
  },

  // ---- The architecture ----
  {
    pattern: 'the architecture overview must name a stack and Targets of the Method, and the architecture leave no placeholder',
    run: (facts) => {
      const dir = `${facts.specs.root}/architecture`;
      const overview = doc(facts, `${dir}/overview.md`);
      const out = [];
      const p = (problem, file = overview.file) => out.push({ where: file, problem });
      const stack = overview.fields.stack;
      if (!stack) p('names no `stack` in its front matter');
      else if (!facts.method.stacks.has(stack)) p(`names the stack \`${stack}\`, which is not a stack of the Method (method/stacks/)`);
      const targets = ((overview.front || '').match(/^targets:\s*\[(.*)\]\s*$/m)?.[1] || '').split(',').map((t) => t.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
      if (!targets.length) p('names no `targets` in its front matter');
      for (const t of targets) if (facts.method.targetIds.size && !facts.method.targetIds.has(t)) p(`names the Target \`${t}\`, which the Method does not have`);
      for (const d of facts.specs.docs.filter((x) => dirOf(x.file).toLowerCase() === dir.toLowerCase())) d.text.split('\n').forEach((line, i) => { if (PLACEHOLDER.test(line)) p(`line ${i + 1} is left as a placeholder: "${line.trim().slice(0, 80)}"`, d.file); });
      return out.length ? problems(out) : { detail: `stack \`${stack}\`, ${targets.length} Targets` };
    },
  },
  {
    pattern: 'every architecture decision must say something',
    run: (facts) => {
      const dir = `${facts.specs.root}/architecture`;
      let count = 0;
      const out = [];
      for (const d of facts.specs.docs.filter((x) => dirOf(x.file).toLowerCase() === dir.toLowerCase())) {
        const lines = d.text.replace(/^---\n[\s\S]*?\n---\n?/, '').split('\n');
        const heads = [];
        lines.forEach((l, i) => { const m = l.match(/^(##|###) (.+)$/); if (m) heads.push({ level: m[1].length, name: m[2].trim(), at: i }); });
        heads.forEach((h, i) => {
          const next = heads[i + 1];
          if (!(h.level === 3 || !(next?.level === 3)) || /diagram/i.test(h.name)) return;
          count++;
          if (!lines.slice(h.at + 1, next ? next.at : lines.length).join('\n').replace(/^\s*$/gm, '').trim()) out.push({ where: `${d.file} · ${h.name}`, problem: 'the decision is an empty heading' });
        });
      }
      if (!count) return { missing: 'no decisions yet' };
      return out.length ? problems(out) : { detail: `${count} decisions stated` };
    },
  },

  // ---- OKF compliance ----
  {
    pattern: 'every `{area}` Spec must be as the OKF profile requires',
    run: (facts, area) => {
      const files = facts.specs.docs.filter((d) => d.area === area);
      if (!files.length) return { missing: `no ${area} Specs yet (${facts.specs.root}/${area}/)` };
      const out = [];
      const p = (d, problem) => out.push({ where: d.file, problem });
      for (const d of files) {
        if (d.name === 'log.md') { if (d.front !== null) p(d, 'log.md carries front matter; it must have none'); }
        else if (d.name === 'index.md') { if (d.front && d.front.trim()) p(d, 'index.md carries populated front matter; it must have none'); }
        else {
          const type = d.front === null ? undefined : (d.front.match(/^type:\s*(.*)$/m)?.[1].trim().replace(/^["']|["']$/g, ''));
          if (d.front === null) p(d, 'no front matter: a concept file opens with one, naming its `type`');
          else if (!type) p(d, 'front matter names no `type`');
          else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(type)) p(d, `type \`${type}\` is not lowercase-kebab-case`);
          else if (facts.method.conceptTypes.size && !facts.method.conceptTypes.has(type)) p(d, `type \`${type}\` is not a concept type of the Meta-model (declare it as an extension, or use the type it is)`);
          const ownId = d.front?.match(/^id:\s*(.*)$/m)?.[1].trim();
          if (SEQUENTIAL.test(base(d.file)) || (ownId && SEQUENTIAL.test(ownId))) p(d, `a sequential identifier (\`${ownId || base(d.file)}\`): use a semantic name`);
        }
        if (area === 'requirements') continue;   // the requirements' links are the Requirement links check's
        for (const l of d.links) if (!l.external && !l.exists && !d.codeHrefs.includes(l.href)) p(d, `link \`${l.href}\` does not resolve`);
      }
      return out.length ? problems(out) : { detail: `${files.length} files conform` };
    },
  },

  // ---- Diagrams ----
  {
    pattern: 'every diagram the Method requires of the {row} must be delivered, and every rendered SVG current',
    run: (facts, row) => {
      const ROW = { requirements: 'diagrams', architecture: 'architecture-diagrams', 'navigation': 'navigation-diagram', 'physical data model': 'physical-data-model' }[row];
      if (!ROW) throw new Error(`"${row}" is not a diagram row (requirements, architecture, navigation, physical data model)`);
      const rowOfSvg = (svg) => { const s = String(svg).replace(/\\/g, '/'); return s.includes('/architecture/') ? 'architecture-diagrams' : s.includes('/design/') ? (/navigation/i.test(s) ? 'navigation-diagram' : 'physical-data-model') : 'diagrams'; };
      const want = facts.diagrams.inventory.filter((d) => d.row === ROW), missing = want.filter((d) => !d.exists);
      const stale = facts.diagrams.rendered.filter((d) => d.status !== 'current' && rowOfSvg(d.svg) === ROW);
      if (!want.length && !stale.length) return { missing: `no ${row} diagram required yet` };
      const kinds = (xs) => [...xs.reduce((m, d) => m.set(d.kind, (m.get(d.kind) || 0) + 1), new Map())].map(([k, n]) => `${n} ${k.toLowerCase()}`).join(', ');
      return {
        failures: [...stale.map((d) => `${d.svg} is out of date (run mde render-diagrams)`), ...missing.map((d) => ({ short: true, text: `${d.kind} of ${d.name} is not delivered (${d.file})` }))],
        detail: [want.length ? `${want.length - missing.length} of ${want.length} delivered${missing.length ? `; to do: ${kinds(missing)}` : ''}` : '', stale.length ? `${stale.length} rendered SVG${stale.length === 1 ? '' : 's'} out of date (run mde render-diagrams)` : ''].filter(Boolean).join('; '),
        count: want.length ? { have: want.length - missing.length, want: want.length, unit: 'diagrams' } : null,
      };
    },
  },

  // ---- The architecture audit ----
  {
    pattern: 'every architecture decision must be audited',
    run: (facts) => {
      const a = facts.audit;
      const ask = 'say `mde audit` to the agent (a sub-agent or a new session audits)';
      if (!a.decisions) return a.file ? { present: true, detail: 'Written audit', report: a.file } : { missing: `Not audited yet: ${ask}` };
      const detail = `${a.audited} of ${a.decisions} decisions audited${a.audited ? '' : `: not audited yet; ${ask}`}`;
      const count = { have: a.audited, want: a.decisions, unit: 'decisions audited' };
      return { failures: a.audited < a.decisions ? [{ short: true, text: detail }] : [], detail, count, report: a.file };
    },
  },

  // ---- The page set, and the guides ----
  {
    given: true,
    pattern: 'the application has a user interface',
    run: (facts) => facts.app.hasUserInterface,
  },
  {
    pattern: 'the page set must be recorded in specs/design/page-set.md',
    run: (facts) => {
      if (facts.specs.exists(`${facts.specs.root}/design/page-set.md`)) return { present: true, detail: 'recorded in specs/design/page-set.md', report: `${facts.specs.root}/design/page-set.md` };
      const old = doc(facts, `${facts.specs.root}/architecture/ui.md`);
      if (old && /page set/i.test(old.text)) return [{ short: true, text: 'recorded in specs/architecture/ui.md; it belongs in specs/design/page-set.md' }];
      return { missing: 'not recorded: no specs/design/page-set.md' };
    },
  },
  {
    // Online help shows each page's section beside the page (optional-features/behavior/online-help.md).
    pattern: 'every designed `page` must have its section in the user guide',
    run: (facts) => {
      const pages = facts.design.capabilities.flatMap((d) => Object.keys(d.json?.pages || {}));
      if (!pages.length) return { missing: 'no pages designed yet' };
      const guide = facts.app.userGuide;
      if (!guide) return { missing: 'no user guide yet (app/docs/user-guide.md)' };
      const have = pages.filter((p) => guide.anchors.includes(p));
      return { failures: pages.filter((p) => !guide.anchors.includes(p)).map((p) => ({ short: true, text: `${guide.file} has no section for the page ${p} (\`<a id="${p}"></a>\` before its heading)` })), count: { have: have.length, want: pages.length, unit: 'pages' }, report: guide.file };
    },
  },
  {
    pattern: 'every guide the application needs must be written',
    run: (facts) => {
      const want = facts.guides, have = want.filter((g) => g.exists);
      if (!want.length) return facts.app.guidesPresent.length ? { present: true, detail: facts.app.guidesPresent.join(', '), report: `${facts.app.docs}/${facts.app.guidesPresent[0]}.md` } : { missing: `No guides in ${facts.app.docs}/` };
      return { failures: want.filter((g) => !g.exists).map((g) => ({ short: true, text: `the ${g.name} is not written yet (${g.file})` })), detail: have.map((g) => g.name).join(', ') || 'no guide written yet', count: { have: have.length, want: want.length, unit: 'guides' }, report: have[0]?.file || null };
    },
  },
];
