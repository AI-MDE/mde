// The step vocabulary of the Features' checks (feature-verification-proposal.md). A Feature's
// check is written in these steps, Gherkin-like:
//
//   ```check
//   Given the application has a database
//   Then every designed `entity` must agree with the database
//   ```
//
// Each step is defined once, here: a phrase, with {placeholders} for what varies, and what it
// means over the facts (tools: check-facts.mjs). A `given` step is a condition: when it does not
// hold, the check is not applicable. Any other step returns its failures, each a plain sentence
// naming what failed; none means it holds. A failure that is work not yet done rather than
// something wrong is `{ short: true, text }`: a check with only those is partial, not failed. A backticked word in a phrase is a Meta-model term.
//
// A step is vocabulary, not a rule: the rule is the check, written once in its Feature.

// The designed entities, use cases, and pages, with the capability that designs each.
// PostgreSQL's names for the types a design may write by their short names.
const TYPE_ALIASES = { timestampwithtimezone: 'timestamptz', timestampwithouttimezone: 'timestamp', timewithtimezone: 'timetz', integer: 'int', int4: 'int', bigint: 'int8', smallint: 'int2', boolean: 'bool', doubleprecision: 'float8', real: 'float4', varchar: 'text', character: 'char' };
// The columns a target is stored as (the runtime's src/work/Target.ts).
const TARGET_PARTS = ['kind', 'entity', 'meta', 'id', 'anchor', 'title'];
const designed = (facts, kind) => facts.design.capabilities.flatMap((d) => Object.entries(d.json?.[kind] || {}).map(([name, x]) => ({ name, x, capability: d.capability, file: d.file })));
const list = (xs) => xs.join(', ');
const sameSet = (a, b) => [...a].sort().join() === [...b].sort().join();

// What "designed" means for each requirement concept, both ways: what the requirements declare
// that the design lacks, and what the design holds that the requirements do not declare.
const DESIGNED = {
  entity: (facts) => {
    const out = [];
    const where = new Map(designed(facts, 'entities').map((e) => [e.name, e]));
    for (const e of facts.requirements.entities.values()) {
      const d = where.get(e.name);
      if (!d) out.push(`${e.name} is not designed`);
      else if (d.capability !== e.capability) out.push(`${e.name} is designed in ${d.capability}, not in its capability ${e.capability}`);
    }
    // A concept a Feature contributes is checked against the Feature (`every concept a capability's Features contribute …`).
    for (const d of where.values()) if (!d.x.provider && !facts.requirements.entities.has(d.name)) out.push(`${d.name} is designed in ${d.capability}, but the requirements declare no such entity`);
    return out;
  },
  attribute: (facts) => designed(facts, 'entities').flatMap(({ name, x }) => {
    const req = facts.requirements.entities.get(name);
    if (!req) return [];
    const got = Object.keys(x.attributes || {});
    return [...req.attributes.filter((a) => !got.includes(a)).map((a) => `${name}.${a} is not designed`),
      ...got.filter((a) => !req.attributes.includes(a)).map((a) => `${name}.${a} is designed, but ${name} declares no such attribute`)];
  }),
  relationship: (facts) => designed(facts, 'entities').flatMap(({ name, x }) => {
    const req = facts.requirements.entities.get(name);
    if (!req) return [];
    const got = x.relationships || {};
    const out = [];
    for (const r of req.relationships) {
      if (!got[r.name]) out.push(`${name}.${r.name} (to ${r.references}) is not designed`);
      else if (got[r.name].references !== r.references) out.push(`${name}.${r.name} references ${got[r.name].references}, not ${r.references}`);
    }
    for (const n of Object.keys(got)) if (!req.relationships.some((r) => r.name === n)) out.push(`${name}.${n} is designed, but ${name} declares no such to-one relationship`);
    return out;
  }),
  operation: (facts) => designed(facts, 'entities').flatMap(({ name, x }) => {
    const req = facts.requirements.entities.get(name);
    if (!req) return [];
    const got = Object.keys(x.operations || {});
    return [...req.operations.filter((o) => !got.includes(o)).map((o) => `${name}.${o} is not designed`),
      ...got.filter((o) => !req.operations.includes(o)).map((o) => `${name}.${o} is designed, but ${name} declares no such operation`)];
  }),
  'use-case': (facts) => {
    const where = new Map(designed(facts, 'useCases').map((u) => [u.name, u]));
    const out = [];
    for (const u of facts.requirements.useCases) {
      const d = where.get(u.id);
      if (!d) out.push(`the use case ${u.id} is not designed`);
      else if (d.capability !== u.capability) out.push(`the use case ${u.id} is designed in ${d.capability}, not in its capability ${u.capability}`);
    }
    for (const d of where.values()) if (!facts.requirements.useCases.some((u) => u.id === d.name)) out.push(`the use case ${d.name} is designed, but the requirements have no such use case`);
    return out;
  },
  // A rule is designed once in the application, in one capability's `rules`.
  rule: (facts) => {
    const out = [];
    const all = designed(facts, 'rules');
    for (const r of facts.rules) {
      const at = all.filter((d) => d.name === r.id);
      if (!at.length) out.push(`the rule ${r.id} is not designed`);
      else if (at.length > 1) out.push(`the rule ${r.id} is designed in ${list(at.map((d) => d.capability))}, not once`);
    }
    for (const d of all) if (!facts.rules.some((r) => r.id === d.name)) out.push(`the rule ${d.name} is designed in ${d.capability}, but the requirements have no such rule`);
    return out;
  },
};

/**
 * The concepts each capability's Features contribute (metamodel/shared/feature.md, A Feature that
 * contributes concepts): [{ concept, feature, capability, definition, where }], with those of the
 * Features they use (work-items brings comments' Comment).
 */
function contributedConcepts(facts) {
  const defs = facts.features.contributing || {};
  const out = [];
  for (const a of facts.features.uses.filter((u) => u.kind === 'capability' && u.in === 'requirements' && defs[u.id])) {
    const seen = new Set();
    const bring = (id) => {
      if (seen.has(id) || !defs[id]) return;
      seen.add(id);
      for (const concept of defs[id].contributes) if (!out.some((o) => o.concept === concept && o.capability === a.capability)) out.push({ concept, feature: id, capability: a.capability, definition: defs[id].concepts[concept] || { attributes: {}, operations: [] }, where: a.where });
      for (const u of defs[id].uses) bring(u);
    };
    bring(a.id);
  }
  return out;
}

import { steps as specs } from './specs-steps.mjs';
import { steps as runs } from './run-steps.mjs';

const own = [
  {
    given: true,
    pattern: 'the application has a database',
    run: (facts) => Boolean(facts.db),
  },
  {
    pattern: 'every `capability-design` must be valid against its schema',
    run: (facts) => {
      if (!facts.design.schema) return ['the Method has no capability-design.schema.json'];
      return facts.design.capabilities.flatMap((d) => (d.json ? facts.validateJson(d.json, facts.design.schema).map((p) => `${d.file}${p}`) : [`${d.file} is not valid JSON`]));
    },
  },
  {
    pattern: 'every `{concept}` of the requirements must be designed, and nothing else',
    run: (facts, concept) => {
      const check = DESIGNED[concept];
      if (!check) throw new Error(`"${concept}" is not a concept this step knows (${list(Object.keys(DESIGNED))})`);
      return check(facts);
    },
  },
  {
    pattern: 'every concept a capability\'s Features contribute must be designed in it, as the Feature defines it',
    run: (facts) => {
      const out = [];
      const expected = contributedConcepts(facts);
      const all = designed(facts, 'entities');
      const version = facts.method.version;
      for (const c of expected) {
        const d = all.find((e) => e.name === c.concept);
        if (facts.requirements.entities.has(c.concept)) out.push(`${c.concept}: ${c.capability} applies \`${c.feature}\`, which contributes ${c.concept}, and the requirements declare an entity of that name too: rename one (the requirement may give the Feature's a prefix)`);
        if (!d) { out.push(`${c.concept} (from \`${c.feature}\`, applied in ${c.where}) is not designed`); continue; }
        if (d.capability !== c.capability) out.push(`${c.concept} is designed in ${d.capability}, not in ${c.capability}, which applies \`${c.feature}\``);
        if (d.x.provider?.feature !== c.feature) { out.push(`${d.file}: ${c.concept} is \`${c.feature}\`'s, but its provider is ${d.x.provider?.feature ? `\`${d.x.provider.feature}\`` : 'not given'}`); continue; }
        if (version && d.x.provider.version !== version) out.push({ short: true, text: `${d.file}: ${c.concept} was compiled from \`${c.feature}\` at ${d.x.provider.version}, and the Method is at ${version}: regenerate it` });
        const got = { ...(d.x.attributes || {}), ...(d.x.relationships || {}) };
        for (const [a, spec] of Object.entries(c.definition.attributes)) {
          if (!got[a]) { out.push(`${c.concept}.${a} (from \`${c.feature}\`) is not designed`); continue; }
          if (spec.type === 'target' && d.x.attributes?.[a] && d.x.attributes[a].businessType !== 'target') out.push(`${c.concept}.${a} is a target, designed as ${d.x.attributes[a].businessType}`);
        }
        const extended = new Set((facts.features.extensions || []).filter((x) => x.capability === c.capability && x.concept === c.concept).flatMap((x) => x.attributes));
        for (const a of Object.keys(d.x.attributes || {})) if (!c.definition.attributes[a] && !extended.has(a)) out.push(`${c.concept}.${a} is designed, but neither \`${c.feature}\` nor ${c.capability}'s \`### Extends ${c.concept}\` declares it`);
        for (const o of c.definition.operations) if (!d.x.operations?.[o]) out.push(`${c.concept}.${o} (from \`${c.feature}\`) is not designed`);
        for (const e of facts.features.contributing[c.feature]?.events || []) {
          if (!e.text.includes(`on ${c.concept}.`)) continue;
          const events = facts.design.capabilities.find((x) => x.capability === c.capability)?.json?.events || {};
          if (!events[e.id]) out.push(`${c.capability}: the event ${e.id} (from \`${c.feature}\`) is not in its design's events`);
        }
      }
      for (const d of all.filter((e) => e.x.provider)) {
        if (!expected.some((c) => c.concept === d.name && c.capability === d.capability)) out.push(`${d.file}: ${d.name} is provided by \`${d.x.provider.feature}\`, which ${d.capability} does not apply (nor a Feature it applies uses)`);
      }
      return out;
    },
  },
  {
    pattern: 'every `realizes` must point to an existing requirement',
    run: (facts) => {
      const out = [];
      for (const d of facts.design.capabilities) {
        const j = d.json || {};
        const all = [['the capability', j.realizes], ...['entities', 'rules', 'useCases'].flatMap((k) => Object.entries(j[k] || {}).map(([n, x]) => [n, x.realizes]))];
        for (const [what, r] of all) if (!r || !facts.exists(r)) out.push(`${d.file}: ${what} realizes ${r || 'nothing'}, which does not exist`);
        for (const [id, p] of Object.entries(j.pages || {})) {
          const anchor = String(p.realizes || '').split('#')[1];
          if (anchor !== id || !facts.design.pageSet.includes(anchor)) out.push(`${d.file}: the page ${id} realizes ${p.realizes || 'nothing'}, not its own page-set entry`);
        }
        const rules = new Set(designed(facts, 'rules').map((r) => r.name));
        for (const [name, e] of Object.entries(j.entities || {})) for (const [op, o] of Object.entries(e.operations || {})) for (const en of o.enforces || []) if (!rules.has(en.rule)) out.push(`${d.file}: ${name}.${op} enforces ${en.rule}, which is not a designed rule`);
      }
      return out;
    },
  },
  {
    pattern: 'every designed `attribute` must carry its requirement\'s business type and values',
    run: (facts) => designed(facts, 'entities').flatMap(({ name, x }) => {
      const req = facts.requirements.entities.get(name);
      if (!req) return [];
      return Object.entries(x.attributes || {}).flatMap(([a, d]) => {
        const want = req.types?.[a];
        if (!want?.type) return [];   // not declared, or a reference: the design-complete check says so
        if (d.businessType !== want.type) return [`${name}.${a} is designed as ${d.businessType || 'no business type'}, but its requirement's Type is ${want.type}`];
        if (want.type === 'enum' && want.values.length && (d.values || []).join() !== want.values.join()) return [`${name}.${a} has the values ${list(d.values || [])}, but its requirement's are ${list(want.values)}`];
        return [];
      });
    }),
  },
  {
    pattern: 'every designed `rule` must carry its requirement\'s name, and be evaluated on a designed entity',
    run: (facts) => {
      const entities = new Set(designed(facts, 'entities').map((e) => e.name));
      return designed(facts, 'rules').flatMap(({ name, x, file }) => {
        const req = facts.rules.find((r) => r.id === name);
        const out = [];
        if (req && x.title !== req.name) out.push(`${file}: the rule ${name} is titled "${x.title || ''}", but its requirement names it "${req.name}"`);
        if (!entities.has(x.entity)) out.push(`${file}: the rule ${name} is evaluated on ${x.entity || 'no entity'}, which is not a designed entity`);
        return out;
      });
    },
  },
  {
    pattern: 'every `entity` must realize its `display-label` as its `label`',
    run: (facts) => designed(facts, 'entities').flatMap(({ name, x }) => {
      const req = facts.requirements.entities.get(name);
      if (!req) return [];
      if (!req.label.length) return [`${name} has no Display label in its requirement`];
      return (x.label || []).join(' ') === req.label.join(' ') ? [] : [`${name} is labelled ${list(x.label || [])}, but its Display label is ${list(req.label)}`];
    }),
  },
  {
    pattern: 'every `entity` must realize its states and transitions as its `states`',
    run: (facts) => designed(facts, 'entities').flatMap(({ name, x }) => {
      const req = facts.requirements.entities.get(name);
      if (!req) return [];
      if (!req.states) return x.states ? [`${name} is designed with states, but its requirement declares none`] : [];
      if (!x.states) return [`${name} declares states, but its design has none`];
      const out = [];
      if (!sameSet(x.states.values, req.states.values)) out.push(`${name}'s designed states (${list(x.states.values)}) are not its requirement's (${list(req.states.values)})`);
      const key = (t) => `${t.from}→${t.to}:${t.operation}`;
      if (!sameSet(x.states.transitions.map(key), req.states.transitions.map(key))) out.push(`${name}'s designed transitions are not its requirement's`);
      return out;
    }),
  },
  {
    pattern: 'every designed `use-case` must have the actors and invoked operations of its requirement',
    run: (facts) => designed(facts, 'useCases').flatMap(({ name, x }) => {
      const req = facts.requirements.useCases.find((u) => u.id === name);
      if (!req) return [];
      const out = [];
      if (!sameSet(x.actors || [], req.actors)) out.push(`${name}: actors ${list(x.actors || [])}, but the use case names ${list(req.actors)}`);
      if (!sameSet(x.operations || [], req.operations)) out.push(`${name}: operations ${list(x.operations || [])}, but the use case invokes ${list(req.operations)}`);
      return out;
    }),
  },
  {
    pattern: 'the `authorization` must be the one the use cases derive',
    run: (facts) => {
      // The grants only: the roles' titles and descriptions are compiled from the Roles, not derived.
      const strip = (a) => JSON.stringify(Object.fromEntries(Object.entries(a || {}).filter(([k]) => k !== '$comment' && k !== 'roles')));
      if (!facts.requirements.useCases.length) return [];   // no use case, so nothing to derive
      if (!facts.design.authorization) return ['there is no specs/design/authorization.json; run `mde authorization`'];
      return strip(facts.design.authorization) === strip(facts.design.derivedAuthorization) ? [] : ['specs/design/authorization.json is not the one the use cases derive; run `mde authorization`'];
    },
  },
  {
    pattern: 'every `page` of the page set must be designed in exactly one capability',
    run: (facts) => {
      const where = new Map();
      for (const p of designed(facts, 'pages')) where.set(p.name, [...(where.get(p.name) || []), p.capability]);
      return [...facts.design.pageSet.filter((a) => !where.has(a)).map((a) => `the page ${a} is designed in no capability`),
        ...[...where].filter(([, caps]) => caps.length > 1).map(([a, caps]) => `the page ${a} is designed in ${list(caps)}`),
        ...[...where.keys()].filter((a) => !facts.design.pageSet.includes(a)).map((a) => `the page ${a} is designed, but the page set has no such page`)];
    },
  },
  {
    pattern: 'every designed `page` must name only existing roles, fields, and actions',
    run: (facts) => designed(facts, 'pages').flatMap(({ name, x }) => {
      const out = [];
      for (const r of x.roles || []) if (!facts.requirements.roles.includes(r)) out.push(`the page ${name} names the role ${r}, which the requirements do not declare`);
      // An entity of the requirements, or a concept a capability's Features contribute (a work item).
      const known = (e) => facts.requirements.entities.get(e) || facts.requirements.concepts?.get(e);
      const entity = x.entity && known(x.entity);
      if (x.entity && !entity) out.push(`the page ${name} is for ${x.entity}, which is not an entity`);
      if (entity) for (const f of x.fields || []) if (!entity.attributes.includes(f) && !entity.relationships.some((r) => r.name === f)) out.push(`the page ${name} shows ${f}, which ${x.entity} does not have`);
      for (const a of x.actions || []) {
        const [e, op] = a.split('.');
        if (!known(e)?.operations.includes(op)) out.push(`the page ${name} offers ${a}, which is not an operation`);
      }
      return out;
    }),
  },
  {
    // A use case whose operation no page offers cannot be carried out by its actors: the change is
    // granted to them, but nothing lets them make it. Reads are what its pages show.
    pattern: 'every operation a designed `use-case` changes data with must be an action of one of its pages',
    run: (facts) => {
      const pages = new Map(designed(facts, 'pages').map((p) => [p.name, p.x]));
      return designed(facts, 'useCases').flatMap(({ name, x }) => {
        const offered = new Set((x.pages || []).flatMap((p) => pages.get(p)?.actions || []));
        const missing = (x.operations || []).filter((op) => !/\.(read|get|list)$/.test(op) && !offered.has(op));
        return missing.length ? [`the use case ${name} changes data with ${list(missing)}, but none of its pages (${list(x.pages || []) || 'none'}) offers ${missing.length === 1 ? 'it' : 'them'}`] : [];
      });
    },
  },
  // ---- The design against its catalog (Design in Features) ----
  {
    pattern: 'the design catalog must exist when capability designs do, and use no retired form',
    run: (facts) => {
      const { catalog, applied } = facts.design;
      if (!catalog) return applied.length ? ['capability designs exist, but no design catalog (specs/design/catalog.json) defines their Features'] : [];
      if (catalog.$error) return [`specs/design/catalog.json is not valid JSON: ${catalog.$error}`];
      return [...catalog.retired.map((p) => `catalog.json: ${p}; run \`mde migrate-features\``),
        ...applied.flatMap((d) => [...(d.error ? [`${d.file} is not valid JSON: ${d.error}`] : []), ...d.retired.map((p) => `${d.file}: ${p}; run \`mde migrate-features\``)])];
    },
  },
  {
    pattern: 'every Feature of the design catalog must say what it means, how it is realized, and what it applies to',
    run: (facts) => Object.entries(facts.design.catalog?.terms || {}).filter(([, t]) => t?.source !== 'vocabulary').flatMap(([id, t]) => {
      const kinds = [].concat(t?.appliesTo ?? []);
      return [
        ...(!kinds.length || kinds.some((k) => !['app', 'capability', 'entity', 'attribute', 'operation', 'relationship', 'application', 'relation'].includes(k)) ? [`catalog.json: \`${id}\` applies to \`${t?.appliesTo}\`, not to an application, capability, entity, attribute, operation, or relationship`] : []),
        ...(!t?.means?.trim() ? [`catalog.json: \`${id}\` does not say what it means`] : []),
        ...(!t?.realization?.trim() ? [`catalog.json: \`${id}\` does not say how the application realizes it`] : []),
      ];
    }),
  },
  {
    pattern: 'every default of the design catalog must be a Feature of the catalog that applies to its kind, and none to every operation',
    run: (facts) => {
      const c = facts.design.catalog;
      if (!c?.terms) return [];
      const out = (c.defaults.operation || []).length ? [`catalog.json: operation defaults (${list(c.defaults.operation.map((id) => `\`${id}\``))}) are not kept: what every operation does the same way is the architecture's, stated once`] : [];
      for (const [kind, ids] of Object.entries(c.defaults)) for (const id of ids || []) {
        if (!c.terms[id]) out.push(`catalog.json: the ${kind} default \`${id}\` is not a Feature of the catalog`);
        else if (!facts.appliesTo(c.terms[id], kind)) out.push(`catalog.json: the ${kind} default \`${id}\` applies to ${c.terms[id].appliesTo}`);
      }
      return out;
    },
  },
  {
    pattern: 'every `capability-design` must name the capability of its folder',
    run: (facts) => facts.design.applied.filter((d) => !d.error && d.capability !== d.folder).map((d) => `${d.file} names capability \`${d.capability}\`, but it is in \`${d.folder}\``),
  },
  {
    pattern: 'every Feature and design word a capability design applies must exist, apply where it is applied, and take only its options',
    run: (facts) => {
      const terms = facts.design.catalog?.terms;
      if (!terms) return [];
      const out = [];
      const check = (where, applied, kind) => {
        for (const [id, options] of Object.entries(applied || {})) {
          if (id === 'guard') { out.push(`${where}: \`guard\` is retired: a business rule is stated in the requirements, with its entity, and enforced where the operation's \`enforces\` says; remove it`); continue; }
          const t = terms[id];
          if (!t) { out.push(`${where}: \`${id}\` is neither a Feature of the design catalog nor a word of the design vocabulary`); continue; }
          if (!facts.appliesTo(t, kind)) out.push(`${where}: \`${id}\` applies to ${t.appliesTo}, not ${kind}`);
          for (const opt of Object.keys(options && typeof options === 'object' && !Array.isArray(options) ? options : {})) if (!Object.hasOwn(t.options || {}, opt)) out.push(`${where}: \`${id}\` has no option \`${opt}\``);
        }
      };
      for (const d of facts.design.applied) for (const [name, e] of Object.entries(d.entities)) {
        check(`${d.file} · ${name}`, e.features, 'entity');
        for (const [op, a] of Object.entries(e.operations)) check(`${d.file} · ${name}.${op}`, a, 'operation');
      }
      return out;
    },
  },
  {
    pattern: 'every designed `operation` must delegate only to real operations, and every column a design names must store an attribute',
    run: (facts) => facts.design.applied.flatMap((d) => Object.entries(d.entities).flatMap(([name, e]) => [
      ...Object.entries(e.operations).flatMap(([op, a]) => {
        const to = a?.delegates?.to;
        if (!to) return [];
        const [target, targetOp] = String(to).split('.');
        const t = facts.requirements.entities.get(target);
        return !t ? [`${d.file} · ${name}.${op}: delegates to \`${to}\`, but \`${target}\` is not an entity`] : !t.operations.includes(targetOp) ? [`${d.file} · ${name}.${op}: delegates to \`${to}\`, but \`${target}\` has no operation \`${targetOp}\``] : [];
      }),
      ...e.storageColumns.filter((a) => !facts.requirements.entities.get(name)?.attributes.includes(a)).map((a) => `${d.file} · ${name}: storage names a column for \`${a}\`, which is not an attribute`),
    ])),
  },

  // ---- Use cases (Use case) ----
  {
    pattern: 'every `use-case` must name an actor and invoke more than one operation, each one its entity declares',
    run: (facts) => facts.requirements.useCases.flatMap((u) => {
      const out = u.problems.map((p) => `${u.title}: ${p}`);
      if (!u.actors.length) out.push(`${u.title} names no actor, so it grants nothing`);
      for (const ref of u.operations) {
        const [e, op] = ref.split('.');
        if (op !== 'read' && !(facts.requirements.entities.get(e) || facts.requirements.concepts?.get(e))?.operations.includes(op)) out.push(`${u.title} invokes \`${ref}\`, which \`${e}\` does not declare`);
      }
      const distinct = new Set(u.operations);
      if (distinct.size < 2) out.push(distinct.size ? `${u.title} is a single operation (\`${[...distinct][0]}\`): make it an operation another use case invokes, or give it the steps that make it a use case` : `${u.title} invokes no entity operation`);
      return out;
    }),
  },

  // ---- Optional Features: applied, realized, and proven on each object (Optional Feature realization) ----
  {
    given: true,
    pattern: 'the application has a backend',
    run: (facts) => facts.app.hasBackend,
  },
  {
    pattern: 'every applied Feature must be an optional Feature of the Method or one the catalog defines, by its current name',
    run: (facts) => facts.features.uses.flatMap((a) => [
      ...(!a.definition ? [`${a.object} · ${a.where}: \`${a.name}\` is neither an optional Feature of the Method nor a Feature the application's catalog defines`] : []),
      ...(a.in === 'requirements' && a.name !== a.id ? [`${a.object} · ${a.where}: \`${a.name}\` is a former name of \`${a.id}\`; run \`mde migrate-features\``] : []),
    ]),
  },
  {
    pattern: 'every applied Feature must apply to what it is applied to, and be applied where it may be',
    run: (facts) => {
      const uses = facts.features.uses.filter((a) => a.definition);
      const out = [];
      for (const a of uses) {
        const d = a.definition, where = `${a.object} · ${a.where}`;
        if (a.in === 'requirements' && d.source === 'method' && !d.scope.includes(a.kind)) out.push(`${where}: \`${a.id}\` does not apply to ${a.kind === 'app' ? 'the application' : `a ${a.kind}`} (it applies to ${list(d.scope)})`);
        if (a.in === 'requirements' && !d.appliedIn.includes('requirements')) out.push(`${where}: \`${a.id}\` is a design choice, not a business need: apply it in the design, not the requirements`);
        if (a.in === 'design' && !d.appliedIn.includes('design') && !uses.some((o) => o.id === a.id && o.in === 'requirements' && (o.object === a.object || o.object === a.entity))) out.push(`${where}: \`${a.id}\` is a business need the requirements never asked for: apply it in the requirements, or leave it out`);
      }
      return [...new Set(out)];
    },
  },
  {
    pattern: 'every Feature the requirements apply to an entity must be realized by its capability design or a catalog default',
    run: (facts) => facts.features.uses.filter((a) => a.definition && a.in === 'requirements' && a.kind === 'entity').flatMap((a) => {
      const d = facts.design.applied.find((x) => Object.hasOwn(x.entities, a.entity));
      if (!facts.design.catalog?.terms || !d) return [];
      const realized = Object.hasOwn(d.entities[a.entity].features, a.id) || (facts.design.catalog.defaults.entity || []).includes(a.id);
      return realized ? [] : [`${a.object} · ${a.where}: \`${a.id}\` is applied in the requirements but not realized by the capability design or a catalog default`];
    }),
  },
  {
    pattern: 'the requirements and the tests must use no retired form of a Feature',
    run: (facts) => {
      const out = [];
      for (const doc of facts.requirements.documents) {
        if (doc.headings.includes('Aspects')) out.push(`${doc.file}: the retired \`## Aspects\` section is not read: write \`## Features\`; run \`mde migrate-features\``);
        if (doc.attributeColumns.includes('Aspects')) out.push(`${doc.file}: the retired Aspects column of the attribute table is not read: name it Features; run \`mde migrate-features\``);
      }
      const retired = facts.tests.scenarios.filter((x) => facts.retiredTags(x.tags).length);
      if (retired.length) out.push(`${retired.length} scenario${retired.length === 1 ? ' carries' : 's carry'} retired tags (\`@term:\`, \`@check:\`), which prove nothing; run \`mde migrate-features\``);
      return out;
    },
  },
  {
    pattern: 'every promise of every applied Feature must be proven by a passing scenario',
    run: (facts) => {
      const { slug } = facts.features;
      // Each Feature is implemented once (engineering-for-reuse), so each of its promises is proven
      // once, by a passing scenario on any object that applies it: the shared implementation is what
      // is proven, and one object's proof stands for the others.
      const byFeature = new Map();
      for (const a of facts.features.uses.filter((x) => x.definition)) {
        if (!byFeature.has(a.id)) byFeature.set(a.id, { definition: a.definition, uses: [] });
        byFeature.get(a.id).uses.push(a);
      }
      const out = [];
      for (const [id, { definition, uses }] of byFeature) {
        const onSome = (x) => uses.some((a) => !a.entity || (a.kind === 'operation' ? x.operations.includes(`${slug(a.entity)}.${slug(a.operation)}`) : x.operations.some((o) => o.startsWith(`${slug(a.entity)}.`))));
        const tagged = facts.tests.scenarios.filter((x) => facts.proves(x.tags, id).feature && onSome(x));
        const objects = [...new Set(uses.map((a) => a.object))].sort();
        const where = objects.length === 1 ? `on ${objects[0]}` : `(on any of ${objects.join(', ')})`;
        const promises = definition.promises.length ? definition.promises : [{ id: null, text: 'the Feature is exercised' }];
        for (const p of promises) {
          const proving = tagged.filter((x) => (p.id ? facts.proves(x.tags, id).promises.has(p.id) : true));
          const label = `\`${id}\` ${where}: ${p.id ? `\`${p.id}\` ` : ''}`;
          if (!proving.length) out.push({ short: true, text: `${label}is proven by no scenario yet` });
          else if (!proving.some((x) => x.status === 'passed')) {
            if (proving.some((x) => x.status !== 'passed' && x.status !== 'not-run')) out.push(`${label}fails in ${list(proving.filter((x) => x.status !== 'passed').map((x) => `${x.file}:${x.line}`))}`);
            else out.push({ short: true, text: `${label}was not run` });
          } else if (proving.some((x) => x.status !== 'passed' && x.status !== 'not-run')) out.push(`${label}fails in ${list(proving.filter((x) => x.status !== 'passed' && x.status !== 'not-run').map((x) => `${x.file}:${x.line}`))}`);
        }
      }
      return out;
    },
  },

  {
    pattern: 'every designed `entity` must agree with the database',
    run: (facts) => designed(facts, 'entities').flatMap(({ name, x }) => {
      const table = facts.db.tables.get(x.storage?.table);
      if (!table) return [`${name}: the database has no table ${x.storage?.table}`];
      const out = [];
      const want = new Map();
      for (const [a, c] of Object.entries(x.attributes || {})) {
        // A target (what a contributed concept is about) is its parts' columns: `<column>_kind`, `_entity`, `_meta`, `_id`, `_anchor`, `_title`.
        if (c.businessType === 'target') { TARGET_PARTS.forEach((part) => want.set(`${c.column}_${part}`, { type: 'text', nullable: part === 'kind' || part === 'id' ? c.nullable : true, of: `${a}.${part}` })); continue; }
        want.set(c.column, { ...c, of: a });
      }
      // A reference has the type of the key it refers to: a uuid, or a list entry's text code.
      const keyType = (entity) => Object.values(designed(facts, 'entities').find((e) => e.name === entity)?.x.attributes || {}).find((c) => c.key === 'primary')?.type || 'uuid';
      for (const [r, c] of Object.entries(x.relationships || {})) want.set(c.column, { type: keyType(c.references), nullable: c.nullable, of: r, references: c.references });
      // A column a Feature adds (`extra`): its type is the design's; whether it may be empty is the Feature's realization.
      for (const [col, c] of Object.entries(x.extra || {})) want.set(col, { type: c.type, of: col });
      for (const [col, w] of want) {
        const got = table.columns.get(col);
        if (!got) { out.push(`${name}: ${x.storage.table} has no column ${col} (${w.of})`); continue; }
        const norm = (t) => { const n = String(t).toLowerCase().replace('character varying', 'text').replace(/\s+/g, ''); return TYPE_ALIASES[n] || n; };
        if (w.type && norm(got.type) !== norm(w.type)) out.push(`${name}: ${x.storage.table}.${col} is ${got.type}, designed as ${w.type}`);
        if (w.nullable !== undefined && got.nullable !== w.nullable) out.push(`${name}: ${x.storage.table}.${col} is ${got.nullable ? '' : 'not '}nullable, designed ${w.nullable ? '' : 'not '}nullable`);
        if (w.key === 'primary' && !table.primaryKey.includes(col)) out.push(`${name}: ${x.storage.table}.${col} is not the primary key`);
        if (w.references) {
          const refTable = designed(facts, 'entities').find((e) => e.name === w.references)?.x.storage?.table;
          if (!table.foreignKeys.some((k) => k.column === col && k.references === refTable)) out.push(`${name}: ${x.storage.table}.${col} has no foreign key to ${refTable}`);
        }
      }
      for (const col of table.columns.keys()) if (!want.has(col)) out.push(`${name}: ${x.storage.table}.${col} is in the database, but not in the design`);
      return out;
    }),
  },
];

export const steps = [...own, ...specs, ...runs];
