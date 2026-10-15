// Reads a Use Case spec written the Method's way (method/metamodel/requirements/use-case.md,
// Markdown with frontmatter `type: use-case`) for the Workbench's walkthrough: its prose is shown
// as written, and its Invoked Entity Operations become the operations the user runs against live
// data. Its Flow is prose, so it is not executed: such a use case has no `steps`, and
// `walkthrough: true` says so.
//
//   ## Invoked Entity Operations   `- [Assignment](../entities/assignment.md) — Create, End`
//                                  (operations separated by "," or "/"; a parenthesis is a note)
//
// Written as an enhanced use case (method/features/business-requirements/enhanced-use-case.md),
// each numbered Flow step lists the operations it runs, in that same line form, indented under it;
// `**Waits** …` begins a step that pauses; Outcome names each ending (`- **Assigned** — …`);
// an alternative names the step it branches from and where it ends
// (`- **At 3, the allocation would exceed 100%** — … → back to 3, or **Refused**.`); and Related
// Use Cases may name the one before it (`- Preceded by [X](x.md), outcome **Prepared**.`). Both forms
// are read: `operations` is the steps' operations and the written list together.
import path from "node:path";

const clean = (s: string) => s.replace(/`|\*\*/g, "").trim();
const unlink = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

function section(text: string, ...headings: string[]): string | null {
  const lines = text.split("\n"), wanted = headings.map((h) => `## ${h}`.toLowerCase());
  const start = lines.findIndex((l) => wanted.includes(l.trim().toLowerCase()));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join("\n").trim();
}
// List items (bulleted or numbered), with links reduced to their text.
const items = (text: string | null) => (text || "").split("\n").filter((l) => /^\s*([-*]|\d+\.)\s+/.test(l))
  .map((l) => clean(unlink(l.replace(/^\s*([-*]|\d+\.)\s+/, ""))));
const prose = (text: string | null) => clean(unlink(text || "").replace(/\s*\n\s*/g, " "));

// A section written as a paragraph, not a list, is one item: its prose.
const itemsOrProse = (text: string | null) => { const list = items(text); return list.length || !text?.trim() ? list : [prose(text)]; };

type Operation = { entity: string; entityFile: string; operation: string; note?: string };
const OPERATION_LINE = /^\s*[-*]\s+\[([^\]]+)\]\(([^)]*)\)\s*(?:—|–|-|:)\s*(.+)$/;
// One `- [Entity](entity.md) — Create, Approve (note)` line: its operations, one each.
function operationsOf(m: RegExpMatchArray): Operation[] {
  const entityFile = path.basename(m[2].split("#")[0], ".md");
  const out: Operation[] = [];
  for (const part of m[3].split(/,|\//)) {
    const note = part.match(/\(([^)]*)\)/)?.[1]?.trim();
    const operation = clean(part.replace(/\([^)]*\)/g, "").replace(/[.;]+$/, ""));
    if (operation) out.push({ entity: clean(m[1]), entityFile, operation, ...(note ? { note } : {}) });
  }
  return out;
}

export type FlowStep = { n: number; text: string; wait: boolean; operations: Operation[] };
// The numbered steps of the Flow, each with the operation lines indented under it, and any
// indented prose continuing it.
function flowSteps(text: string | null): FlowStep[] {
  const steps: FlowStep[] = [];
  for (const line of (text || "").split("\n")) {
    const step = line.match(/^\s{0,3}(\d+)\.\s+(.+)$/);
    if (step) { steps.push({ n: Number(step[1]), text: clean(unlink(step[2])), wait: /^\*\*waits?\b/i.test(step[2].trim()), operations: [] }); continue; }
    const last = steps[steps.length - 1];
    if (!last || !/^\s+\S/.test(line)) continue;
    const op = line.match(OPERATION_LINE);
    if (op) last.operations.push(...operationsOf(op));
    else if (!/^\s*[-*]\s/.test(line)) last.text += ` ${clean(unlink(line))}`;
  }
  return steps;
}

// `- **Assigned** — the commitment exists …`: each named ending.
const outcomesOf = (text: string | null) => (text || "").split("\n")
  .map((l) => l.match(/^\s*[-*]\s+\*\*([^*]+)\*\*\s*(?:—|–|-|:)?\s*(.*)$/))
  .filter(Boolean).map((m) => ({ name: m![1].trim(), text: clean(unlink(m![2])) }));

export type Branch = { at: number | null; condition: string; text: string; to: { step?: number; outcome?: string }[] };
// `- **At 3, <condition>** — <what happens> → back to 3, or **Refused**.` (or `At any step`).
function branchesOf(text: string | null): Branch[] {
  const out: Branch[] = [];
  for (const line of (text || "").split("\n")) {
    const m = line.match(/^\s*[-*]\s+\*\*At (any step|\d+),?\s*([^*]*)\*\*\s*(.*)$/i);
    if (!m) continue;
    const [what, where = ""] = m[3].replace(/^(?:—|–|-|:)\s*/, "").split(/→|->/);
    const to = [
      ...[...where.matchAll(/\bstep\s*(\d+)|back to (\d+)/gi)].map((s) => ({ step: Number(s[1] || s[2]) })),
      ...[...where.matchAll(/\*\*([^*]+)\*\*/g)].map((o) => ({ outcome: o[1].trim() })),
    ];
    out.push({ at: /any/i.test(m[1]) ? null : Number(m[1]), condition: clean(m[2]).replace(/[,.]$/, ""), text: clean(unlink(what || "")).replace(/[,.]$/, ""), to });
  }
  return out;
}

// `- Preceded by [Prepare client project](prepare-client-project.md), outcome **Prepared**.`
function precededBy(text: string | null) {
  const out: { useCase: string; file: string; outcome?: string }[] = [];
  for (const m of (text || "").matchAll(/Preceded by \[([^\]]+)\]\(([^)]*)\)(?:[^*\n]*\*\*([^*]+)\*\*)?/gi)) {
    out.push({ useCase: m[1].trim(), file: path.basename(m[2].split("#")[0], ".md"), ...(m[3] ? { outcome: m[3].trim() } : {}) });
  }
  return out;
}

export const isUseCaseMarkdown = (text: string) => /^type:\s*use-case\s*$/m.test(text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/)?.[1] || "");

export function parseUseCaseMarkdown(text: string, file: string) {
  text = text.replace(/\r\n/g, "\n");
  const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] || "";
  const field = (k: string) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1].trim().replace(/^["']|["']$/g, "");
  const title = field("title") || text.match(/^# (.+)$/m)?.[1].trim() || path.basename(file, ".md");
  const flowText = section(text, "Flow", "Main Flow", "Main Success Scenario");
  const steps = flowSteps(flowText);
  // The operations: the steps' (an enhanced use case), then the written list's, each once.
  const operations: Operation[] = [];
  const seen = new Set<string>();
  const add = (op: Operation) => { const k = `${op.entityFile.toLowerCase()}|${op.operation.toLowerCase()}`; if (!seen.has(k)) { seen.add(k); operations.push(op); } };
  steps.forEach((s) => s.operations.forEach(add));
  for (const line of (section(text, "Invoked Entity Operations", "Entity Operations") || "").split("\n")) {
    const m = line.match(OPERATION_LINE);
    if (m) operationsOf(m).forEach(add);
  }
  const alternativesText = section(text, "Alternatives / Conditions", "Alternatives", "Alternative Flows", "Exceptions");
  const outcomeText = section(text, "Outcome", "Outcomes", "Postconditions");
  return {
    type: "use-case", name: title, title, walkthrough: true,
    description: field("description") || "",
    goal: prose(section(text, "Goal")),
    actors: items(section(text, "Actors")),
    preconditions: itemsOrProse(section(text, "Preconditions")),
    inputs: {},
    input: itemsOrProse(section(text, "Input", "Inputs")),
    flow: steps.length ? steps.map((s) => s.text) : items(flowText),
    alternatives: itemsOrProse(alternativesText),
    outcome: prose(outcomeText),
    operations,
    // The enhanced use case's structure, when written that way (empty otherwise).
    flowSteps: steps,
    outcomes: outcomesOf(outcomeText),
    branches: branchesOf(alternativesText),
    precededBy: precededBy(section(text, "Related Use Cases")),
  };
}
