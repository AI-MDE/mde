// The facts the Executable workflow Feature's checks read (method/features/business-requirements/
// executable-workflow.md): the requirements' executable workflows, each step of its kind, and the
// design's processes, each parsed as BPMN by the parser the engine uses (bpmn-moddle).
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const frontmatter = (text) => (text.match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
const field = (text, name) => frontmatter(text).match(new RegExp(`^${name}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
const slug = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const camel = (s) => slug(s).replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const plain = (s) => String(s).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim();

function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading}\\s*$`, 'i').test(l.trim()));
  if (start < 0) return '';
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join('\n');
}
const links = (cell) => [...cell.matchAll(/\[([^\]]*)\]\(([^)\s]+)\)/g)].map((m) => ({ text: m[1], href: m[2] }));

/** Every workflow spec: each capability's workflows/, and the older requirements/workflows/. */
export function workflowFiles(specs) {
  const requirements = path.join(specs, 'requirements');
  const capabilities = path.join(requirements, 'capabilities');
  const dirs = [path.join(requirements, 'workflows')];
  if (fs.existsSync(capabilities)) for (const c of fs.readdirSync(capabilities, { withFileTypes: true })) if (c.isDirectory()) dirs.push(path.join(capabilities, c.name, 'workflows'));
  return dirs.filter((d) => fs.existsSync(d))
    .flatMap((d) => fs.readdirSync(d).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => path.join(d, f)))
    .filter((f) => field(read(f), 'type') === 'workflow').sort();
}

/**
 * One workflow: whether it is executable, its key (its file name), its steps (each a person's, the
 * system's, or a wait), its outcomes, and the events its Trigger and steps name.
 */
export function readWorkflow(file, { entityByFile, roleId }) {
  const text = read(file);
  const dir = path.dirname(file);
  const steps = [];
  for (const line of section(text, 'Steps').split('\n').filter((l) => /^\s*\|/.test(l)).slice(2)) {
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const [stepCell = '', roleCell = '', doesCell = '', reachesCell = ''] = cells;
    const name = plain(stepCell);
    const wait = /^\*\*Waits\*\*/i.test(stepCell.trim()) || /^Waits\b/i.test(name);
    const system = /^system$/i.test(plain(roleCell));
    const roleLink = links(roleCell)[0];
    const step = { name, kind: wait ? 'wait' : system ? 'system' : 'person', reaches: plain(reachesCell) };
    if (roleLink) step.role = roleId(path.resolve(dir, roleLink.href.split('#')[0]));
    if (wait) {
      const m = name.match(/^Waits\s+for\s+(.+?)(?:,\s*at most\s+(.+))?$/i);
      step.event = m ? slug(m[1]) : null;
      step.deadline = m?.[2]?.trim() || null;
    }
    if (system) {
      const op = links(doesCell)[0];
      if (op) {
        const target = path.resolve(dir, op.href.split('#')[0]).toLowerCase();
        const operation = op.text.split(/\s+[—–-]\s+/)[1];
        step.entity = entityByFile.get(target) || null;
        step.operation = operation ? camel(operation) : null;
      }
    }
    const reports = name.match(/\breports\s+(.+)$/i);
    if (reports) step.reports = slug(reports[1]);
    steps.push(step);
  }
  const outcomes = [...section(text, 'Outcomes').matchAll(/^\s*[-*]\s+\*\*([^*]+)\*\*/gm)].map((m) => m[1].trim());
  const trigger = links(section(text, 'Trigger')).map((l) => slug(l.text));
  return { file, key: path.basename(file, '.md'), title: field(text, 'title') || path.basename(file, '.md'), executable: /^true$/i.test(field(text, 'executable') || ''), steps, outcomes, trigger };
}

/** A BPMN process, as the checks read it: its flow nodes, flows, messages, and what did not parse. */
export async function parseProcess(xml) {
  let BpmnModdle;
  try { const module = await import('bpmn-moddle'); BpmnModdle = module.BpmnModdle ?? module.default; }
  catch { return { errors: ['bpmn-moddle is not installed: the tools cannot parse BPMN (npm install in tools/)'], processes: [], nodes: [], flows: [] }; }
  const errors = [];
  let definitions;
  try {
    const { rootElement, warnings = [] } = await new BpmnModdle().fromXML(xml);
    definitions = rootElement;
    for (const w of warnings) errors.push(w.message);
  }
  catch (error) { return { errors: [`does not parse as BPMN: ${error.message}`], processes: [], nodes: [], flows: [] }; }
  const processes = (definitions.rootElements || []).filter((e) => e.$type === 'bpmn:Process');
  const nodes = [], flows = [];
  for (const p of processes) for (const e of p.flowElements || []) {
    if (e.$type === 'bpmn:SequenceFlow') { flows.push({ id: e.id, from: e.sourceRef?.id, to: e.targetRef?.id, condition: e.conditionExpression?.body ?? null }); continue; }
    const definition = (e.eventDefinitions || [])[0];
    nodes.push({
      id: e.id, type: e.$type.replace(/^bpmn:/, ''), name: e.name ?? null,
      implementation: e.implementation ?? null,
      candidateGroups: e.$attrs?.['camunda:candidateGroups'] ?? null,
      event: definition ? definition.$type.replace(/^bpmn:/, '') : null,
      message: definition?.messageRef?.name ?? null,
      timer: definition?.timeDuration?.body ?? definition?.timeCycle?.body ?? definition?.timeDate?.body ?? null,
      attachedTo: e.attachedToRef?.id ?? null,
      default: e.default?.id ?? null,
      script: e.$type === 'bpmn:ScriptTask' || JSON.stringify(e.extensionElements ?? {}).includes('script'),
    });
  }
  return { errors, processes: processes.map((p) => ({ id: p.id, executable: p.isExecutable === true })), nodes, flows };
}

/** The design's processes: each `processes` entry of a capability's design.json, its file read and parsed. */
export async function designedProcesses(designs, { specs, rel }) {
  const out = [];
  for (const d of designs) {
    for (const [key, p] of Object.entries(d.json?.processes || {})) {
      const file = path.join(specs, 'design', 'capabilities', d.capability, String(p.file || ''));
      const exists = !!p.file && fs.existsSync(file);
      out.push({ key, capability: d.capability, design: d.file, title: p.title, version: p.version, realizes: p.realizes, file: rel(file), exists, bpmn: exists ? await parseProcess(read(file)) : null });
    }
  }
  return out;
}
