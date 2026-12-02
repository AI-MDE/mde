// Small self-contained Markdown-to-HTML renderer — no library, same "no build step" convention
// as the rest of the Workbench. Handles the subset MDE's knowledge docs actually use:
// YAML-style --- frontmatter, #/##/###/#### headings, "- " bullet lists, fenced ``` code blocks,
// `inline code`, plain paragraphs, and GFM-style pipe tables (required by requirements.md's own
// entity/rule authoring format — Attributes/Features/Source tables). Not a general CommonMark
// implementation.

// Not services/dom.js's escapeHtml: apostrophes stay as written in rendered prose.
const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function inlineHtml(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    // ![alt](src) — before links, which would otherwise match its [alt](src) part. The server
    // resolves a relative src against the document's folder (FileService.resolveDocImages).
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => `<img src="${safeUrl(src)}" alt="${alt}">`)
    // [label](url) — url is already HTML-escaped by esc() above (this runs on the whole line's
    // escaped text, not raw markdown), so it is safe inside href=""; a script URL (javascript:,
    // vbscript:, a non-image data:) becomes "#", as in an HTML block (safeUrl).
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => `<a href="${safeUrl(url)}">${label}</a>`);
}

// Inline HTML blocks (a README's <p align="center"><img …></p>, <details>, <br>) — rendered, but
// only through an allow-list: known tags with known attributes, re-emitted from scratch, so no
// event handler, style, script, or iframe survives. A tag outside the list is shown as text,
// never dropped (a spec line like "<entity-name> is …" must stay readable).
const HTML_TAGS = new Set(["p", "div", "span", "img", "br", "hr", "a", "b", "i", "em", "strong", "center", "sub", "sup", "small", "kbd", "code", "pre", "details", "summary", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table", "thead", "tbody", "tr", "th", "td"]);
const HTML_ATTRS = ["src", "href", "alt", "title", "width", "height", "align", "colspan", "rowspan", "open"];
const VOID_TAGS = new Set(["img", "br", "hr"]);
const safeUrl = (v) => (/^\s*(?:javascript|vbscript|data):/i.test(v) && !/^\s*data:image\/(?:png|gif|jpe?g|webp);/i.test(v) ? "#" : v);
const escText = (t) => t.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sanitizeHtml(html) {
  return String(html ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>|([^<]+)|</g, (whole, close, tag, rest, text) => {
    if (text !== undefined) return escText(text);
    if (!tag || !HTML_TAGS.has(tag.toLowerCase())) return esc(whole);
    const name = tag.toLowerCase();
    if (close) return VOID_TAGS.has(name) ? "" : `</${name}>`;
    const found = {};
    for (const m of rest.matchAll(/([a-zA-Z-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>/]+)))?/g)) {
      const attr = m[1].toLowerCase();
      if (HTML_ATTRS.includes(attr)) found[attr] = m[2] ?? m[3] ?? m[4] ?? "";
    }
    // src first: FileService.resolveDocImages recognizes <img src="…"> to resolve relative images.
    const attrs = HTML_ATTRS.filter((a) => a in found)
      .map((a) => ` ${a}="${esc(a === "src" || a === "href" ? safeUrl(found[a]) : found[a])}"`).join("");
    return `<${name}${attrs}${name === "a" && /^\s*https?:/i.test(found.href || "") ? ' target="_blank" rel="noopener"' : ""}>`;
  });
}

const startsHtmlBlock = (line) => {
  const m = line.match(/^\s*<(?:!--|\/?([a-zA-Z][a-zA-Z0-9]*))/);
  return Boolean(m) && (m[1] === undefined || HTML_TAGS.has(m[1].toLowerCase()));
};

// Normalizes CRLF/CR line endings to LF — every regex below is line-anchored ("$" without the
// "s"/"m" flags matches end-of-string or just before a trailing "\n" specifically, never before
// a bare "\r"), so a Windows-saved file's "\r\n" endings silently failed the frontmatter match,
// every heading, and every bullet line, falling through to one giant wall of <p> tags for the
// entire document. Applied once, up front, rather than patched into each regex.
const normalizeLineEndings = text => String(text ?? "").replace(/\r\n?/g, "\n");

// Strips a leading --- ... --- frontmatter block and returns it separately, so callers can
// render it as a small metadata table instead of literal document text.
export function splitFrontmatter(markdown) {
  markdown = normalizeLineEndings(markdown);
  const match = markdown.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) return { frontmatter: null, body: markdown };
  const frontmatter = {};
  let last = null;
  for (const line of match[1].split("\n")) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) { frontmatter[pair[1]] = pair[2]; last = pair[1]; continue; }
    // A nested or list value on the lines below its key ("scope:" then "  capabilities: [a]", or
    // "targets:" then "  - api"): folded into the key's value, so it is shown, not lost.
    const more = last && line.match(/^\s+(?:-\s+)?(.*\S)\s*$/);
    if (more) frontmatter[last] = frontmatter[last] ? `${frontmatter[last]}${/^\s+-\s/.test(line) ? ", " : "; "}${more[1]}` : more[1];
  }
  return { frontmatter, body: markdown.slice(match[0].length) };
}

const title = s => String(s || "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[-_]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
const bullets = lines => lines.filter(Boolean).map(line => `- ${line}`).join("\n") || "- None declared.";
// Heading anchor: same slug shape GitHub-style Markdown renderers use (lowercase, spaces to
// hyphens, punctuation stripped) — a metamodel reference link's #fragment (see metamodelRef
// below) has to land on a real element id, not just scroll to the top of the file.
const slugify = s => String(s || "").toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");

// Splits a pipe-table row into cells, honoring `\|` as a literal pipe (common in a Description
// column, e.g. "yes | no") and tolerating optional leading/trailing pipes ("| a | b |" or "a | b").
function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "");
  return trimmed.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, "|"));
}

// The GFM delimiter row directly under a table header, e.g. "|---|:---|---:|" — also carries
// column alignment (:--- left, ---: right, :---: center), which authored tables rarely use but
// costs nothing to honor since it comes straight from the syntax the delimiter row already has.
function tableDelimiterRow(line) {
  if (!/^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/.test(line)) return null;
  return splitTableRow(line).map(cell => (cell.startsWith(":") && cell.endsWith(":")) ? "center" : cell.endsWith(":") ? "right" : cell.startsWith(":") ? "left" : null);
}

// Viewing rule for a parsed .json file (see file-viewer.js): check the artifact's own `type`
// field, and if a viewer is registered for that type, use it — otherwise fall back to the
// generic JSON viewer. This is an open registry, not a closed if/else on specific type names —
// entity and use-case are registered below because they're the two shapes the runtime runs
// today, not because the file-viewing rule itself knows anything about entities or use cases.
// Adding a third viewable type means one more registerArtifactViewer call, not editing this file.
const artifactViewers = new Map();
const artifactIcons = new Map();
const artifactMetamodelRefs = new Map();
export function registerArtifactViewer(type, toMarkdown, icon, metamodelRef) {
  artifactViewers.set(type, toMarkdown);
  if (icon) artifactIcons.set(type, icon);
  if (metamodelRef) artifactMetamodelRefs.set(type, metamodelRef);
}
export function isArtifactJson(parsed) { return artifactViewers.has(parsed?.type); }
export function artifactJsonToMarkdown(parsed, name) { return artifactViewers.get(parsed?.type)(parsed, name); }
// Icon for a known artifact type (entity/use-case/...), used by the nav tree and File Viewer's
// header to show "[icon] name-without-extension" instead of a raw filename —
// same open-registry shape as the viewers themselves, keyed on the artifact's own `type` field,
// not on filename/extension.
export function artifactIcon(type) { return artifactIcons.get(type) || ""; }
// Where a type's own concept is defined in the Meta-model (mde/method/metamodel/)
// — clicking the "Entity"/"Use Case"/"Page" label in File Viewer's header jumps there, same as
// the reference Workbench's _metamodel_view_url(). { path, anchor } rather than a prebuilt URL,
// since File Viewer builds the actual href (?path=...#...) itself.
export function artifactMetamodelRef(type) { return artifactMetamodelRefs.get(type) || null; }

function entityArtifactMarkdown(e, name) {
  const attrs = Object.entries(e.attributes || {}).map(([n, a]) => {
    const traits = [
      a.type === "reference" ? `reference to ${a.entity}` : a.type,
      a.required ? "required" : "",
      a.generated ? "generated" : "",
      a.readOnly ? "read only" : "",
      a.default !== undefined ? `default: ${a.default}` : "",
    ].filter(Boolean).join(", ");
    return `**${n}** — ${a.description || traits || "No description declared."}${a.description && traits ? ` (${traits})` : ""}`;
  });
  const relationships = [
    ...Object.entries(e.attributes || {}).filter(([, a]) => a.type === "reference").map(([n, a]) => `**${title(n)}** — references ${title(a.entity)} (${a.cardinality || "0..1"})`),
    ...Object.entries(e.relationships || {}).map(([n, c]) => `**${c.label || title(n)}** — ${c.entity} (${c.cardinality || "0..*"}, ${c.ownership || "association"})`),
  ];
  const operations = Object.entries(e.operations || {}).map(([n, o]) => {
    const behavior = o.description || ({ create: "creates a record", get: "retrieves a record", list: "lists records", update: "updates a record", delete: "deletes a record", transition: `applies the ${o.transition || n} transition`, custom: "runs a declared business operation" }[o.action] || o.action || "declared operation");
    return `**${o.label || title(n)}** — ${behavior}${(o.rules || []).length ? `; governed by ${o.rules.join(", ")}` : ""}`;
  });
  const states = e.states?.values ? Object.entries(e.states.values).map(([s, state]) => `**${s}** — ${s === e.states.initial ? "initial state" : state?.terminal ? "terminal state" : state?.description || "available state"}`) : [];
  const rules = Object.entries(e.rules || {}).map(([n, rule]) => `**${title(n)}** — ${rule.description || rule.message || rule.kind || "declared rule"}`);
  return `# ${name || e.name}

### Purpose

${e.description || "No description declared."}

### Attributes

${bullets(attrs)}

### Relationships

${bullets(relationships)}

### Operations

${bullets(operations)}
${states.length ? `\n### States\n\n${bullets(states)}\n` : ""}
${rules.length ? `\n### Rules\n\n${bullets(rules)}\n` : ""}`;
}

function useCaseArtifactMarkdown(u, name) {
  const inputs = Object.entries(u.inputs || {}).map(([n, i]) => `**${n}** — ${i.entity || i.type}${i.required ? " (required)" : ""}`);
  const steps = (u.steps || []).map((step, i) => step.invoke ? `Step ${i + 1}: invoke \`${step.invoke.entity}.${step.invoke.operation}\`${step.title ? ` — ${step.title}` : ""}` : `Step ${i + 1}${step.title ? `: ${step.title}` : ""}`);
  return `# ${name || u.name}

### Purpose

${u.goal || "No goal declared."}

### Inputs

${bullets(inputs)}

### Steps

${bullets(steps)}

### Outcome

${u.outcome || "No outcome declared."}
`;
}

function pageArtifactMarkdown(p, name) {
  const panels = (p.panels || []).map(panel => {
    const kind = panel.kind ? ` (${title(panel.kind)}${panel.entity ? `, ${panel.entity}` : ""})` : "";
    return `**${panel.label || panel.id}**${kind} — ${(panel.fields || []).join(", ") || "no fields declared"}`;
  });
  const operationsByEntity = new Map();
  for (const op of p.operations || []) {
    if (!operationsByEntity.has(op.entity)) operationsByEntity.set(op.entity, []);
    operationsByEntity.get(op.entity).push(op.label || op.name);
  }
  const actions = [...operationsByEntity.entries()].map(([entity, ops]) => `**${entity}** — ${ops.join(", ")}`);
  return `# ${name || p.name}

### Purpose

${p.description || `A ${p.view || ""} view over ${p.entity || "its declared entity"}.`}

### Panels

${bullets(panels)}

### Actions

${bullets(actions)}
`;
}

// Paths here are relative to knowledgeRoot (paths.mjs — the mde/ folder containing method/ and
// docs/), NOT to the app's own directory — how many levels up that actually is varies by how
// deep a project sits (a project directly under the mde/ workspace needs one ../, one nested
// under samples/ needs two, an installed package's own dist/method is a different shape again),
// so a fixed "../mde/method/..." string here was simply wrong for any project that isn't at
// exactly the one nesting depth it assumed (the actual bug behind "clicking the metamodel type
// badge doesn't work" for any project not living directly under mde/). FileService.ts's own
// specHeaderFor() is the one place that turns this knowledgeRoot-relative path into the
// appConfigDir-relative path "?path=" actually needs, using the server's own real knowledgeRoot
// location (paths.mjs) — see that function's own comment for why resolving it there, once, in
// the one place that already knows both real absolute paths, is correct regardless of nesting.

registerArtifactViewer("entity", entityArtifactMarkdown, "🧩", { path: "method/metamodel/requirements/model/entity.md", anchor: null });
registerArtifactViewer("use-case", useCaseArtifactMarkdown, "▶️", { path: "method/metamodel/requirements/behavior/use-case.md", anchor: null });
registerArtifactViewer("page", pageArtifactMarkdown, "🖥️", { path: "method/metamodel/design/page.md", anchor: null });
// Per-role files (see loadRoles' directory form) are already plain markdown with frontmatter —
// nothing to convert — so this only needs to register the icon/metamodel-link half of the
// viewer registry (specHeaderFor in routes.js), not a toMarkdown converter. isArtifactJson()
// only gets called on parsed JSON, and role files here are .md, so a no-op converter is never
// actually invoked; it exists purely to satisfy registerArtifactViewer's shape.
registerArtifactViewer("role", (r, name) => "", "🎭", { path: "method/metamodel/requirements/model/role.md", anchor: null });
// Remaining meta-model vocabulary that, in practice, is authored as markdown+frontmatter rather
// than JSON (no structured toMarkdown conversion needed — same no-op shape as "role" above,
// since routes.js's real-file .md branch renders these through markdownToHtml directly and only
// needs the icon/metamodelRef half of this registry to badge them).
registerArtifactViewer("capability", (r, name) => "", "🧭", { path: "method/metamodel/requirements/model/capability.md", anchor: null });
registerArtifactViewer("domain", (r, name) => "", "🌐", { path: "method/metamodel/requirements/model/domain.md", anchor: null });
registerArtifactViewer("business-rule", (r, name) => "", "⚖️", { path: "method/metamodel/requirements/behavior/business-rule.md", anchor: null });
registerArtifactViewer("api-contract", (r, name) => "", "🔌", { path: "method/metamodel/design/interfaces/api-contract.md", anchor: null });
registerArtifactViewer("data-model", (r, name) => "", "🗄️", { path: "method/metamodel/design/model/data-model.md", anchor: null });
// "architecture" has no dedicated ## Architecture heading in the metamodel docs the way
// Entity/Role/Capability do — it's documented as a whole-file concept (this project's single,
// per-app architecture.json/.md), not a repeatable per-instance type — so this links to the
// file itself with no anchor rather than guessing at a nonexistent fragment.
registerArtifactViewer("architecture", (r, name) => "", "🏛️", { path: "method/metamodel/architecture/README.md", anchor: null });
registerArtifactViewer("diagram", (r, name) => "", "📊", { path: "method/metamodel/shared/diagram.md", anchor: null });

const HEADER_FRONTMATTER = new Set(["type", "title", "id"]);

export function markdownToHtml(markdown) {
  const { frontmatter, body } = splitFrontmatter(markdown);
  const lines = body.split("\n");
  const blocks = [];
  let list = null, code = null;
  const flushList = () => { if (list) { blocks.push(`<ul>${list.map(item => `<li>${inlineHtml(item)}</li>`).join("")}</ul>`); list = null; } };
  // The frontmatter shows everything but what the page's header already shows: its type, title and id
  // (a name, a strategy, a scope, tags… are shown), so a page with only those shows no frontmatter box.
  const extraFrontmatter = frontmatter ? Object.entries(frontmatter).filter(([k]) => !HEADER_FRONTMATTER.has(String(k).toLowerCase())) : [];
  if (extraFrontmatter.length) blocks.push(`<dl class="doc-frontmatter">${extraFrontmatter.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (code !== null) {
      if (line.trim() === "```") { blocks.push(`<pre><code>${code.join("\n")}</code></pre>`); code = null; }
      else code.push(esc(line));
      continue;
    }
    if (line.trim().startsWith("```")) { flushList(); code = []; continue; }
    // A GFM pipe table: a header row containing "|", immediately followed by a delimiter row
    // ("|---|---|" or "---|---"). Both must be present — a lone "|"-containing line is just a
    // paragraph that happens to mention a pipe, not a table.
    const align = line.includes("|") ? tableDelimiterRow(lines[i + 1] ?? "") : null;
    if (align) {
      flushList();
      const header = splitTableRow(line);
      const rows = [];
      // A blank line strictly ends a table under GFM, but a hand-authored spec occasionally
      // leaves a stray blank line between two rows of what is clearly still the same table (see
      // requirements.md's own Attributes/Relationships tables) — tolerate ONE such gap as long
      // as a real row (matching the header's column count) follows, rather than splitting into a
      // rendered table plus a broken trailing "| a | b |" paragraph.
      let j = i + 2;
      while (j < lines.length) {
        if (lines[j].trim() && lines[j].includes("|")) { rows.push(splitTableRow(lines[j])); j++; continue; }
        if (!lines[j].trim() && lines[j + 1] && lines[j + 1].includes("|") && splitTableRow(lines[j + 1]).length === header.length) { j++; continue; }
        break;
      }
      const cell = (tag, text, colIndex) => { const a = align[colIndex]; return `<${tag}${a ? ` style="text-align:${a}"` : ""}>${inlineHtml(text ?? "")}</${tag}>`; };
      const thead = `<thead><tr>${header.map((h, c) => cell("th", h, c)).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows.map(row => `<tr>${header.map((_, c) => cell("td", row[c], c)).join("")}</tr>`).join("")}</tbody>`;
      blocks.push(`<table>${thead}${tbody}</table>`);
      i = j - 1;
      continue;
    }
    // "> quoted" lines: one <blockquote>, its content rendered as Markdown.
    if (/^\s*>/.test(line)) {
      flushList();
      const quoted = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quoted.push(lines[i++].replace(/^\s*> ?/, ""));
      i--;
      blocks.push(`<blockquote>${markdownToHtml(quoted.join("\n"))}</blockquote>`);
      continue;
    }
    // An HTML block, up to the next blank line — sanitized (see sanitizeHtml).
    if (startsHtmlBlock(line)) {
      flushList();
      const html = [];
      while (i < lines.length && lines[i].trim()) html.push(lines[i++]);
      i--;
      blocks.push(sanitizeHtml(html.join("\n")));
      continue;
    }
    const heading = line.match(/^(#{1,4}) (.*)$/);
    const bullet = line.match(/^[-*] (.*)$/);
    if (bullet) { (list ??= []).push(bullet[1]); continue; }
    flushList();
    if (heading) {
      const level = heading[1].length + 1;
      const slug = slugify(heading[2]);
      blocks.push(`<h${level} id="${slug}">${inlineHtml(heading[2])}</h${level}>`);
      continue;
    }
    if (line.trim()) blocks.push(`<p>${inlineHtml(line)}</p>`);
  }
  flushList();
  if (code !== null) blocks.push(`<pre><code>${code.join("\n")}</code></pre>`);
  return blocks.join("\n");
}
