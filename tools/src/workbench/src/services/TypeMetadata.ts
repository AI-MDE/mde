import fs from "node:fs";
import path from "node:path";
import { knowledgeRoot } from "../../../paths.mjs";
import { splitFrontmatter } from "../../public/workbench/markdown.js";

export interface TypeMetadata { title: string; icon: string; description: string; path: string }

// Type definitions live anywhere under the model root, organized in area folders. A type id is
// the definition's filename without ".md"; a folder's README.md that declares `type: concept-type`
// defines the type named after the folder. `path` is the definition's location relative to the
// model root (POSIX). index.md is curated navigation and is not parsed as a registry. When two
// definitions share an id the first found (sorted traversal) wins; the Method contract test
// rejects duplicates.
export function readTypeMetadata(modelRoot = path.join(knowledgeRoot, "method", "metamodel")) {
  const types = new Map<string, TypeMetadata>();
  const walk = (dir: string, rel: string) => {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) { walk(path.join(dir, entry.name), relPath); continue; }
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      const isFolderReadme = entry.name === "README.md";
      if (isFolderReadme && !rel) continue; // the model root README is the model's own description
      try {
        const { frontmatter } = splitFrontmatter(fs.readFileSync(path.join(dir, entry.name), "utf8"));
        if (frontmatter?.type !== "concept-type") continue;
        const type = isFolderReadme ? path.posix.basename(rel) : entry.name.slice(0, -3);
        if (types.has(type)) continue;
        types.set(type, { title: frontmatter.title || type, icon: frontmatter.icon || "", description: frontmatter.description || "", path: relPath });
      } catch { /* Unreadable definitions do not prevent browsing other types. */ }
    }
  };
  walk(modelRoot, "");
  return types;
}
