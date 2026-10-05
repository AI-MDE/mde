// Capabilities, as the runtime's clients need them: each capability's title and purpose, the
// entities it names (its `## Entities` links, matched to the loaded entities by their spec files),
// and its logical data model page. Read from specs/requirements/capabilities/<capability>/overview.md;
// the data model is specs/requirements/diagrams/erd-<capability>.md when the model is split by
// capability, else the whole model's erd.md (see the Method's Logical Data Model Diagram).
import fs from "node:fs";
import path from "node:path";

export interface CapabilityInfo {
  id: string; title: string; description: string; entities: string[]; dataModel: string | null;
}

function section(text: string, heading: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading}`.toLowerCase());
  if (start < 0) return "";
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start + 1, end).join("\n");
}

const posix = (p: string) => p.split(path.sep).join("/");

/**
 * `requirementsDir` is specs/requirements; `entityFiles` maps each entity's name to its spec file;
 * `projectDir` makes the data model's path project-relative. Capabilities are ordered by title.
 */
export function loadCapabilities(requirementsDir: string, entityFiles: Map<string, string>, projectDir: string): CapabilityInfo[] {
  const root = path.join(requirementsDir, "capabilities");
  if (!fs.existsSync(root)) return [];
  const byFile = new Map([...entityFiles].map(([name, file]) => [path.resolve(file).toLowerCase(), name]));
  const diagrams = path.join(requirementsDir, "diagrams");
  const wholeModel = path.join(diagrams, "erd.md");
  const result: CapabilityInfo[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const overview = path.join(root, entry.name, "overview.md");
    if (!fs.existsSync(overview)) continue;
    const text = fs.readFileSync(overview, "utf8").replace(/\r\n/g, "\n");
    const title = text.match(/^---\n[\s\S]*?^title:\s*(.+)$[\s\S]*?\n---/m)?.[1].trim() || text.match(/^# (.+)$/m)?.[1].trim() || entry.name;
    const purpose = section(text, "Purpose").split(/\n\s*\n/).map((p) => p.trim()).find(Boolean) || "";
    const entities: string[] = [];
    for (const m of section(text, "Entities").matchAll(/\]\(([^)#\s]+)/g)) {
      const name = byFile.get(path.resolve(path.dirname(overview), m[1]).toLowerCase());
      if (name && !entities.includes(name)) entities.push(name);
    }
    const own = path.join(diagrams, `erd-${entry.name}.md`);
    const dataModel = fs.existsSync(own) ? own : fs.existsSync(wholeModel) ? wholeModel : null;
    result.push({ id: entry.name, title, description: purpose.replace(/\s*\n\s*/g, " "), entities, dataModel: dataModel ? posix(path.relative(projectDir, dataModel)) : null });
  }
  return result.sort((a, b) => a.title.localeCompare(b.title));
}
