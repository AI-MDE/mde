import fs from "node:fs";
import path from "node:path";
import { knowledgeRoot } from "../../../paths.mjs";
import { splitFrontmatter } from "../../public/workbench/markdown.js";

// Flat type filenames provide identity; the documents own their display metadata.
// index.md is curated navigation and need not be parsed as a registry.
export function readTypeMetadata(modelRoot = path.join(knowledgeRoot, "method", "metamodel")) {
  const types = new Map<string, { title: string; icon: string; description: string }>();
  let entries;
  try { entries = fs.readdirSync(modelRoot, { withFileTypes: true }); }
  catch { return types; }
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    try {
      const { frontmatter } = splitFrontmatter(fs.readFileSync(path.join(modelRoot, entry.name), "utf8"));
      if (frontmatter?.type !== "concept-type") continue;
      const type = entry.name.slice(0, -3);
      types.set(type, { title: frontmatter.title || type, icon: frontmatter.icon || "", description: frontmatter.description || "" });
    } catch { /* Unreadable definitions do not prevent browsing other types. */ }
  }
  return types;
}
