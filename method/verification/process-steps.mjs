// The steps of the Executable workflow Feature's checks (features/business-requirements/
// executable-workflow.md): an executable workflow, and the BPMN process that realizes it, read from
// the facts (the tools' process-facts.mjs: each workflow's steps by kind; each process parsed).
const norm = (p) => String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
const executable = (facts) => (facts.requirements.workflows || []).filter((w) => w.executable);
const processes = (facts) => facts.design.processes || [];
const workflowOf = (facts, p) => (facts.requirements.workflows || []).find((w) => norm(w.file) === norm(p.realizes));
const subscriptions = (facts) => facts.design.capabilities.flatMap((d) => Object.entries(d.json?.subscriptions || {}).map(([id, s]) => ({ id, ...s })));
const events = (facts) => new Map(facts.design.capabilities.flatMap((d) => Object.entries(d.json?.events || {})));
const entityOps = (facts) => {
  const ops = new Map();
  for (const d of facts.design.capabilities) for (const [name, e] of Object.entries(d.json?.entities || {})) ops.set(name, new Set(Object.keys(e.operations || {})));
  return ops;
};
const groups = (n) => String(n.candidateGroups ?? '').split(',').map((g) => g.trim()).filter(Boolean);
const roleIds = (facts) => new Set([...(facts.requirements.roles || []), ...Object.keys(facts.design.authorization?.roles || {})].map((r) => r.toLowerCase()));
const parsed = (facts) => processes(facts).filter((p) => p.bpmn && !p.bpmn.errors.length);
const where = (p) => `${p.file} (${p.key})`;

export const steps = [
  { given: true, pattern: 'the application has executable workflows', run: (facts) => executable(facts).length > 0 },
  { given: true, pattern: 'the application has designed processes', run: (facts) => processes(facts).length > 0 },
  {
    pattern: 'every executable `workflow` must be realized by a designed process',
    run: (facts) => {
      const out = [];
      for (const w of executable(facts)) {
        const p = processes(facts).find((x) => norm(x.realizes) === norm(w.file));
        if (!p) { out.push(`${w.file}: executable, but no capability design's processes realizes it (processes.${w.key})`); continue; }
        if (p.key !== w.key) out.push(`${p.design}: processes.${p.key} realizes ${w.file}, so it is keyed ${w.key}`);
        if (!p.exists) out.push(`${p.design}: processes.${p.key}'s file ${p.file} does not exist`);
      }
      return out.length ? out : { detail: `${executable(facts).length} executable workflows realized` };
    },
  },
  {
    pattern: 'every designed process must deploy',
    run: (facts) => {
      const out = [];
      for (const p of processes(facts)) {
        if (!p.exists) { out.push(`${where(p)}: no file`); continue; }
        for (const e of p.bpmn.errors) out.push(`${where(p)}: ${e}`);
        const exec = p.bpmn.processes.filter((x) => x.executable);
        if (p.bpmn.processes.length !== 1 || exec.length !== 1) out.push(`${where(p)}: has ${p.bpmn.processes.length} processes, ${exec.length} executable: one, executable (isExecutable="true")`);
        if (!p.version) out.push(`${where(p)}: no version`);
      }
      return out.length ? out : { detail: `${processes(facts).length} processes parse` };
    },
  },
  {
    pattern: "every designed process must realize its workflow's steps, waits, and outcomes",
    run: (facts) => {
      const out = [];
      for (const p of parsed(facts)) {
        const w = workflowOf(facts, p);
        if (!w) { out.push(`${where(p)}: realizes ${p.realizes}, which is no workflow`); continue; }
        const nodes = p.bpmn.nodes;
        const named = (name) => nodes.filter((n) => n.name === name);
        for (const s of w.steps) {
          const [n] = named(s.name);
          if (!n) { out.push(`${where(p)}: no element named "${s.name}" (a step of ${w.file})`); continue; }
          if (s.kind === 'person') {
            if (n.type !== 'UserTask') out.push(`${where(p)}: "${s.name}" is a person's step, so a userTask, not a ${n.type}`);
            else if (s.role && !groups(n).map((g) => g.toLowerCase()).includes(s.role.toLowerCase())) out.push(`${where(p)}: "${s.name}" is for ${s.role}: camunda:candidateGroups="${s.role}"`);
          }
          if (s.kind === 'system') {
            if (n.type !== 'ServiceTask') out.push(`${where(p)}: "${s.name}" is the system's step, so a serviceTask, not a ${n.type}`);
            else if (s.entity && s.operation && n.implementation !== `${s.entity}.${s.operation}`) out.push(`${where(p)}: "${s.name}" runs ${s.entity}.${s.operation}: implementation="${s.entity}.${s.operation}", not "${n.implementation ?? ''}"`);
          }
          if (s.kind === 'wait') {
            if (!['IntermediateCatchEvent', 'ReceiveTask'].includes(n.type) || (n.type === 'IntermediateCatchEvent' && n.event !== 'MessageEventDefinition')) out.push(`${where(p)}: "${s.name}" is a wait, so a message catch event, not a ${n.type}`);
            else if (s.event && n.message !== s.event) out.push(`${where(p)}: "${s.name}" waits for ${s.event}: its message is named "${s.event}", not "${n.message ?? ''}"`);
            if (s.deadline && !nodes.some((x) => x.event === 'TimerEventDefinition')) out.push(`${where(p)}: "${s.name}" has a deadline (${s.deadline}), and the process no timer`);
          }
          if (s.reports && !nodes.some((x) => x.type === 'IntermediateThrowEvent' && x.message === s.reports)) out.push(`${where(p)}: "${s.name}" reports ${s.reports}: a throw event whose message is named "${s.reports}"`);
        }
        for (const o of w.outcomes) if (!nodes.some((n) => n.type === 'EndEvent' && n.name === o)) out.push(`${where(p)}: no end event named "${o}" (an outcome of ${w.file})`);
        const known = new Set([...w.steps.map((s) => s.name), ...w.outcomes]);
        for (const n of nodes.filter((x) => ['UserTask', 'ServiceTask'].includes(x.type) && !known.has(x.name))) out.push(`${where(p)}: "${n.name ?? n.id}" (a ${n.type}) is no step of ${w.file}`);
      }
      return out.length ? out : { detail: `${parsed(facts).length} processes realize their workflows` };
    },
  },
  {
    pattern: 'every designed process must name only declared roles, operations, and events',
    run: (facts) => {
      const out = [];
      const roles = roleIds(facts), ops = entityOps(facts), declared = events(facts);
      const caught = new Set(parsed(facts).flatMap((p) => p.bpmn.nodes.filter((n) => ['IntermediateCatchEvent', 'ReceiveTask', 'BoundaryEvent', 'StartEvent'].includes(n.type) && n.message).map((n) => n.message)));
      for (const p of parsed(facts)) for (const n of p.bpmn.nodes) {
        if (n.script) out.push(`${where(p)}: "${n.name ?? n.id}" is (or carries) a script: a process runs no scripts`);
        if (n.type === 'UserTask') for (const g of groups(n)) if (!roles.has(g.toLowerCase())) out.push(`${where(p)}: "${n.name}" is for ${g}, which is no role`);
        if (n.type === 'ServiceTask') {
          const [entity, op] = String(n.implementation ?? '').split('.');
          if (!entity || !op) out.push(`${where(p)}: "${n.name}" names no operation: implementation="<Entity>.<operation>"`);
          else if (!ops.get(entity)?.has(op)) out.push(`${where(p)}: "${n.name}" runs ${n.implementation}, which ${ops.has(entity) ? `${entity}'s design does not declare` : `is no designed entity's`}`);
        }
        if (n.message && ['IntermediateCatchEvent', 'ReceiveTask', 'BoundaryEvent'].includes(n.type) && !declared.has(n.message)) out.push(`${where(p)}: "${n.name ?? n.id}" waits for ${n.message}, which the design does not declare as an event`);
        if (n.message && ['IntermediateThrowEvent', 'EndEvent'].includes(n.type)) {
          const e = declared.get(n.message);
          if (e && !(e.on || []).includes(`process:${p.key}`)) out.push(`${where(p)}: "${n.name ?? n.id}" reports ${n.message}, whose declaration does not say on process:${p.key}`);
          if (!e && !caught.has(n.message)) out.push(`${where(p)}: "${n.name ?? n.id}" throws ${n.message}, which is no declared event and no process catches`);
        }
      }
      return out.length ? out : { detail: `${parsed(facts).length} processes name declared things` };
    },
  },
  {
    pattern: 'every designed process must be complete',
    run: (facts) => {
      const out = [];
      for (const p of parsed(facts)) {
        const { nodes, flows } = p.bpmn;
        const next = (id) => [...flows.filter((f) => f.from === id).map((f) => f.to), ...nodes.filter((n) => n.attachedTo === id).map((n) => n.id)];
        const prev = (id) => [...flows.filter((f) => f.to === id).map((f) => f.from), ...nodes.filter((n) => n.id === id && n.attachedTo).map((n) => n.attachedTo)];
        const walk = (from, step) => { const seen = new Set(from); const todo = [...from]; while (todo.length) for (const x of step(todo.pop())) if (!seen.has(x)) { seen.add(x); todo.push(x); } return seen; };
        const starts = nodes.filter((n) => n.type === 'StartEvent').map((n) => n.id);
        const ends = nodes.filter((n) => n.type === 'EndEvent').map((n) => n.id);
        if (!starts.length) out.push(`${where(p)}: no start event`);
        if (!ends.length) out.push(`${where(p)}: no end event`);
        const reached = walk(starts, next), ending = walk(ends, prev);
        for (const n of nodes) {
          if (!reached.has(n.id)) out.push(`${where(p)}: "${n.name ?? n.id}" is not reached from the start`);
          else if (!ending.has(n.id)) out.push(`${where(p)}: "${n.name ?? n.id}" leads to no end`);
          const outgoing = flows.filter((f) => f.from === n.id);
          if (n.type === 'ExclusiveGateway' && outgoing.length > 1 && !n.default && outgoing.some((f) => !f.condition)) out.push(`${where(p)}: the gateway "${n.name ?? n.id}" has ways out with no condition and no default`);
        }
      }
      return out.length ? out : { detail: `${parsed(facts).length} processes complete` };
    },
  },
  {
    pattern: "every designed process must be wired to the design's subscriptions",
    run: (facts) => {
      const out = [];
      const subs = subscriptions(facts);
      for (const p of parsed(facts)) {
        if (!subs.some((s) => s.do?.process?.start === p.key)) out.push(`${where(p)}: no subscription starts it (do: { process: { start: "${p.key}" } })`);
        if (p.bpmn.nodes.some((n) => n.type === 'UserTask') && !subs.some((s) => (s.on || []).includes('work-item-completed') && s.do?.process && !s.do.process.start && !s.do.process.message)) out.push(`${where(p)}: it has people's steps, and no subscription advances them (on work-item-completed, do: { process: {} })`);
        for (const n of p.bpmn.nodes.filter((x) => x.message && ['IntermediateCatchEvent', 'ReceiveTask', 'BoundaryEvent'].includes(x.type))) {
          if (!subs.some((s) => s.do?.process?.message === n.message)) out.push(`${where(p)}: "${n.name ?? n.id}" waits for ${n.message}, and no subscription sends it (do: { process: { message: "${n.message}", correlate } })`);
        }
      }
      return out.length ? out : { detail: `${parsed(facts).length} processes wired` };
    },
  },
];
