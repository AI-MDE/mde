// Capabilities and their ABEs, as the runtime's clients need them. A capability is a folder under
// specs/requirements/capabilities/ with its overview.md; inside it, every folder but the reserved
// ones (use-cases/, business-rules/, events/, workflows/) is an ABE, named after its Primary Entity, holding
// its entities' specs (see the Method's ABE and Capability concepts). A capability's entities are
// those of its ABEs, then any its overview links under ## ABEs or ## Entities from elsewhere
// (applications from before ABEs keep their entities in requirements/entities/ and list them there).
// Its data model page is diagrams/erd-<capability>.md when there is one, else erd.md.
import fs from "node:fs";
import path from "node:path";

export interface AbeInfo { id: string; primary: string | null; entities: string[]; dataModel: string | null }
export interface CapabilityInfo {
  id: string; title: string; description: string; entities: string[]; abes: AbeInfo[]; dataModel: string | null;
  /** Its use cases (use-cases/*.md), by title: the names the runtime's GET /use-cases keys them by. */
  useCases: string[];
}

/** Folders inside a capability that are not ABEs. */
export const CAPABILITY_RESERVED_FOLDERS = new Set(["use-cases", "business-rules", "events", "workflows"]);

/** Every ABE folder: specs/requirements/capabilities/<capability>/<abe>/, with its capability's id. */
export function abeFolders(requirementsDir: string): { capability: string; abe: string; dir: string }[] {
  const root = path.join(requirementsDir, "capabilities");
  if (!fs.existsSync(root)) return [];
  const out: { capability: string; abe: string; dir: string }[] = [];
  for (const cap of fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith("."))) {
    const capDir = path.join(root, cap.name);
    for (const abe of fs.readdirSync(capDir, { withFileTypes: true })) {
      if (!abe.isDirectory() || abe.name.startsWith(".") || CAPABILITY_RESERVED_FOLDERS.has(abe.name.toLowerCase())) continue;
      out.push({ capability: cap.name, abe: abe.name, dir: path.join(capDir, abe.name) });
    }
  }
  return out.sort((a, b) => a.dir.localeCompare(b.dir));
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
 * `projectDir` makes the data model paths project-relative. Capabilities are ordered by title.
 */
export function loadCapabilities(requirementsDir: string, entityFiles: Map<string, string>, projectDir: string): CapabilityInfo[] {
  const root = path.join(requirementsDir, "capabilities");
  if (!fs.existsSync(root)) return [];
  const byFile = new Map([...entityFiles].map(([name, file]) => [path.resolve(file).toLowerCase(), name]));
  const diagrams = path.join(requirementsDir, "diagrams");
  const page = (file: string) => (fs.existsSync(file) ? posix(path.relative(projectDir, file)) : null);
  const abes = abeFolders(requirementsDir);
  const result: CapabilityInfo[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith("."))) {
    const overview = path.join(root, entry.name, "overview.md");
    const text = fs.existsSync(overview) ? fs.readFileSync(overview, "utf8").replace(/\r\n/g, "\n") : "";
    const own = abes.filter((a) => a.capability === entry.name);
    if (!text && !own.length) continue;
    const title = text.match(/^---\n[\s\S]*?^title:\s*(.+)$[\s\S]*?\n---/m)?.[1].trim() || text.match(/^# (.+)$/m)?.[1].trim() || entry.name;
    const purpose = section(text, "Purpose").split(/\n\s*\n/).map((p) => p.trim()).find(Boolean) || "";
    const abeInfos: AbeInfo[] = own.map((a) => {
      const names = [...entityFiles].filter(([, file]) => path.resolve(path.dirname(file)).toLowerCase() === path.resolve(a.dir).toLowerCase()).map(([name]) => name);
      const primary = names.find((n) => path.basename(entityFiles.get(n)!, ".md").toLowerCase() === a.abe.toLowerCase()) ?? null;
      const ordered = primary ? [primary, ...names.filter((n) => n !== primary).sort((x, y) => x.localeCompare(y))] : names.sort((x, y) => x.localeCompare(y));
      return { id: a.abe, primary, entities: ordered, dataModel: page(path.join(diagrams, `erd-${a.abe}.md`)) };
    });
    const entities = abeInfos.flatMap((a) => a.entities);
    for (const m of (section(text, "ABEs") + "\n" + section(text, "Entities")).matchAll(/\]\(([^)#\s]+)/g)) {
      const name = byFile.get(path.resolve(path.dirname(overview), m[1]).toLowerCase());
      if (name && !entities.includes(name)) entities.push(name);
    }
    const dataModel = page(path.join(diagrams, `erd-${entry.name}.md`)) ?? page(path.join(diagrams, "erd.md"));
    const ucDir = path.join(root, entry.name, "use-cases");
    const useCases = fs.existsSync(ucDir) ? fs.readdirSync(ucDir).filter((f) => f.endsWith(".md")).map((f) => {
      const uc = fs.readFileSync(path.join(ucDir, f), "utf8").replace(/\r\n/g, "\n");
      return uc.match(/^---\n[\s\S]*?^title:\s*(.+)$[\s\S]*?\n---/m)?.[1].trim().replace(/^["']|["']$/g, "") || uc.match(/^# (.+)$/m)?.[1].trim() || path.basename(f, ".md");
    }).sort((a, b) => a.localeCompare(b)) : [];
    result.push({ id: entry.name, title, description: purpose.replace(/\s*\n\s*/g, " "), entities, abes: abeInfos, dataModel, useCases });
  }
  return result.sort((a, b) => a.title.localeCompare(b.title));
}
