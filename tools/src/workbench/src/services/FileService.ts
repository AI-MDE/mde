import { packageRoot, knowledgeRoot, repositoryRoot } from '../../../paths.mjs';
import { evidenceUnchanged } from "../../../cli/evidence-fingerprint.mjs";
// FileService: the main document viewer/editor — serves and writes back any application
// knowledge file or artifact, with its metadata, references, and git history. Extracted from
// routes.js's inline GET/PUT /api/file, /api/file-details, /api/references, /api/file/history,
// /files/tool-for handlers. The single largest service:
// resolves a real filesystem path OR a "kind:name" pseudo-path (entity:X, use-case:X, page:<id>,
// roles:<name>) to renderable content, computes a document's spec-header (icon/type-badge/
// metamodel-link), expands {{list:type}} view-page placeholders, and writes edits back.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  markdownToHtml, isArtifactJson, artifactJsonToMarkdown, artifactIcon, artifactMetamodelRef, splitFrontmatter,
} from "../../public/workbench/markdown.js";
import { resolveWithin, isWithin } from "../security/safe-path.ts";
import { readTypeMetadata } from "./TypeMetadata.ts";
import { DocumentStore, contentVersion } from "./DocumentStore.ts";
import type { ConceptIndex } from "./ProjectIndex.ts";
import { ConceptScanner } from "./ConceptScanner.ts";
import { renderReviewDocument } from "./review-document.ts";
import { isLinkedSvg, sanitizeSvg, svgPrefix } from "./svg-inline.ts";
import { workflowSvg } from "./workflow-diagram.ts";
import { renderCatalog, renderCapabilityDesign } from "./design-document.ts";
import { renderJsonView } from "./json-view.ts";
import { renderFeature, resultsFromCucumber } from "./feature-view.ts";
import { renderEvidenceDashboard, renderEvidenceBar, isEvidencePackage, type EvidencePackage, type EvidenceBoard, type EvidenceScope } from "./evidence-view.ts";
import { evidenceOutline, evidenceBoard } from "../../../cli/evidence-outline.mjs";
import { latestReport } from "../../../cli/scenarios.mjs";
import { readFeatureCatalog, normalizeCatalog, normalizeApplied } from "../../../cli/feature-catalog.mjs";
import { useCaseFiles } from "../../../cli/authorization.mjs";
import { operationApplied } from "../../../cli/design-model.mjs";
import { isPageFile, pageViewUrl } from "../routes/page-view.ts";

export interface FileServiceContext {
  root: string;
  appConfigDir: string;
  pages?: { sourceFiles?: Map<string, string> };
  roles?: { sourceFiles?: Map<string, string> };
  rolesFile: string;
  toolFiles?: Record<string, string>;
  // false only for a folder being casually browsed with no real mde.json (see context.ts's own
  // synthesized-manifest comment) — suppresses the metamodel-link badge in specHeaderFor below,
  // since a "type: entity" .md file in an unmanaged folder isn't necessarily a real OKF spec, and
  // even if it is, there's no application context to say what its metamodel actually IS.
  hasManifest: boolean;
}

const ESCAPE_HTML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const ESCAPE_HTML_ATTR: Record<string, string> = { ...ESCAPE_HTML, '"': "&quot;" };
const escHtml = (s: unknown) => String(s).replace(/[&<>]/g, (c) => ESCAPE_HTML[c]);
const escAttr = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ESCAPE_HTML_ATTR[c]);

// Extensions getFile() must NOT try to read as UTF-8 text — doing so for a real binary file (a
// screenshot committed next to specs, a vendored .woff, …) reads garbage bytes, HTML-escapes them
// (doubling/tripling the byte count), sends that AND the raw bytes to the client in one JSON
// response, and then has the client set a multi-megabyte escaped blob as .innerHTML and run
// several DOM-walking passes over it — slow at best, and the reported cause of the Workbench
// hanging for a while on nothing more unusual than a .png sitting in the tree. Kept as its own
// list rather than reusing Files.ts's CONTENT_TYPES (that one is about which content-type header
// to send for a STATIC ASSET request; this one is about which extensions must never be decoded as
// text at all, a narrower and more safety-critical question).
// Image types the doc viewer previews inline (via GET /api/file-raw, see readImage()) instead of
// the generic binary-file notice. A subset of BINARY_EXTENSIONS — still never decoded as text.
const IMAGE_CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".bmp": "image/bmp", ".ico": "image/x-icon", ".svg": "image/svg+xml",
};

// A file with an extension the list does not know is binary when its first 8 KB hold a NUL byte,
// which text never does: shown as a binary file, not decoded into garbage.
function looksBinary(file: string): boolean {
  let fd: number | null = null;
  try {
    fd = fs.openSync(file, "r");
    const buffer = Buffer.alloc(8192);
    const read = fs.readSync(fd, buffer, 0, buffer.length, 0);
    return buffer.subarray(0, read).includes(0);
  } catch { return false; } finally { if (fd !== null) fs.closeSync(fd); }
}

const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico", ".svg",
  ".pdf", ".zip", ".gz", ".tar",
  ".woff", ".woff2", ".ttf", ".otf", ".eot",
  ".mp3", ".mp4", ".mov", ".avi", ".wav",
]);

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const LIST_BLOCK_RE = /\{\{list:([a-z0-9-]+)\}\}/gi;
const LIST_BLOCK_MAX_DEPTH = 8;
// {{workstatus:<folder>}} (folder defaults to "work") — a glance strip composed from one work
// folder's goal.md/questions.md/status.jsonl. Distinct from {{list:type}}, which scans for
// concept files.
const WORKSTATUS_BLOCK_RE = /\{\{workstatus:([^}]*)\}\}/gi;
// {{appstatus}} — the App view's status and Build/Test/Start buttons. Live state (a run in
// progress, its output), so the server emits only the container; views/app-run-view.js fills it
// from /api/app-run and keeps it current.
const APPSTATUS_BLOCK_RE = /\{\{appstatus\}\}/gi;
// {{appmeta}} — the running application as it describes itself (specs/design/workbench/running-app.md): its server,
// APIs, meta model and pages. Live, so the server emits only the container; views/app-meta-view.js fills it.
const APPMETA_BLOCK_RE = /\{\{appmeta\}\}/gi;
// {{diagram:<type>}} — the diagram of the project's file declaring that type (for example
// conceptual-data-model-diagram, use-case-diagram): its Mermaid block, drawn as in the file
// itself, with a link to open it; a note when the project has not drawn it yet.
const DIAGRAM_BLOCK_RE = /\{\{diagram:([a-z0-9-]+)\}\}/gi;

// specs/<folder> -> the concept type its .md/.json files are expected to declare, per
// mde/method/metamodel/folder-catalog.json. Loaded once, relative to this file, since
// folder-catalog.json is repo-wide method knowledge, not per-application config.
let FOLDER_CATALOG_TYPES: Map<string, string> | null = null;
function folderCatalogTypes(): Map<string, string> {
  if (FOLDER_CATALOG_TYPES) return FOLDER_CATALOG_TYPES;
  FOLDER_CATALOG_TYPES = new Map();
  try {
    const catalogPath = path.join(knowledgeRoot, "method", "metamodel", "folder-catalog.json");
    const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
    for (const section of catalog.sections || []) {
      for (const folder of section.folders || []) {
        if (folder.path && folder.type) FOLDER_CATALOG_TYPES.set(folder.path, folder.type);
      }
    }
  } catch { /* folder-catalog.json missing/invalid: fall back to no folder-based expectations */ }
  return FOLDER_CATALOG_TYPES;
}

/**
 * The project's files changed between a commit and HEAD, outside the Evidence and Work areas (the
 * evidence committed after its run, or a status note, does not make it stale): paths relative to the
 * project, or null when Git does not know the commit.
 */
export function changedSinceCommit(dir: string, commit: string): string[] | null {
  try {
    const counts = evidenceInputs(dir);
    return execFileSync("git", ["-C", dir, "diff", "--name-only", "--relative", commit, "HEAD"], { encoding: "utf8", timeout: 10000 })
      .split("\n").map((p) => p.trim()).filter(Boolean).filter(counts);
  } catch { return null; }
}

/**
 * Which project files the Evidence describes, so a change to one can leave it out of date: the
 * Specs, App, and Method areas (mde.json's, else their default folders), and the project's own
 * mde.json and package.json. A walkthrough, an export, or a note beside them is not what was
 * verified. An area at the project root ("." ) makes every file count but the Evidence and Work areas.
 */
export function evidenceInputs(dir: string): (rel: string) => boolean {
  let manifest: any = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(dir, "mde.json"), "utf8")); } catch { /* the default areas */ }
  const area = (key: string) => (typeof manifest[key] === "string" && manifest[key].trim() ? manifest[key] : key).replace(/\\/g, "/").replace(/^\.\/+|\/+$/g, "");
  const outside = [area("evidence"), area("work")];
  const inputs = [area("specs"), area("app"), area("method")];
  const under = (rel: string, a: string) => rel === a || rel.startsWith(`${a}/`);
  if (inputs.some((a) => a === "." || a === "")) return (rel) => !outside.some((a) => under(rel, a));
  return (rel) => rel === "mde.json" || rel === "package.json" || inputs.some((a) => under(rel, a));
}

export class FileService {
  private readonly context: FileServiceContext;
  private readonly scanner: ConceptIndex;
  private readonly documents = new DocumentStore();
  constructor(context: FileServiceContext, scanner?: ConceptIndex) {
    this.context = context;
    this.scanner = scanner || new ConceptScanner({ appConfigDir: context.appConfigDir });
  }

  // Icon + clickable type name, linking to that concept's own definition in the
  // mde/method/metamodel/ tree — shown as the document's actual header line.
  private specHeaderFor(type: string | null, name: string | null): string {
    if (!type || !name) return "";
    const metadata = readTypeMetadata().get(type);
    const icon = metadata?.icon || artifactIcon(type);
    const ref = metadata ? { path: `method/metamodel/${metadata.path}`, anchor: null } : artifactMetamodelRef(type);
    const typeLabel = type.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    // .spec-header-icon-type wraps icon+type together as one clickable unit, not as separate siblings.
    const badgeContent = `${icon ? `<span class="spec-header-icon" aria-hidden="true">${escAttr(icon)}</span>` : ""}<span class="spec-header-type">${escAttr(typeLabel)}</span>`;
    // ref.path (markdown.js's own registry) is relative to knowledgeRoot (the mde/ workspace
    // folder), not to appConfigDir — "?path=" needs the latter. Resolved here, once, using the
    // server's own real absolute knowledgeRoot/appConfigDir (see markdown.js's own header comment
    // on why a fixed "../mde/..." string can never be correct for every project's real nesting
    // depth — this is the fix, computed fresh per request rather than assumed).
    // No manifest (this.context.hasManifest false — a folder being casually browsed with no real
    // mde.json): never show the metamodel link at all, badge text only — see the interface's own
    // header comment on hasManifest for why.
    const linkPath = ref && this.context.hasManifest ? path.relative(this.context.appConfigDir, path.join(knowledgeRoot, ref.path)).split(path.sep).join("/") : null;
    // Hovering the type says what the type is, from its Meta-model description.
    const about = metadata?.description ? `${typeLabel}: ${metadata.description}` : typeLabel;
    const badgeHtml = linkPath
      ? `<a class="spec-header-icon-type" href="?path=${encodeURIComponent(linkPath)}${ref!.anchor ? "#" + encodeURIComponent(ref!.anchor) : ""}" data-workbench-file="${escAttr(linkPath)}" title="${escAttr(`${about}\n\nClick to open ${typeLabel} in the Meta-model`)}">${badgeContent}</a>`
      : `<span class="spec-header-icon-type" title="${escAttr(about)}">${badgeContent}</span>`;
    return `<div class="spec-header">${badgeHtml} <span class="spec-header-id">${escAttr(name)}</span></div>`;
  }

  // {{list:type}} scans every .md/.json file under appConfigDir for a matching `type`
  // (frontmatter or parsed JSON) — a full-repo walk rather than an entities/useCases map
  // lookup, since a view page mixes JSON-model types (entity, use-case, page) with
  // frontmatter-only doc types (role, capability, business-rule, ...) that have no in-memory
  // model at all.
  //
  // A file that doesn't match `type` is normally just unrelated content — no error. But a file
  // sitting inside that type's OWN canonical folder (per folder-catalog.json, e.g.
  // specs/requirements/entities/) and failing to match is a real authoring gap, not an unrelated
  // file: it's missing frontmatter, missing `type`, or has the wrong `type` for where it lives.
  // Reported separately as `mismatched` so an empty/incomplete list is visibly a problem rather
  // than silently indistinguishable from "there are genuinely none of this type yet".
  private listBlockItemsForType(type: string) {
    const items: { title: string; description?: string; path: string }[] = [];
    const mismatched: { path: string; reason: string }[] = [];
    const catalogTypes = folderCatalogTypes();
    const appConfigDir = this.context.appConfigDir;
    const walk = (dir: string, depth: number) => {
      if (depth > LIST_BLOCK_MAX_DEPTH) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      const dirRelPath = path.relative(appConfigDir, dir).split(path.sep).join("/");
      const expectedTypeForDir = catalogTypes.get(dirRelPath);
      for (const entry of entries) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full, depth + 1); continue; }
        if (!/\.(md|json)$/i.test(entry.name)) continue;
        const relPath = path.relative(appConfigDir, full).split(path.sep).join("/");
        let title: string | undefined, description: string | undefined, actualType: string | undefined;
        try {
          const raw = fs.readFileSync(full, "utf8");
          if (entry.name.toLowerCase().endsWith(".json")) {
            const parsed = JSON.parse(raw);
            actualType = parsed?.type;
            if (actualType !== type) {
              if (expectedTypeForDir === type) mismatched.push({ path: relPath, reason: actualType ? `declares type "${actualType}"` : "missing type" });
              continue;
            }
            title = parsed.title || parsed.name; description = parsed.description;
          } else {
            const parsed = splitFrontmatter(raw).frontmatter;
            actualType = parsed?.type;
            if (actualType !== type) {
              if (expectedTypeForDir === type) mismatched.push({ path: relPath, reason: actualType ? `declares type "${actualType}"` : "missing frontmatter type" });
              continue;
            }
            title = parsed.title || parsed.name; description = parsed.description;
          }
        } catch (err) {
          if (expectedTypeForDir === type) mismatched.push({ path: relPath, reason: "failed to parse" });
          continue;
        }
        items.push({ title: title || path.basename(entry.name, path.extname(entry.name)), description, path: relPath });
      }
    };
    walk(appConfigDir, 0);
    items.sort((a, b) => a.title.localeCompare(b.title));
    return { items, mismatched };
  }

  // markdownToHtml HTML-escapes every plain-text line, so injecting real <div>/<ul> markup
  // BEFORE that pass would just render as literal escaped text. {{list:type}} and
  // {{workstatus:folder}} are each replaced with an opaque text token before markdownToHtml
  // runs — the token lands inside markdownToHtml's own <p> wrapper — and the real HTML is
  // substituted back in afterward, once escaping is no longer a risk.
  private tokenizeListBlocks(markdown: string) {
    const list: string[] = [];
    const workstatus: string[] = [];
    const diagram: string[] = [];
    let tokenized = markdown.replace(LIST_BLOCK_RE, (_, type) => { const token = `\u0000LISTBLOCK${list.length}\u0000`; list.push(type); return token; });
    tokenized = tokenized.replace(WORKSTATUS_BLOCK_RE, (_, folder) => { const token = `\u0000WORKSTATUSBLOCK${workstatus.length}\u0000`; workstatus.push(folder); return token; });
    tokenized = tokenized.replace(APPSTATUS_BLOCK_RE, "\u0000APPSTATUSBLOCK\u0000");
    tokenized = tokenized.replace(APPMETA_BLOCK_RE, "\u0000APPMETABLOCK\u0000");
    tokenized = tokenized.replace(DIAGRAM_BLOCK_RE, (_, type) => { const token = `\u0000DIAGRAMBLOCK${diagram.length}\u0000`; diagram.push(type); return token; });
    return { tokenized, pending: { list, workstatus, diagram } };
  }

  private renderDiagramBlock(type: string) {
    const entry = this.scanner.scan([type]).get(type)?.sort((a, b) => a.path.localeCompare(b.path))[0];
    if (!entry) return `<p class="list-block-empty"><em>Not drawn yet: no ${escAttr(type)} in this project.</em></p>`;
    const text = this.safeProjectText(entry.path)?.replace(/\r\n?/g, "\n") || "";
    const blocks = [...text.matchAll(/```mermaid\n([\s\S]*?)```/g)].map((m) => `<pre><code class="language-mermaid">${escHtml(m[1])}</code></pre>`);
    const open = `<a class="known-object" href="?path=${encodeURIComponent(entry.path)}" data-workbench-file="${escAttr(entry.path)}">${escAttr(entry.name)}</a>`;
    return `<div class="diagram-block" data-diagram-type="${escAttr(type)}">${blocks.join("") || `<p class="list-block-empty"><em>No Mermaid diagram in it yet.</em></p>`}<p class="diagram-block-open">${open}</p></div>`;
  }

  private expandListBlocks(rendered: string, pending: { list: string[]; workstatus: string[]; diagram: string[] }) {
    // markdownToHtml wraps every plain-text line (including our tokens) in <p>...</p> — strip
    // that specific wrapper back off before substituting the real (block-level) markup.
    rendered = rendered.replace(/<p>\u0000LISTBLOCK(\d+)\u0000<\/p>/g, "\u0000LISTBLOCK$1\u0000");
    rendered = rendered.replace(/<p>\u0000WORKSTATUSBLOCK(\d+)\u0000<\/p>/g, "\u0000WORKSTATUSBLOCK$1\u0000");
    rendered = rendered.replace(/\u0000LISTBLOCK(\d+)\u0000/g, (_, index) => {
      const type = pending.list[Number(index)];
      const { items, mismatched } = this.listBlockItemsForType(type);
      const icon = artifactIcon(type);
      // A file sitting in this type's own canonical folder but failing to match `type` is an
      // authoring gap (missing/wrong frontmatter), not "there are none of this type" — surfaced
      // so the list's count doesn't look like a false "0" when the real files are just broken.
      const warning = mismatched.length
        ? `<p class="list-block-warning">⚠ ${mismatched.length} file${mismatched.length === 1 ? "" : "s"} in this type's folder ${mismatched.length === 1 ? "wasn't" : "weren't"} listed: ${mismatched.map((m) => `<code>${escAttr(m.path)}</code> (${escAttr(m.reason)})`).join(", ")}.</p>`
        : "";
      if (!items.length) return warning + `<p class="list-block-empty"><em>No ${escAttr(type)} files found.</em></p>`;
      const rows = items.map((item) => `<li class="list-block-item"><a class="known-object" href="?path=${encodeURIComponent(item.path)}" data-workbench-file="${escAttr(item.path)}">${escAttr(item.title)}</a>${item.description ? `<span class="list-block-desc">${escAttr(item.description)}</span>` : ""}</li>`).join("");
      return warning + `<div class="list-block" data-list-type="${escAttr(type)}"><div class="list-block-head">${icon ? `<span class="list-block-icon" aria-hidden="true">${escAttr(icon)}</span> ` : ""}<span class="list-block-count">${items.length}</span></div><ul class="list-block-items">${rows}</ul></div>`;
    });
    rendered = rendered.replace(/\u0000WORKSTATUSBLOCK(\d+)\u0000/g, (_, index) => this.renderWorkstatusBlock(pending.workstatus[Number(index)]));
    rendered = rendered.replace(/(<p>)?\u0000DIAGRAMBLOCK(\d+)\u0000(<\/p>)?/g, (_, _open, index) => this.renderDiagramBlock(pending.diagram[Number(index)]));
    rendered = rendered.replace(/(<p>)?\u0000APPSTATUSBLOCK\u0000(<\/p>)?/g, '<div class="appstatus-block" data-app-run><p class="appstatus-loading">Loading the application status…</p></div>');
    rendered = rendered.replace(/(<p>)?\u0000APPMETABLOCK\u0000(<\/p>)?/g, '<div class="appmeta-block" data-app-meta><p class="appstatus-loading">Reading the running application…</p></div>');
    return rendered;
  }

  // Reads a project-relative file's text, or null if it's missing/unreadable/outside the
  // project root. Shared by renderWorkstatusBlock's several lookups so each one degrades
  // independently instead of one bad path aborting the whole block.
  private safeProjectText(relPath: string): string | null {
    const resolved = resolveWithin([this.context.root, this.context.appConfigDir], this.context.appConfigDir, relPath);
    if (!resolved || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
    try { return fs.readFileSync(resolved, "utf8"); } catch { return null; }
  }

  // A work/goal.md's goal, for the Work Summary: the sentence stating the result, and what else
  // the file says. Its frontmatter is left out. The goal is the "## Goal" section's first paragraph
  // (or the older "## Objective"); else, as the Method writes goal.md ("# Goal", then the
  // sentence), the first paragraph after its title. `rest` is the file's other content, without
  // the title and without the goal sentence when it came from the opening paragraph.
  private goalParts(goalText: string): { summary: string; rest: string } {
    const body = goalText.replace(/^﻿?---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/, "").replace(/\r\n/g, "\n").trim();
    const lines = body.split("\n");
    const titleAt = lines.findIndex((l) => /^#\s+/.test(l));
    const title = titleAt >= 0 ? lines[titleAt].replace(/^#\s+/, "").trim() : "";
    const afterTitle = titleAt >= 0 ? lines.slice(titleAt + 1) : lines;
    const paragraph = (from: string[]) => {
      const start = from.findIndex((l) => l.trim());
      if (start < 0 || from[start].startsWith("#")) return { text: "", end: 0 };
      let end = start;
      while (end < from.length && from[end].trim() && !from[end].startsWith("#")) end++;
      return { text: from.slice(start, end).map((l) => l.trim()).join(" "), end };
    };
    const clip = (text: string) => (text.length > 200 ? text.slice(0, 200) + "…" : text);
    const sectionAt = afterTitle.findIndex((l) => /^##\s+(goal|objective)\s*$/i.test(l));
    if (sectionAt >= 0) {
      const goal = paragraph(afterTitle.slice(sectionAt + 1)).text;
      if (goal) return { summary: clip(goal), rest: afterTitle.join("\n").trim() };
    }
    const intro = paragraph(afterTitle);
    if (intro.text) return { summary: clip(intro.text), rest: afterTitle.slice(intro.end).join("\n").trim() };
    return { summary: title || "Goal", rest: afterTitle.join("\n").trim() };
  }

  private formatStatusAt(at: unknown): string {
    const s = String(at || "");
    if (!s) return "";
    const d = new Date(s);
    if (isNaN(d.getTime())) return s;
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // Reads work/status.jsonl: one JSON object per line, per metamodel/work/progress/status.md
  // section. Returns null when the file is missing/unreadable (distinct from an empty array,
  // which means the file exists but has no records yet). A line that fails to parse as JSON is
  // skipped rather than aborting the whole read.
  private readStatusJsonl(relPath: string): Record<string, unknown>[] | null {
    const text = this.safeProjectText(relPath);
    if (text === null) return null;
    const records: Record<string, unknown>[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed);
        if (obj && typeof obj === "object") records.push(obj);
      } catch { /* skip malformed line */ }
    }
    return records;
  }

  // Whether questions.md still has at least one unanswered question, per
  // question-elicitation.md's format: a "**Answer:**" marker followed by blank content means
  // that question is still open; content after it means the user answered it.
  private hasOpenQuestion(questionsText: string): boolean {
    const re = /\*\*Answer:\*\*[ \t]*\n((?:.*\n)*?)(?=\n#|\*\*Default:\*\*|$)/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(questionsText))) {
      if (!match[1].trim()) return true;
    }
    return false;
  }

  // Render {{workstatus:<work-folder>}} (folder defaults to "work") as the compact Work Summary
  // strip, in this order: Goal (collapsed to its first line with a <details> expander for the
  // rest), Questions (only while genuinely open), Next (the last "next" record in status.jsonl —
  // earlier ones are superseded history, not shown), Progress (every "progress" record,
  // most-recent-first). Distinct from {{list:type}}: that scans for concept files; this composes
  // goal.md, questions.md, and status.jsonl into one glanceable strip and reacts to what exists.
  private renderWorkstatusBlock(args: string): string {
    const folder = (args.trim() || "work").replace(/^\/+|\/+$/g, "");
    const goalText = this.safeProjectText(`${folder}/goal.md`);
    const statusRecords = this.readStatusJsonl(`${folder}/status.jsonl`);

    const parts: string[] = ['<div class="workstatus-block">'];

    if (goalText === null) {
      parts.push('<p class="list-block-empty"><em>No goal.md — no active Work Package.</em></p>');
    } else {
      // The goal leads the summary; the box opens only when goal.md says more than its goal.
      const { summary, rest } = this.goalParts(goalText);
      const heading = `<strong>Goal</strong> — <span class="workstatus-goal-text">${escHtml(summary)}</span>`;
      parts.push(rest
        ? `<details class="workstatus-goal"><summary>${heading}</summary>${markdownToHtml(rest)}</details>`
        : `<p class="workstatus-goal">${heading}</p>`);
    }

    // Questions (method/metamodel/work/progress/questions.md, mde proceed): <work>/current/questions.md, with the older
    // <work>/questions.md still honored. Only surfaced while a question is genuinely still open.
    const questionsPath = [`${folder}/current/questions.md`, `${folder}/questions.md`]
      .find((candidate) => this.safeProjectText(candidate) !== null) ?? `${folder}/current/questions.md`;
    const questionsText = this.safeProjectText(questionsPath);
    if (questionsText !== null && this.hasOpenQuestion(questionsText)) {
      parts.push(
        '<p class="workstatus-questions">'
        + `<a class="known-object" href="?path=${encodeURIComponent(questionsPath)}" data-workbench-file="${escAttr(questionsPath)}">Questions are waiting</a> — view and answer them.`
        + "</p>",
      );
    }

    // The Current Work's status (<work>/current/status.md, created by init and kept up to date by
    // the AI): shown in full under a "Status" heading, without its own frontmatter or H1 title.
    const currentStatusPath = `${folder}/current/status.md`;
    const currentStatusText = this.safeProjectText(currentStatusPath);
    if (currentStatusText !== null) {
      const statusBody = splitFrontmatter(currentStatusText).body.replace(/^\s*#\s+[^\n]*\n/, "").trim();
      parts.push(
        '<div class="workstatus-current">'
        + `<h3><a class="known-object" href="?path=${encodeURIComponent(currentStatusPath)}" data-workbench-file="${escAttr(currentStatusPath)}">Status</a></h3>`
        + (statusBody ? markdownToHtml(statusBody) : '<p class="list-block-empty"><em>No status recorded yet.</em></p>')
        + "</div>",
      );
    }

    if (statusRecords && statusRecords.length) {
      const progressItems = statusRecords.filter((r) => r.type === "progress");
      const nextRecords = statusRecords.filter((r) => r.type === "next");
      if (nextRecords.length) {
        const currentNext = nextRecords[nextRecords.length - 1];
        const reason = currentNext.reason;
        parts.push(
          '<div class="workstatus-next"><p>'
          + escHtml(String(currentNext.text ?? ""))
          + (reason ? ` <span class="workstatus-evidence">${escHtml(String(reason))}</span>` : "")
          + "</p></div>",
        );
      }
      if (progressItems.length) {
        // Most-recent-first: status.jsonl is append-only (oldest first on disk), but a glance
        // strip should lead with what just happened, not what happened first. Capped to the 5
        // most recent — this is a glance strip, not the full history (status.jsonl itself has
        // every record); a scrollable container is used rather than truncating in case the
        // count grows, but the cap keeps the default view short.
        const WORKSTATUS_PROGRESS_LIMIT = 5;
        const mostRecent = [...progressItems].reverse().slice(0, WORKSTATUS_PROGRESS_LIMIT);
        const rows = mostRecent.map((r) =>
          "<tr>"
          + `<td class="workstatus-progress-at">${escHtml(this.formatStatusAt(r.at))}</td>`
          + `<td>${escHtml(String(r.text ?? ""))}</td>`
          + `<td class="workstatus-evidence">${r.evidence ? escHtml(String(r.evidence)) : ""}</td>`
          + "</tr>",
        ).join("");
        const caption = progressItems.length > WORKSTATUS_PROGRESS_LIMIT
          ? `<p class="workstatus-progress-caption">Showing ${WORKSTATUS_PROGRESS_LIMIT} most recent of ${progressItems.length}.</p>`
          : "";
        parts.push(
          '<div class="workstatus-progress"><table>'
          + "<thead><tr><th>When</th><th>Progress</th><th>Evidence</th></tr></thead>"
          + `<tbody>${rows}</tbody>`
          + "</table>" + caption + "</div>",
        );
      }
    }

    parts.push("</div>");
    return parts.join("");
  }

  // Given a resolved absolute path, finds the entity/use-case it belongs to (if any) — for the
  // Details panel's type badge (fileDetails() below), NOT for anything that needs the runtime
  // plugin's own real attributes/relationships/steps data. Answered by ConceptScanner (a plain
  // frontmatter/JSON `type:` scan), not the runtime plugin's entities/useCases Maps — see
  // ConceptScanner.ts's own header for why: this only needs a name/type/path, which a
  // Markdown-authored entity/use-case (frontmatter `type: entity`, no runtime-readable body)
  // already declares just as validly as a JSON one, even when runtime doesn't (yet) load it.
  private artifactForPath(resolved: string): { kind: "entity" | "use-case"; name: string } | null {
    const { appConfigDir } = this.context;
    const relPath = path.relative(appConfigDir, resolved).split(path.sep).join("/");
    const scanned = this.scanner.scan(["entity", "use-case"]);
    for (const entry of scanned.get("entity") || []) if (entry.path === relPath) return { kind: "entity", name: entry.name };
    for (const entry of scanned.get("use-case") || []) if (entry.path === relPath) return { kind: "use-case", name: entry.name };
    return null;
  }

  // Resolves a request path understanding /api/tree's "kind:name" pseudo-paths the same way
  // getFile does — used by file-details/references, which only had plain appConfigDir-relative
  // resolution before, so opening either panel for a pseudo-path 404'd.
  private sourceFor(type: string, name: string): string | undefined {
    const entry = this.scanner.scan([type]).get(type)?.find(entry => entry.name === name || entry.id === name);
    return entry ? path.join(this.context.appConfigDir, entry.path) : undefined;
  }

  // A Markdown document's relative images (e.g. docs/diagrams/erd.md embedding erd.svg) point at
  // files beside the document, but the page is shown at the Workbench's URL, not the document's —
  // so each relative src is resolved against the document's folder and served via /api/file-raw.
  // An SVG whose items link to specs (a workflow's illustration) is inlined instead, so its links
  // work; they are rewritten from the SVG's folder to the document's.
  private resolveDocImages(html: string, requested: string): string {
    const dir = path.posix.dirname(requested.replace(/\\/g, "/"));
    return html.replace(/<img src="([^"]+)"([^>]*>)/g, (whole, src: string, rest: string) => {
      const target = src.replace(/&amp;/g, "&");
      if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target)) return whole; // absolute, data:, or anchor
      const resolved = path.posix.normalize(path.posix.join(dir, target));
      const inline = this.linkedSvg(resolved, (href) => {
        const hash = href.indexOf("#");
        const file = hash < 0 ? href : href.slice(0, hash);
        const moved = file ? path.posix.relative(dir, path.posix.normalize(path.posix.join(path.posix.dirname(resolved), file))) : "";
        return moved + (hash < 0 ? "" : href.slice(hash));
      });
      if (inline) return `<span class="doc-svg">${inline}</span>`;
      return `<img src="${escAttr(`/api/file-raw?path=${encodeURIComponent(resolved)}&folder=${encodeURIComponent(this.context.appConfigDir)}`)}"${rest}`;
    });
  }

  // A capability overview links its workflows and its data model rather than containing them
  // (method/metamodel/requirements/model/capability.md); shown, it draws them under those headings: each
  // workflow from its Steps table, and the data model page's Mermaid diagram. Nothing is copied
  // into the overview's file, so reading it stays cheap.
  private capabilityDiagrams(raw: string, requested: string, html: string): string {
    const dir = path.posix.dirname(requested.replace(/\\/g, "/"));
    const linksUnder = (heading: string) => {
      const m = raw.replace(/\r\n?/g, "\n").match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
      return [...(m?.[1] || "").matchAll(/\]\(([^)\s#]+\.md)(?:#[^)]*)?\)/g)].map((l) => path.posix.normalize(path.posix.join(dir, l[1])));
    };
    const read = (rel: string) => {
      const file = this.resolveArtifactPath(rel);
      return file && fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    };
    const after = (heading: string, insert: string) => {
      if (!insert) return;
      const re = new RegExp(`(<h[2-4] id="${heading}">[^<]*</h[2-4]>)`);
      html = re.test(html) ? html.replace(re, (h) => h + insert) : html;
    };
    after("workflows", linksUnder("Workflows").map((wf) => {
      const text = read(wf);
      const svg = text && /^type:\s*workflow\s*$/m.test(text) ? workflowSvg(text) : null;
      if (!svg) return "";
      const wfDir = path.posix.dirname(wf);
      const rewrite = (href: string) => {
        const hash = href.indexOf("#");
        const file = hash < 0 ? href : href.slice(0, hash);
        return (file ? path.posix.relative(dir, path.posix.normalize(path.posix.join(wfDir, file))) : "") + (hash < 0 ? "" : href.slice(hash));
      };
      return `<span class="doc-svg workflow-diagram">${sanitizeSvg(svg, svgPrefix(wf), rewrite)}</span>`;
    }).join(""));
    const model = linksUnder("Conceptual Data Model")[0];
    const mermaid = model ? read(model)?.replace(/\r\n?/g, "\n").match(/```mermaid\n([\s\S]*?)```/)?.[1] : null;
    if (mermaid) after("conceptual-data-model", `<pre><code class="language-mermaid">${escHtml(mermaid)}</code></pre>`);
    return html;
  }

  // A link to another concept says, on hover, what that concept is: its description (or the first
  // sentence of its Purpose, Goal, or Definition), from the scanner's cached parse.
  private conceptLinkTitles(html: string, requested: string): string {
    const dir = path.posix.dirname(requested.replace(/\\/g, "/"));
    let byPath: Map<string, { name: string; type: string; description?: string }> | null = null;
    return html.replace(/<a href="([^"#:]+\.md)(#[^"]*)?">/g, (whole, href: string) => {
      if (href.startsWith("/")) return whole;
      byPath ??= new Map([...this.scanner.scan().values()].flat().map((e) => [e.path, e]));
      const target = path.posix.normalize(path.posix.join(dir, href.replace(/&amp;/g, "&")));
      const concept = byPath.get(target);
      if (!concept?.description) return whole;
      return whole.replace(/>$/, ` title="${escAttr(`${concept.name} (${concept.type}): ${concept.description}`)}">`);
    });
  }

  // The design catalog, or a capability design read against it (design-document.ts). The catalog
  // is the nearest catalog.json above the design; a catalog lists which capability designs apply
  // each term.
  private designDocument(parsed: any, raw: string, resolved: string, requested: string): string {
    const readJson = (file: string) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; } };
    // Design only: how each Feature is implemented and verified is the Evidence's, not shown here.
    const project = this.context.appConfigDir;
    // Either form of catalog and design (unified `features`, or older `terms`), by canonical Feature id (feature-catalog.mjs).
    const fc = readFeatureCatalog(project, readJson(path.join(project, "mde.json")) || {});
    const catalogOf = (c: any) => {
      if (!c) return c;
      const n = normalizeCatalog(c, fc);
      return { ...n, terms: Object.fromEntries(Object.entries(n.terms || {}).filter(([, t]: [string, any]) => !t?.auto)) };
    };
    const designOf = (d: any) => (d?.entities ? { ...d, entities: Object.fromEntries(Object.entries(d.entities as Record<string, any>).map(([name, e]) => [name, e && typeof e === "object" ? { ...e, terms: { ...normalizeApplied(e.terms, fc), ...normalizeApplied(e.features, fc) }, operationDesigns: e.operations, operations: e.operations && Object.fromEntries(Object.entries(e.operations as Record<string, any>).map(([op, a]) => [op, normalizeApplied(operationApplied(a), fc)])) } : e])) } : d);
    if (parsed.type === "design-catalog") {
      parsed = catalogOf(parsed);
      const usage = new Map<string, string[]>();
      const capabilities = path.join(path.dirname(resolved), "capabilities");
      if (fs.existsSync(capabilities)) for (const cap of fs.readdirSync(capabilities)) {
        const design = designOf(readJson(path.join(capabilities, cap, "design.json")));
        for (const [name, e] of Object.entries((design?.entities || {}) as Record<string, any>)) {
          const add = (id: string, where: string) => usage.set(id, [...(usage.get(id) || []), where]);
          for (const id of Object.keys(e?.terms || {})) add(id, name);
          for (const [op, applied] of Object.entries((e?.operations || {}) as Record<string, any>)) for (const id of Object.keys(applied || {})) add(id, `${name}.${op}`);
        }
      }
      return renderCatalog(parsed, raw, usage);
    }
    let dir = path.dirname(resolved), catalogFile: string | null = null;
    for (let i = 0; i < 4 && !catalogFile; i++, dir = path.dirname(dir)) if (fs.existsSync(path.join(dir, "catalog.json"))) catalogFile = path.join(dir, "catalog.json");
    // The design view keeps the design vocabulary: a word applied shows its meaning on hover.
    const rawCatalog = catalogFile ? readJson(catalogFile) : null;
    const catalog = rawCatalog ? normalizeCatalog(rawCatalog, fc) : null;
    const href = catalogFile ? path.relative(path.dirname(resolved), catalogFile).split(path.sep).join("/") : null;
    return renderCapabilityDesign(designOf(parsed), raw, catalog, href);
  }

  /**
   * A Gherkin feature file (feature-view.ts), checked against the application's Test Vocabulary,
   * with the newest Cucumber JSON report under the Evidence area that covers it, and its use-case
   * tags linked to the use cases. Areas follow mde.json, as the `mde verify` checks read them.
   */
  private featureDocument(raw: string, resolved: string): string {
    const dir = this.context.appConfigDir;
    const readJson = (file: string) => { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; } };
    const manifest = readJson(path.join(dir, "mde.json")) || {};
    const specs = path.resolve(dir, manifest.specs || "specs");
    const last = latestReport(dir, manifest);
    const results = last ? resultsFromCucumber(last.report, resolved, last.at) : null;
    const useCases = new Map(useCaseFiles(specs).map((f: string) => [path.basename(f, ".md"), f]));
    const catalogFile = path.join(specs, "design", "catalog.json");
    const catalog = readJson(catalogFile);
    const from = (file: string) => path.relative(path.dirname(resolved), file).split(path.sep).join("/");
    // A use case's tag links to the use case; a Feature promise's (@feature:<id>/<promise>) to the Feature in the design catalog.
    const featureOf = (tag: string) => (tag.startsWith("feature:") ? tag.slice(8).split("/")[0] : null);
    const tagLink = (tag: string) => {
      const id = featureOf(tag);
      if (id) return catalog?.features?.[id] ? `${from(catalogFile)}#feature-${id.replace(/[^a-z0-9]+/gi, "-")}` : null;
      const file = useCases.get(tag);
      return file ? from(file) : null;
    };
    const tagTitle = (tag: string) => { const id = featureOf(tag); return id ? catalog?.features?.[id]?.realization || null : null; };
    return renderFeature(raw, { results, tagLink, tagTitle });
  }

  /** A project SVG with links, sanitized for inlining; null for any other image. */
  private linkedSvg(requested: string, rewriteHref?: (href: string) => string): string | null {
    if (path.posix.extname(requested).toLowerCase() !== ".svg") return null;
    const file = this.resolveArtifactPath(requested);
    if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile() || fs.statSync(file).size > 1_000_000) return null;
    const svg = fs.readFileSync(file, "utf8");
    return isLinkedSvg(svg) ? sanitizeSvg(svg, svgPrefix(requested), rewriteHref) : null;
  }

  /** Bytes + content type of an image file inside the project (same path rules as getFile), else null. */
  readImage(requested: string): { buffer: Buffer; contentType: string } | null {
    const resolved = this.resolveArtifactPath(requested);
    if (!resolved || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
    const contentType = IMAGE_CONTENT_TYPES[path.extname(resolved).toLowerCase()];
    return contentType ? { buffer: fs.readFileSync(resolved), contentType } : null;
  }

  private resolveArtifactPath(requested: string): string | null {
    const { root, appConfigDir } = this.context;
    const pseudoMatch = requested.match(/^(entity|use-case):(.*)$/);
    if (pseudoMatch) {
      const [, kind, name] = pseudoMatch;
      const sourceFile = this.sourceFor(kind, name);
      return sourceFile && fs.existsSync(sourceFile) ? sourceFile : null;
    }
    return resolveWithin([root, appConfigDir], appConfigDir, requested);
  }

  // "Derives from" (this file's own outgoing links) / "Referenced by" (other files' incoming
  // links to it) for the Details panel — built from ConceptScanner's own links (real markdown-link
  // scrapes for a .md file, resolved attribute/relationship reference specs for a JSON one; see
  // ConceptScanner.ts's own header) rather than runtime's entities/useCases Maps, the same fix
  // already made for the Graph view (ConceptService.graph()) and for the same reason: the old
  // fileDetails()/references() only ever looked at entities, so a Markdown-authored entity/use-case
  // (or ANY other concept type — a role, a rule, a workflow) showed no links at all whenever
  // runtime was absent or simply hadn't parsed that file. Every concept document is a candidate,
  // not just entities, and links are read from the files themselves, not a parsed schema.
  private scannedLinksFor(relPath: string): { self: { path: string; title: string; type: string } | null; scanned: Map<string, import("./ConceptScanner.ts").ConceptEntry[]> } {
    const scanned = this.scanner.scan();
    for (const entries of scanned.values()) {
      for (const entry of entries) if (entry.path === relPath) return { self: { path: entry.path, title: entry.name, type: entry.type }, scanned };
    }
    return { self: null, scanned };
  }

  private derivesFromFor(relPath: string) {
    const { self, scanned } = this.scannedLinksFor(relPath);
    if (!self) return [];
    const byPath = new Map<string, { name: string; type: string }>();
    for (const entries of scanned.values()) for (const entry of entries) byPath.set(entry.path, { name: entry.name, type: entry.type });
    const entry = [...scanned.values()].flat().find((e) => e.path === relPath)!;
    // A document can link to the same target more than once (two different relationship fields
    // both pointing at the same entity, e.g. "employee" and "validatedBy" both -> Employee) —
    // one row per distinct TARGET here, not one per link, same as the old reference Workbench's
    // derives_from() (built from a Set of forward-link targets, never a raw link list).
    const seen = new Set<string>();
    const unique = entry.links.filter((link) => (seen.has(link) ? false : (seen.add(link), true)));
    return unique.map((link) => ({ path: link, title: byPath.get(link)?.name || link.split("/").pop() || link }));
  }

  private referencedByFor(relPath: string) {
    const { self, scanned } = this.scannedLinksFor(relPath);
    if (!self) return {};
    const byGroup: Record<string, { path: string; title: string }[]> = {};
    for (const entries of scanned.values()) {
      for (const entry of entries) {
        if (entry.path === relPath || !entry.links.includes(relPath)) continue;
        if (!byGroup[entry.type]) byGroup[entry.type] = [];
        byGroup[entry.type].push({ path: entry.path, title: entry.name });
      }
    }
    return byGroup;
  }

  getFile(requested: string) {
    const { rolesFile, appConfigDir, root } = this.context;
    // Pseudo-path handling: entity:/use-case: resolve to the artifact's own JSON; page: renders
    // the page spec's own JSON; roles:<name> resolves one actor's own file when roles is the
    // per-file directory form, or the combined roles file when it's the legacy single-file form.
    const pseudoMatch = requested.match(/^(entity|use-case|page|roles):(.*)$/);
    if (pseudoMatch) {
      const [, kind, name] = pseudoMatch;
      let sourceFile: string | undefined | null = null;
      if (kind === "entity") sourceFile = this.sourceFor("entity", name);
      else if (kind === "use-case") sourceFile = this.sourceFor("use-case", name);
      else if (kind === "page") sourceFile = this.sourceFor("page", name);
      else if (kind === "roles") sourceFile = this.sourceFor("role", name) || rolesFile;
      if (!sourceFile || !fs.existsSync(sourceFile)) return null;
      const raw = fs.readFileSync(sourceFile, "utf8");
      const isRole = kind === "roles" && Boolean(this.sourceFor("role", name));
      let bodyHtml: string, title: string;
      if (sourceFile.endsWith(".md")) {
        // Per-role .md files (frontmatter + headings) already render correctly through the
        // shared markdown pipeline — no artifact-JSON conversion needed.
        bodyHtml = markdownToHtml(raw);
        title = name;
      } else {
        let parsed: any = null; try { parsed = JSON.parse(raw); } catch { /* keep null */ }
        title = kind === "roles" && !isRole ? "Roles" : name;
        bodyHtml = parsed && isArtifactJson(parsed)
          ? markdownToHtml(artifactJsonToMarkdown(parsed, parsed.name))
          : `<pre>${escHtml(parsed ? JSON.stringify(parsed, null, 2) : raw)}</pre>`;
      }
      // A per-file role is its own "role" (singular) type for the spec-header badge/icon,
      // distinct from the "roles" container type, which has no header.
      const artifactType = isRole ? "role" : (kind === "roles" ? null : kind);
      const artifactName = isRole ? name : (kind === "roles" ? null : name);
      const specHeader = this.specHeaderFor(artifactType, artifactName);
      return { path: requested, mode: "markdown", title, html: bodyHtml, raw, version: contentVersion(raw), hasSpecHeader: Boolean(specHeader), specHeaderHtml: specHeader, references: [], artifactType, artifactName };
    }

    const resolved = resolveWithin([root, appConfigDir], appConfigDir, requested);
    if (!resolved) return { error: 400, message: "path must stay within the repository or the application folder" };
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return { error: 404, message: "File not found" };
    const ext = path.extname(resolved).toLowerCase();
    const title = path.basename(resolved, ext);
    // Binary files (see BINARY_EXTENSIONS's own comment) are never decoded as text — a small,
    // fixed-size response instead of reading/escaping/doubling a potentially multi-megabyte file.
    // Images get an <img> pointing at /api/file-raw (the bytes are streamed by the browser, never
    // read here); every other binary type just says what it is and how big, so the doc viewer
    // opens instantly instead of hanging on it.
    if (IMAGE_CONTENT_TYPES[ext]) {
      const stat = fs.statSync(resolved);
      const src = `/api/file-raw?path=${encodeURIComponent(requested)}&folder=${encodeURIComponent(appConfigDir)}`;
      const inline = this.linkedSvg(requested.replace(/\\/g, "/"));
      const html = `<figure class="doc-image${inline ? " doc-svg" : ""}">${inline || `<img src="${escAttr(src)}" alt="${escAttr(path.basename(resolved))}">`}<figcaption>${escHtml(path.basename(resolved))} · ${escHtml(ext)} · ${stat.size.toLocaleString()} bytes</figcaption></figure>`;
      return { path: requested, mode: "image", title, html, raw: "", hasSpecHeader: false, specHeaderHtml: null, references: [], artifactType: null, artifactName: null };
    }
    if (BINARY_EXTENSIONS.has(ext) || looksBinary(resolved)) {
      const stat = fs.statSync(resolved);
      const html = `<p class="empty-state">This is a binary file (${escHtml(ext)}, ${stat.size.toLocaleString()} bytes) and can't be shown as text.</p>`;
      return { path: requested, mode: "binary", title, html, raw: "", hasSpecHeader: false, specHeaderHtml: null, references: [], artifactType: null, artifactName: null };
    }
    const raw = fs.readFileSync(resolved, "utf8");
    let bodyHtml: string, mode: string, artifactType: string | null = null, artifactName: string | null = null;

    if (ext === ".md" || ext === ".mdx") {
      const { tokenized, pending } = this.tokenizeListBlocks(raw);
      bodyHtml = this.resolveDocImages(this.expandListBlocks(markdownToHtml(tokenized), pending), requested);
      mode = "markdown";
      // A real, on-disk .md artifact declares its type in frontmatter, not a parsed JSON
      // `type` field — checked here so use-cases/roles/capabilities/etc. authored as .md get
      // the same icon/type-badge/metamodel-link treatment a .json artifact gets below.
      const { frontmatter } = splitFrontmatter(raw);
      if (isArtifactJson(frontmatter)) { artifactType = frontmatter.type; artifactName = frontmatter.title || frontmatter.name || title; }
      // A workflow's diagram is drawn from its Steps table, under its title (workflow-diagram.ts).
      const workflow = frontmatter?.type === "workflow" ? workflowSvg(raw) : null;
      if (workflow) {
        const diagram = `<span class="doc-svg workflow-diagram">${sanitizeSvg(workflow, svgPrefix(requested))}</span>`;
        bodyHtml = /<\/h[12]>/.test(bodyHtml) ? bodyHtml.replace(/<\/h[12]>/, (end) => end + diagram) : diagram + bodyHtml;
      }
      if (frontmatter?.type === "capability") bodyHtml = this.capabilityDiagrams(raw, requested, bodyHtml);
      bodyHtml = this.conceptLinkTitles(bodyHtml, requested);
    } else if (ext === ".json") {
      let parsed: any = null; try { parsed = JSON.parse(raw); } catch { /* keep null */ }
      const reviewFolder = path.join(appConfigDir, "work", "reviews");
      if (path.dirname(resolved) === reviewFolder && typeof parsed?.id === "string" && Array.isArray(parsed.scope) && parsed.pages && typeof parsed.pages === "object" && !Array.isArray(parsed.pages)) {
        bodyHtml = renderReviewDocument(parsed, raw, (file) => fs.existsSync(path.join(appConfigDir, file)));
        mode = "json";
      } else if (parsed?.type === "design-catalog" || parsed?.type === "capability-design") {
        bodyHtml = this.designDocument(parsed, raw, resolved, requested);
        mode = "json";
      } else if (parsed && isArtifactJson(parsed)) {
        bodyHtml = markdownToHtml(artifactJsonToMarkdown(parsed, parsed.name));
        mode = "markdown";
        if (parsed.type === "entity" || parsed.type === "use-case" || parsed.type === "page") { artifactType = parsed.type; artifactName = parsed.name; }
      } else {
        // Any other JSON: tables for what repeats, a structure for the rest (json-view.ts); a file
        // that is not valid JSON is shown as it is.
        bodyHtml = parsed !== null ? renderJsonView(parsed, raw) : `<pre>${escHtml(raw)}</pre>`;
        mode = "json";
      }
    } else if (ext === ".feature") {
      bodyHtml = this.featureDocument(raw, resolved);
      mode = "feature";
    } else if (ext === ".jsonl") {
      // One JSON object per line — each line can have different fields, so the column set is
      // the union across every line, in first-seen order, rather than a fixed uniform schema.
      const rows = raw.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { "(unparsable line)": l }; } });
      const columns: string[] = [];
      for (const row of rows) for (const key of Object.keys(row)) if (!columns.includes(key)) columns.push(key);
      const cellText = (v: unknown) => {
        if (v === undefined || v === null) return "";
        if (typeof v === "string" && ISO_TIMESTAMP.test(v)) { const d = new Date(v); if (!isNaN(d.getTime())) return d.toLocaleString(); }
        return typeof v === "object" ? JSON.stringify(v) : String(v);
      };
      bodyHtml = rows.length
        ? `<table class="jsonl-table"><thead><tr>${columns.map((c) => `<th>${escHtml(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${columns.map((c) => `<td>${escHtml(cellText(row[c]))}</td>`).join("")}</tr>`).join("")}</tbody></table>`
        : `<p class="empty-state">No records.</p>`;
      mode = "jsonl";
    } else if (isPageFile(resolved) && !path.relative(appConfigDir, resolved).startsWith("..")) {
      // An HTML page in the project is shown rendered, in a sandboxed frame (see page-view.ts);
      // the link opens it on its own. One outside the project folder still shows as source.
      const src = pageViewUrl(appConfigDir, path.relative(appConfigDir, resolved));
      bodyHtml = `<div class="doc-page"><p class="doc-page-bar"><a href="${escAttr(src)}" target="_blank" rel="noopener">Open in a new tab</a></p>`
        + `<iframe class="doc-page-frame" src="${escAttr(src)}" title="${escAttr(path.basename(resolved))}" sandbox="allow-scripts allow-forms allow-popups" style="width:100%;height:75vh;border:1px solid var(--border, #ddd);border-radius:6px;background:#fff"></iframe></div>`;
      mode = "html";
    } else {
      bodyHtml = `<pre>${escHtml(raw)}</pre>`;
      mode = "text";
    }
    // The Evidence area (evidence-view.ts): its package opens as a dashboard, and each report it
    // links carries the Evidence bar.
    const evidence = this.evidencePackage();
    const link = (p: string) => path.relative(path.dirname(resolved), path.join(appConfigDir, p)).split(path.sep).join("/");
    // The Evidence page is built now, from the Goal's Targets and the Specs as they are, whether or
    // not `mde verify` has run: its boxes are pending until a run's results fill them.
    if (ext === ".md" && splitFrontmatter(raw).frontmatter?.type === "evidence-package") {
      let manifest: any = {};
      try { manifest = JSON.parse(fs.readFileSync(path.join(appConfigDir, "mde.json"), "utf8")); } catch { /* no manifest: the default areas */ }
      const outline = evidenceOutline(appConfigDir, manifest);
      // A package mde verify did not write as it is (no fingerprint, or edited since) is not the
      // run's word: its results are not shown, and the page says so.
      const notGenuine = evidence ? this.evidenceNotGenuine(evidence.pkg, raw) : this.evidencePackageMalformed();
      const trusted = notGenuine ? null : evidence?.pkg || null;
      const board = evidenceBoard(outline, trusted) as EvidenceBoard;
      const scope = { scope: outline.goal.scope, strategy: outline.strategy.id ? outline.strategy.title : null, stage: outline.stage, fallback: outline.fallback, slice: outline.slice, dated: outline.dated, goal: { ...outline.goalTargets, file: `${String(manifest?.work || "work").replace(/^\.\//, "")}/targets.json` } } as EvidenceScope;
      bodyHtml = renderEvidenceDashboard(board, scope, trusted, notGenuine ? { reason: notGenuine, rejected: true } : evidence ? this.evidenceStaleness(evidence.pkg, raw) : null, link, bodyHtml);
      mode = "evidence";
    } else if (evidence && !this.evidenceNotGenuine(evidence.pkg, this.safeProjectText(evidence.readme) || "")) {
      const projectPath = path.relative(appConfigDir, resolved).split(path.sep).join("/");
      {
        const bar = renderEvidenceBar(evidence.pkg, projectPath, link, link(evidence.readme));
        if (bar) bodyHtml = bar + bodyHtml;
      }
    }
    const specHeader = this.specHeaderFor(artifactType, artifactName);
    return { path: requested, mode, title, html: bodyHtml, raw, version: contentVersion(raw), hasSpecHeader: Boolean(specHeader), specHeaderHtml: specHeader, references: [], artifactType, artifactName };
  }

  /** The Evidence Package's data (evidence/package.json, written by `mde verify`), or null. */
  private evidencePackage(): { pkg: EvidencePackage; readme: string } | null {
    const dir = this.context.appConfigDir;
    let manifest: any = {};
    try { manifest = JSON.parse(fs.readFileSync(path.join(dir, "mde.json"), "utf8")); } catch { /* no manifest: the default area */ }
    const area = typeof manifest.evidence === "string" && manifest.evidence.trim() ? manifest.evidence : "evidence";
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, area, "package.json"), "utf8"));
      return isEvidencePackage(pkg) ? { pkg, readme: path.posix.join(area.replace(/\\/g, "/").replace(/^\.\//, ""), "README.md") } : null;
    } catch { return null; }
  }

  /**
   * Why the evidence may no longer describe the code: another commit than the one it ran on, or
   * files it describes changed since it was produced (evidenceInputs). Null when it still
   * holds, or when Git cannot say.
   */
  /** When evidence/package.json exists but is not a package `mde verify` writes (a malformed shape), why; else null. */
  private evidencePackageMalformed(): string | null {
    const dir = this.context.appConfigDir;
    let manifest: any = {};
    try { manifest = JSON.parse(fs.readFileSync(path.join(dir, "mde.json"), "utf8")); } catch { /* the default area */ }
    const area = typeof manifest.evidence === "string" && manifest.evidence.trim() ? manifest.evidence : "evidence";
    const file = path.join(dir, area, "package.json");
    if (!fs.existsSync(file)) return null;
    try {
      const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
      return `Its package.json is not one mde verify writes${pkg?.producedBy && pkg.producedBy !== "mde verify" ? ` (it says it was produced by "${pkg.producedBy}")` : ""}.`;
    } catch { return "Its package.json is not valid JSON."; }
  }

  /** Why `mde verify` did not write this Evidence as it is (the fingerprint missing or not matching), or null when it did. */
  private evidenceNotGenuine(pkg: EvidencePackage, readme: string): string | null {
    const unchanged = evidenceUnchanged(readme, pkg);
    if (unchanged === false) return "It was changed after mde verify wrote it.";
    if (unchanged === null) return `It carries no fingerprint from mde verify${(pkg as any).producedBy && (pkg as any).producedBy !== "mde verify" ? ` (it says it was produced by "${(pkg as any).producedBy}")` : ""}: an older run, or written by other means.`;
    return null;
  }

  private evidenceStaleness(pkg: EvidencePackage, readme: string): { reason: string } | null {
    const dir = this.context.appConfigDir;
    // Written whole by mde verify and fingerprinted: a page edited afterwards, or one no run of
    // mde verify fingerprinted, is not the run's word (evidence-fingerprint.mjs).
    const unchanged = evidenceUnchanged(readme, pkg);
    if (unchanged === false) return { reason: "It was changed after mde verify wrote it: what it shows is not what the run found." };
    if (unchanged === null) return { reason: "It carries no fingerprint from mde verify: an older run, or written by other means." };
    try {
      const head = execFileSync("git", ["-C", dir, "rev-parse", "--short", "HEAD"], { encoding: "utf8", timeout: 5000 }).trim();
      if (pkg.commit && head && !head.startsWith(pkg.commit) && !pkg.commit.startsWith(head)) {
        // Commits since then that touch only the Evidence and Work areas (committing the evidence
        // itself, a status note) leave it current; any other file changed, or a commit Git no
        // longer knows, does not.
        const since = changedSinceCommit(dir, pkg.commit);
        if (since === null || since.length) {
          return { reason: `It was produced for commit ${pkg.commit}; the project is now at ${head}${since?.length ? `, with ${since.length} file${since.length === 1 ? "" : "s"} changed since (${since.slice(0, 3).join(", ")}${since.length > 3 ? ", …" : ""})` : ""}.` };
        }
      }
      const produced = new Date(pkg.producedAt).getTime();
      const status = execFileSync("git", ["-C", dir, "status", "--porcelain", "--untracked-files=all"], { encoding: "utf8", timeout: 10000 });
      const counts = evidenceInputs(dir);
      const changed = status.split("\n").map((l) => l.slice(3).replace(/^.* -> /, "").replace(/^"|"$/g, "").trim()).filter(Boolean)
        .filter(counts)
        .filter((p) => { try { return fs.statSync(path.join(dir, p)).mtimeMs > produced; } catch { return true; } });
      if (changed.length) return { reason: `${changed.length} file${changed.length === 1 ? " has" : "s have"} changed since it was produced (${changed.slice(0, 3).join(", ")}${changed.length > 3 ? ", …" : ""}).` };
    } catch { return null; }
    return null;
  }

  // Saves the raw text getFile() returned, back to whatever file it actually came from — a real
  // repo-relative path, or one of the same pseudo-paths getFile understands.
  putFile(requested: string, content: string, expectedVersion: string) {
    const { rolesFile, appConfigDir, root } = this.context;
    const pseudoMatch = requested.match(/^(entity|use-case|page|roles):(.*)$/);
    let target: string | undefined | null = null;
    if (pseudoMatch) {
      const [, kind, name] = pseudoMatch;
      if (kind === "entity") target = this.sourceFor("entity", name);
      else if (kind === "use-case") target = this.sourceFor("use-case", name);
      else if (kind === "page") target = this.sourceFor("page", name);
      else if (kind === "roles") target = this.sourceFor("role", name) || rolesFile;
    } else {
      // Read from the project or the MDE tools (the Method, docs, shared views), but write only
      // the project's own files: a project's editor never changes the installed tools.
      target = resolveWithin(appConfigDir, appConfigDir, requested);
      if (!target && resolveWithin(root, appConfigDir, requested)) return { error: 403, message: "Only the project's own files can be edited here" };
      // Never a file under a dot-folder (.git, .github, .vscode, .claude…): .git/config alone can
      // make git run a command, and the Workbench runs git.
      if (target && path.relative(appConfigDir, target).split(path.sep).slice(0, -1).some((segment) => segment.startsWith("."))) return { error: 403, message: "Files under a dot-folder (.git, .github…) can't be edited here" };
    }
    if (!target || !fs.existsSync(target)) return { error: 404, message: "Not found" };
    // Entity/use-case saves must still be valid, loadable artifacts — a malformed edit would
    // otherwise crash the NEXT server restart's entity/use-case loader, not just this request.
    if (target.endsWith(".json")) {
      let parsed: any;
      try { parsed = JSON.parse(content); } catch { return { error: 400, message: "Not valid JSON" }; }
      const owner = this.artifactForPath(target);
      if (owner?.kind === "entity" && (parsed.type !== "entity" || !parsed.name || !parsed.attributes)) return { error: 400, message: "Invalid entity artifact" };
      if (owner?.kind === "use-case" && (parsed.type !== "use-case" || !parsed.name)) return { error: 400, message: "Invalid use-case artifact" };
    }
    const saved = this.documents.write(target, content, expectedVersion);
    if ("error" in saved) return saved;
    const ext = path.extname(target).toLowerCase();
    let bodyHtml: string;
    if (ext === ".md") bodyHtml = markdownToHtml(content);
    else {
      let parsed: any = null; try { parsed = JSON.parse(content); } catch { /* keep null */ }
      bodyHtml = parsed && isArtifactJson(parsed) ? markdownToHtml(artifactJsonToMarkdown(parsed, parsed.name)) : `<pre>${escHtml(content)}</pre>`;
    }
    return { path: requested, html: bodyHtml, raw: content, version: saved.version };
  }

  // Per-file metadata for the Details panel: type/status/dates/size/tags/referencedBy.
  fileDetails(requested: string) {
    const { appConfigDir } = this.context;
    const resolved = this.resolveArtifactPath(requested);
    if (!resolved || !fs.existsSync(resolved)) return null;
    const stat = fs.statSync(resolved);
    let status = "committed";
    // timeout: execFileSync blocks the whole event loop until git exits — a hung git call would
    // otherwise freeze every request for every open tab, not just this one file's details.
    try { status = execFileSync("git", ["status", "--porcelain", "--", resolved], { cwd: path.dirname(resolved), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10_000 }).trim() ? "uncommitted" : "committed"; }
    catch { /* not a repo, git unavailable, or timed out — default stands */ }
    const relPath = path.relative(appConfigDir, resolved).split(path.sep).join("/");
    const owner = this.artifactForPath(resolved);
    const referencedBy = this.referencedByFor(relPath);
    return {
      path: requested, type: owner?.kind || null, status,
      created: stat.birthtime.toISOString(), modified: Math.floor(stat.mtimeMs / 1000), size: stat.size,
      tags: [], referencedBy,
    };
  }

  // "Derives from" (this file's own outgoing links) — any concept document, not just entities;
  // see scannedLinksFor's own comment for why this no longer reads runtime's entities Map.
  references(requested: string) {
    const { appConfigDir } = this.context;
    const resolved = this.resolveArtifactPath(requested);
    if (!resolved) return { derivesFrom: [] };
    const relPath = path.relative(appConfigDir, resolved).split(path.sep).join("/");
    return { derivesFrom: this.derivesFromFor(relPath) };
  }

  // Commit history via `git log --follow`, from the project's own repository only. A file that
  // belongs to another repository (MDE's own docs or Method, served beside the project) has none
  // here: its commits are MDE's, not the project's.
  fileHistory(requested: string) {
    const { appConfigDir, root } = this.context;
    const resolved = resolveWithin([root, appConfigDir], appConfigDir, requested);
    if (!resolved) return { error: 400, message: "path must stay within the repository or the application folder" };
    let commits: { hash: string; date: string; author: string; subject: string }[] = [];
    const topOf = (dir: string) => {
      try { return path.resolve(execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10_000 }).trim()); } catch { return null; }
    };
    const same = (a: string | null, b: string | null) => Boolean(a && b) && (process.platform === "win32" ? a!.toLowerCase() === b!.toLowerCase() : a === b);
    if (!fs.existsSync(path.dirname(resolved)) || !same(topOf(path.dirname(resolved)), topOf(appConfigDir))) return { commits, outside: true };
    try {
      const format = "%H%x1f%aI%x1f%an%x1f%s";
      const raw = execFileSync("git", ["log", "--follow", "-n", "20", `--format=${format}`, "--", resolved], { cwd: path.dirname(resolved), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10_000 });
      commits = raw.split("\n").filter(Boolean).map((line) => { const [hash, date, author, subject] = line.split("\x1f"); return { hash: hash.slice(0, 7), date, author, subject }; });
    } catch { /* not a repo, or git unavailable — empty history stands */ }
    return { commits };
  }

  // Lets File Viewer recognize a config-declared file that has its own live editor tool
  // (the ERD's diagram.json, the layout editor's layout.json, roles.json) rather than dumping
  // its raw JSON, keyed by resolved absolute path so it works for any app's own configured paths.
  toolFor(requested: string) {
    const resolved = path.resolve(this.context.appConfigDir, requested);
    return { tool: this.context.toolFiles?.[resolved] || null };
  }
}
