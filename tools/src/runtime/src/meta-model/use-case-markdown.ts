// Reads a Use Case spec written the Method's way (method/metamodel/requirements/use-case.md,
// Markdown with frontmatter `type: use-case`) for the Workbench's walkthrough: its prose is shown
// as written, and its Invoked Entity Operations become the operations the user runs against live
// data. Its Flow is prose, so it is not executed: such a use case has no `steps`, and
// `walkthrough: true` says so.
//
//   ## Invoked Entity Operations   `- [Assignment](../entities/assignment.md) — Create, End`
//                                  (operations separated by "," or "/"; a parenthesis is a note)
import path from "node:path";

const clean = (s: string) => s.replace(/`|\*\*/g, "").trim();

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
  .map((l) => clean(l.replace(/^\s*([-*]|\d+\.)\s+/, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")));
const prose = (text: string | null) => clean((text || "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s*\n\s*/g, " "));

export const isUseCaseMarkdown = (text: string) => /^type:\s*use-case\s*$/m.test(text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/)?.[1] || "");

export function parseUseCaseMarkdown(text: string, file: string) {
  text = text.replace(/\r\n/g, "\n");
  const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] || "";
  const field = (k: string) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1].trim().replace(/^["']|["']$/g, "");
  const title = field("title") || text.match(/^# (.+)$/m)?.[1].trim() || path.basename(file, ".md");
  const operations: { entity: string; entityFile: string; operation: string; note?: string }[] = [];
  for (const line of (section(text, "Invoked Entity Operations", "Entity Operations") || "").split("\n")) {
    const m = line.match(/^\s*[-*]\s+\[([^\]]+)\]\(([^)]*)\)\s*(?:—|–|-|:)\s*(.+)$/);
    if (!m) continue;
    const entityFile = path.basename(m[2].split("#")[0], ".md");
    for (const part of m[3].split(/,|\//)) {
      const note = part.match(/\(([^)]*)\)/)?.[1]?.trim();
      const operation = clean(part.replace(/\([^)]*\)/g, ""));
      if (operation) operations.push({ entity: clean(m[1]), entityFile, operation, ...(note ? { note } : {}) });
    }
  }
  return {
    type: "use-case", name: title, title, walkthrough: true,
    description: field("description") || "",
    goal: prose(section(text, "Goal")),
    actors: items(section(text, "Actors")),
    preconditions: items(section(text, "Preconditions")),
    inputs: {},
    input: items(section(text, "Input", "Inputs")),
    flow: items(section(text, "Flow", "Main Flow", "Main Success Scenario")),
    alternatives: items(section(text, "Alternatives / Conditions", "Alternatives", "Alternative Flows", "Exceptions")),
    outcome: prose(section(text, "Outcome", "Postconditions")),
    operations,
  };
}
