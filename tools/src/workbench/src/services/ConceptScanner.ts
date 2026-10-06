// ConceptScanner: discovers every entity/use-case (and, in principle, any other typed artifact)
// by walking the filesystem and reading each file's own declared `type` — frontmatter for .md,
// the parsed object's own field for .json — the same way FileService's listBlockItemsForType()
// already does for {{list:type}} view blocks. This is Workbench's OWN, runtime-independent
// concept discovery: it never touches the runtime plugin's entities/useCases Maps (which only
// exist, and are only JSON-shaped, when that plugin is active — see server/plugins.ts's own
// header). ConceptService (Types/Tags/Graph views) and FileService.artifactForPath (the Details
// panel's type badge) all use this instead, so a Markdown-authored entity/use-case (frontmatter
// `type: entity`/`type: use-case`, no runtime-readable body) is recognized by the Workbench the
// same as a JSON one — the Workbench only ever needs a name, a type, tags, a file path, and its
// own outgoing links to browse/label/graph things; it was never runtime's job to hand that over.
//
// Graph edges come from each document's own outgoing "links" — but a link means something
// different depending on how the document is authored, and this scanner reads both kinds so
// Graph works the same regardless:
//  - Markdown documents: real in-document [text](path) links between documents, never a parsed
//    schema's structured fields.
//  - JSON documents: a JSON-authored entity has no prose to link FROM — its cross-references are
//    its own `attributes`/`relationships` reference specs (`{"type":"reference","entity":"X"}`),
//    naming a target by entity NAME, not path. This scanner records those as raw name references
//    and resolves them to paths once the whole scan (all types) is known — see resolveNameLinks.
// Either way the result is the same shape (a path in ConceptEntry.links) so ConceptService.graph()
// doesn't need to know or care which kind of document it's looking at.
//
// Runtime's own entities/useCases Maps (needed for validation, Postgres schema, execution) stay
// exactly as they are, untouched by this file — this is a separate, Workbench-only read of the
// same files for browsing/labeling/graphing purposes.
//
// A handful of well-known manifest/config filenames (package.json, mde.json, workbench.json, …)
// are skipped outright (NON_CONCEPT_FILENAMES) regardless of what their own top-level `type`
// field says — those fields mean something else entirely (Node's module system, the manifest
// format itself) and aren't a concept declaration, so scanning "all declared types" must not
// treat them as one.
import fs from "node:fs";
import path from "node:path";
import { splitFrontmatter } from "../../public/workbench/markdown.js";

export interface ConceptEntry { name: string; id?: string; type: string; path: string; tags: string[]; description?: string; links: string[]; }

interface ConceptScannerContext { appConfigDir: string; }

const MAX_DEPTH = 8;
// Manifest/config filenames whose own top-level `type`/`name` field is never a concept declaration
// (package.json's "type":"module"|"commonjs" is Node's module system; mde.json's "type":"mde" and
// workbench.json just self-identify the manifest format) — skipped by name, not by folder, so they
// don't surface as bogus concept types no matter where they live in the tree.
const NON_CONCEPT_FILENAMES = new Set(["package.json", "package-lock.json", "mde.json", "workbench.json", "tsconfig.json"]);
// [text](target) — target may carry a #anchor or be wrapped in <angle brackets>; only the path
// portion is kept. Deliberately simple (no full CommonMark link parsing): this only needs to find
// candidate targets to resolve against other KNOWN concept files, not render anything.
const MARKDOWN_LINK_RE = /\[[^\]]*\]\(<?([^)#\s>]+)[^)]*\)/g;

interface Declared { id?: string; type?: string; name?: string; tags?: string[]; description?: string; nameLinks?: string[]; }

// A JSON entity's own attributes/relationships reference specs, by entity NAME (e.g. "Project") —
// resolved to a path only after the full scan, once every entity's own name->path is known.
function referencedEntityNames(parsed: any): string[] {
  const names = new Set<string>();
  for (const spec of Object.values(parsed?.attributes || {})) {
    if ((spec as any)?.type === "reference" && (spec as any)?.entity) names.add((spec as any).entity);
  }
  for (const spec of Object.values(parsed?.relationships || {})) {
    if ((spec as any)?.entity) names.add((spec as any).entity);
  }
  return [...names];
}

// What a concept is, in one sentence, for hovering it: the first sentence of its Purpose, Goal, or
// Definition, else of its first paragraph; links and emphasis reduced to their text.
const SUMMARY_HEADINGS = /^##\s+(purpose|goal|objective|definition( and detail)?|summary)\s*$/im;
export function conceptSummary(body: string): string | undefined {
  const text = body.replace(/\r\n?/g, "\n");
  const heading = text.match(SUMMARY_HEADINGS);
  const from = heading ? text.slice((heading.index ?? 0) + heading[0].length) : text.replace(/^#\s.*$/m, "");
  const para = from.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^(#|\||```|<|- |\* |\d+\. |!\[)/.test(p));
  if (!para) return undefined;
  const plain = para.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
  const sentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] || plain;
  return sentence.length > 240 ? `${sentence.slice(0, 239).trimEnd()}…` : sentence;
}

function readDeclaredType(fullPath: string, raw: string): Declared | null {
  if (fullPath.toLowerCase().endsWith(".json")) {
    let parsed: any;
    try { parsed = JSON.parse(raw); } catch { return null; }
    const tags = Array.isArray(parsed?.tags) ? parsed.tags : [];
    return { id: parsed?.id, type: parsed?.type, name: parsed?.name || parsed?.title, tags, description: parsed?.description, nameLinks: referencedEntityNames(parsed) };
  }
  const { frontmatter, body } = splitFrontmatter(raw);
  if (!frontmatter) return null;
  // Frontmatter values are always strings (see markdown.js's splitFrontmatter — it doesn't parse
  // YAML, just "key: value" lines), so tags is a comma-separated string here, not a real array.
  const tags = typeof frontmatter.tags === "string" ? frontmatter.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : [];
  return { id: frontmatter.id, type: frontmatter.type, name: frontmatter.title || frontmatter.name, tags, description: frontmatter.description || conceptSummary(body) };
}

// Every [text](relative/path) link in a .md file's raw content, resolved to an appConfigDir-
// relative path (same shape as ConceptEntry.path) so it can be matched against other scanned
// entries directly. A link this can't resolve to a real, existing file (an external URL, a
// "#anchor"-only in-page link, a typo) is simply dropped — graph() below only keeps a link whose
// target is ALSO a known concept, same as the old reference Workbench's own filter.
function extractLinks(raw: string, fileDir: string, appConfigDir: string): string[] {
  const links: string[] = [];
  for (const match of raw.matchAll(MARKDOWN_LINK_RE)) {
    const target = match[1];
    if (/^[a-z]+:\/\//i.test(target) || target.startsWith("mailto:")) continue; // external links
    const resolved = path.resolve(fileDir, target);
    if (!fs.existsSync(resolved)) continue;
    links.push(path.relative(appConfigDir, resolved).split(path.sep).join("/"));
  }
  return links;
}

export class ConceptScanner {
  private readonly context: ConceptScannerContext;
  // Each file's parsed result, kept while its modification time and size are unchanged: a rescan
  // (every tree request, the index's snapshot lasting a second) re-reads only the files that changed.
  private readonly parsed = new Map<string, { mtimeMs: number; size: number; declared: Declared | null; links: string[] }>();
  constructor(context: ConceptScannerContext) { this.context = context; }

  // Every artifact under appConfigDir declaring a `type`, grouped by that type — every type found
  // gets its own group, not just the ones a caller happens to already know about (pass `types` to
  // restrict to a specific set; omit it, as ConceptService now does, to discover ALL of them — a
  // rule, a role, an architecture doc, anything with a `type:` — exactly like the old reference
  // Workbench's concept_type_for()/concepts_by_type(), which never filtered to a fixed list
  // either). Each entry also carries its own outgoing links (see extractLinks/referencedEntityNames
  // above), used by ConceptService.graph(). A file the scanner can't read (parse error, unreadable)
  // is silently skipped — same as FileService.listBlockItemsForType's own "unrelated content"
  // default; this scanner has no canonical-folder concept to flag a MISSING type as a real
  // authoring gap the way that one does.
  scan(types?: readonly string[]): Map<string, ConceptEntry[]> {
    const { appConfigDir } = this.context;
    const byType = new Map<string, ConceptEntry[]>();
    const wanted = types ? new Set(types) : null;
    for (const t of types || []) byType.set(t, []);
    const pendingNameLinks: { entry: ConceptEntry; names: string[] }[] = [];
    const byName = new Map<string, string>(); // entity/concept name -> path, across ALL scanned types
    const walk = (dir: string, depth: number) => {
      if (depth > MAX_DEPTH) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full, depth + 1); continue; }
        if (!/\.(md|json)$/i.test(entry.name)) continue;
        if (NON_CONCEPT_FILENAMES.has(entry.name.toLowerCase())) continue;
        let stat: fs.Stats;
        try { stat = fs.statSync(full); } catch { continue; }
        let cached = this.parsed.get(full);
        if (!cached || cached.mtimeMs !== stat.mtimeMs || cached.size !== stat.size) {
          let raw: string;
          try { raw = fs.readFileSync(full, "utf8"); } catch { continue; }
          let parsedDeclared: Declared | null;
          try { parsedDeclared = readDeclaredType(full, raw); } catch { parsedDeclared = null; }
          const parsedLinks = parsedDeclared?.type && entry.name.toLowerCase().endsWith(".md") ? extractLinks(raw, dir, appConfigDir) : [];
          cached = { mtimeMs: stat.mtimeMs, size: stat.size, declared: parsedDeclared, links: parsedLinks };
          this.parsed.set(full, cached);
        }
        const declared = cached.declared;
        if (!declared?.type || (wanted && !wanted.has(declared.type))) continue;
        const relPath = path.relative(appConfigDir, full).split(path.sep).join("/");
        const name = declared.name || path.basename(entry.name).replace(/\.(md|json)$/i, "");
        const links = [...cached.links];
        const conceptEntry: ConceptEntry = { name, ...(declared.id ? { id: declared.id } : {}), type: declared.type, path: relPath, tags: declared.tags || [], description: declared.description, links };
        if (!byType.has(declared.type)) byType.set(declared.type, []);
        byType.get(declared.type)!.push(conceptEntry);
        byName.set(name, relPath);
        if (declared.nameLinks?.length) pendingNameLinks.push({ entry: conceptEntry, names: declared.nameLinks });
      }
    };
    walk(appConfigDir, 0);
    // Second pass: JSON reference specs name a target entity by NAME (e.g. "Project"); only now,
    // with every type's entries scanned, can those names resolve to the paths graph() needs.
    // A name that doesn't match any scanned concept (references an entity outside `types`, a typo,
    // an entity that hasn't been given a `type` yet) is simply dropped, same as a dead markdown link.
    for (const { entry, names } of pendingNameLinks) {
      for (const targetName of names) {
        const targetPath = byName.get(targetName);
        if (targetPath) entry.links.push(targetPath);
      }
    }
    return byType;
  }
}
