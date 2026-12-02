// The application's design, readable (method/metamodel/design/model/design-catalog.md,
// capability-design.md): the design catalog as the optional Features the application selected, each
// with what it gives and what the application chose for it (realization, parameters, the columns it
// adds) and where it is applied; and a capability design as its entities, each with the Features and
// design words it and its operations apply. Design only: how a Feature is implemented and verified
// belongs to the Evidence, not here. The JSON itself stays one click away.
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
type Feature = { appliesTo?: string | string[]; description?: string; means?: string; realization?: string; parameters?: Record<string, unknown>; adds?: string[]; source?: string };
type Catalog = { terms?: Record<string, Feature>; defaults?: Record<string, string[]>; description?: string };
const anchor = (id: string) => `feature-${id.replace(/[^a-z0-9]+/gi, "-")}`;

function optionsText(options: unknown): string {
  if (!options || typeof options !== "object" || !Object.keys(options).length) return "";
  return Object.entries(options as Record<string, unknown>).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? `(${x.join(", ")})` : String(x))).join(", ") : String(v)}`).join(" · ");
}

function chip(id: string, options: unknown, catalog: Catalog | null, catalogHref: string | null) {
  const feature = catalog?.terms?.[id];
  const tip = feature ? `${id}: ${feature.description || feature.means || ""}` : `${id}: not in the design catalog`;
  const opts = optionsText(options);
  const label = `<code>${esc(id)}</code>${opts ? ` <span class="design-term-options">${esc(opts)}</span>` : ""}`;
  const linked = catalogHref && feature && feature.source !== "vocabulary";
  return `<span class="design-term${feature ? "" : " design-term-unknown"}" title="${esc(tip)}">${linked ? `<a href="${esc(catalogHref)}#${anchor(id)}">${label}</a>` : label}</span>`;
}

/** The design catalog: only the optional Features the application selected, what it chose for each, and where each is applied. */
export function renderCatalog(catalog: Catalog, raw: string, usage: Map<string, string[]>): string {
  const features = Object.entries(catalog.terms || {}).filter(([, f]) => f?.source !== "vocabulary");
  const defaults = new Set(Object.values(catalog.defaults || {}).flat());
  const scopes = ["app", "entity", "operation"].filter((k) => catalog.defaults?.[k]?.length);
  return `<section class="design-document">
    <h1>Design catalog</h1>
    ${catalog.description ? `<p class="design-intro">${esc(catalog.description)}</p>` : ""}
    <p>${features.length} optional Features selected${scopes.length ? ` · defaults apply to every ${scopes.join(", ")} unless a design says otherwise` : ""}.</p>
    <dl class="design-terms">${features.map(([id, f]) => {
      const params = optionsText(f.parameters);
      return `
      <dt id="${anchor(id)}"><code>${esc(id)}</code>${defaults.has(id) ? ' <span class="design-badge">default</span>' : ""}${f.description ? ` <span class="design-term-description">${esc(f.description)}</span>` : ""}</dt>
      <dd>
        ${f.realization ? `<p class="design-term-meta"><strong>Realization:</strong> ${esc(f.realization)}</p>` : ""}
        ${params ? `<p class="design-term-meta"><strong>Parameters:</strong> ${esc(params)}</p>` : ""}
        ${f.adds?.length ? `<p class="design-term-meta"><strong>Adds columns:</strong> ${f.adds.map((c) => `<code>${esc(c)}</code>`).join(", ")}</p>` : ""}
        <p class="design-term-meta"><strong>Applied by:</strong> ${defaults.has(id) ? "default" : (usage.get(id) || []).map(esc).join(", ") || "<em>nothing yet</em>"}</p>
      </dd>`;
    }).join("")}</dl>
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}

/**
 * A capability design. The complete one (capability-design.md: entities as stored, operations as
 * carried out, use cases, pages) is shown as its tables; an older one, as its entities with the
 * Features and design words they and their operations apply.
 */
export function renderCapabilityDesign(design: any, raw: string, catalog: Catalog | null, catalogHref: string | null): string {
  const entities = Object.entries(design.entities || {}) as [string, any][];
  const defaults = catalog?.defaults || {};
  const c = (id: string, o: unknown) => chip(id, o, catalog, catalogHref);
  const chips = (applied: unknown) => Object.entries((applied && typeof applied === "object") ? applied as Record<string, unknown> : {}).map(([id, o]) => c(id, o)).join(" ");
  if (entities.some(([, e]) => e?.attributes)) return renderCompleteDesign(design, raw, chips, defaults, c);
  return `<section class="design-document">
    <h1>${esc(design.capability || "Capability")} design</h1>
    <p class="design-intro">Every entity takes the catalog's defaults (${(defaults.entity || []).map((id) => c(id, null)).join(" ") || "none"}) and every operation ${(defaults.operation || []).map((id) => c(id, null)).join(" ") || "none"}; below is only what differs. Hover a Feature for what it gives; it links to its entry in the catalog.</p>
    ${entities.map(([name, e]) => {
      const ops = Object.entries(e.operations || {}) as [string, unknown][];
      const storage = e.storage ? optionsText({ ...(e.storage.table ? { table: e.storage.table } : {}), ...(e.storage.columns || {}), ...(e.storage.extra || {}) }) : "";
      return `<h2>${esc(name)}</h2>
        ${e.terms && Object.keys(e.terms).length ? `<p>${chips(e.terms)}</p>` : `<p class="design-term-meta">The defaults only.</p>`}
        ${ops.length ? `<table class="design-operations"><thead><tr><th>Operation</th><th>Features</th></tr></thead><tbody>${ops.map(([op, applied]) => `<tr><td><code>${esc(op)}</code></td><td>${chips(applied)}</td></tr>`).join("")}</tbody></table>` : ""}
        ${storage ? `<p class="design-term-meta"><strong>Storage, where it differs from the convention:</strong> ${esc(storage)}</p>` : ""}`;
    }).join("")}
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}

// A path the design gives (`specs/requirements/…`, from the project root) as a link from the design
// file (specs/design/capabilities/<capability>/design.json), with its anchor.
const fromDesign = (p: string) => `../../../../${String(p)}`;
const link = (p: string | undefined, text: string) => (p ? `<a href="${esc(fromDesign(p))}">${esc(text)}</a>` : esc(text));
const codes = (xs: unknown) => (Array.isArray(xs) && xs.length ? xs.map((x) => `<code>${esc(x)}</code>`).join(", ") : "—");
const table = (head: string[], rows: string[][]) => (rows.length ? `<table class="design-operations"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "");
const ruleName = (p: string) => String(p).split("#")[1]?.replace(/-/g, " ") || String(p).split("/").pop()!.replace(/\.md$/, "").replace(/-/g, " ");
const errorText = (e: any) => (e ? `${esc(e.status)} <code>${esc(e.code)}</code>` : "");

/** The complete design: each entity's storage, attributes, relationships, label, states, Features, and operations; then the use cases and the pages. */
function renderCompleteDesign(design: any, raw: string, chips: (applied: unknown) => string, defaults: Record<string, string[]>, c: (id: string, o: unknown) => string): string {
  const entities = Object.entries(design.entities || {}) as [string, any][];
  const useCases = Object.entries(design.useCases || {}) as [string, any][];
  const pages = Object.entries(design.pages || {}) as [string, any][];
  const rules = Object.entries(design.rules || {}) as [string, any][];
  // An enforced rule: by its id in the design's rules (with its title), or, in a design from before, by its file.
  const enforced = (id: string) => design.rules?.[id] ? link(design.rules[id].realizes, design.rules[id].title) : link(id, ruleName(id));
  const titled = (x: any, fallback: string) => (x?.title ? `${esc(x.title)} <code>${esc(fallback)}</code>` : `<code>${esc(fallback)}</code>`);
  return `<section class="design-document">
    <h1>${esc(design.capability || "Capability")} design</h1>
    <p class="design-intro">The complete design of the capability${design.realizes ? `, realizing ${link(design.realizes, "its requirements")}` : ""}: ${entities.length} entit${entities.length === 1 ? "y" : "ies"} as stored and their operations as carried out, ${useCases.length} use case${useCases.length === 1 ? "" : "s"}, ${pages.length} page${pages.length === 1 ? "" : "s"}. Every entity also takes the catalog's defaults (${(defaults.entity || []).map((id) => c(id, null)).join(" ") || "none"}).</p>
    ${entities.map(([name, e]) => {
      const attrs = Object.entries(e.attributes || {}) as [string, any][];
      const rels = Object.entries(e.relationships || {}) as [string, any][];
      const extra = Object.entries(e.extra || {}) as [string, any][];
      const ops = Object.entries(e.operationDesigns || e.operations || {}) as [string, any][];
      return `<h2>${esc(e.title || name)}${e.title && e.title !== name ? ` <code>${esc(name)}</code>` : ""}</h2>
        ${e.description ? `<p>${esc(e.description)}</p>` : ""}
        <p class="design-term-meta">Realizes ${link(e.realizes, name)} · table <code>${esc(e.storage?.table || "")}</code> · labelled by ${codes(e.label)}</p>
        <h3>Attributes</h3>
        ${table(["Attribute", "Business type", "Column", "Type", "Nullable", "Key", "Check"], attrs.map(([a, x]) => [`${titled(x, a)}${x.description ? `<br><span class="design-term-meta">${esc(x.description)}</span>` : ""}`, `${esc(x.businessType || "")}${x.values ? `: ${codes(x.values)}` : ""}`, `<code>${esc(x.column)}</code>`, esc(x.type), x.nullable ? "yes" : "no", esc(x.key || ""), x.check ? `<code>${esc(x.check)}</code>` : ""]))}
        ${extra.length ? table(["Extra column", "Type", "Added by"], extra.map(([col, x]) => [`<code>${esc(col)}</code>`, esc(x?.type || ""), esc(x?.feature || x)])) : ""}
        ${rels.length ? `<h3>Relationships</h3>${table(["Relationship", "Column", "References", "Nullable", "On delete", "Indexed"], rels.map(([r, x]) => [titled(x, r), `<code>${esc(x.column)}</code>`, esc(x.references), x.nullable ? "yes" : "no", esc(x.onDelete || ""), x.index ? "yes" : "no"]))}` : ""}
        ${e.states ? `<h3>States</h3><p>Held by <code>${esc(e.states.attribute)}</code>: ${codes(e.states.values)}, starting <code>${esc(e.states.initial)}</code>.</p>${table(["From", "To", "By"], (e.states.transitions || []).map((t: any) => [esc(t.from), esc(t.to), `<code>${esc(t.operation)}</code>`]))}` : ""}
        ${e.terms && Object.keys(e.terms).length ? `<p><strong>Features:</strong> ${chips(e.terms)}</p>` : ""}
        ${ops.length ? `<h3>Operations</h3>${table(["Operation", "Takes", "Gives", "Locks, calls, writes", "Enforces", "Fails", "Why"], ops.map(([op, o]) => [
          titled(o, op),
          codes(o?.inputs),
          esc(o?.outputs || ""),
          [o?.locks?.entities?.length ? `locks ${codes(o.locks.entities)}` : "", o?.calls?.length ? `calls ${codes(o.calls)}` : "", o?.writes?.length ? `writes ${codes(o.writes)}` : "", o?.delegates?.to ? `delegates to <code>${esc(o.delegates.to)}</code>` : "", o?.features ? chips(o.features) : ""].filter(Boolean).join("<br>") || "—",
          (o?.enforces || []).map((x: any) => `${enforced(x.rule)} (${esc(x.where)}) → ${errorText(x.refusal)}`).join("<br>") || "—",
          (o?.failures || []).map((x: any) => `${esc(x.when)} → ${errorText(x)}`).join("<br>") || "—",
          esc(o?.why || ""),
        ]))}` : ""}`;
    }).join("")}
    ${rules.length ? `<h2>Rules</h2>${table(["Rule", "Statement", "On", "Evaluated", "Message"], rules.map(([id, r]) => [`${link(r.realizes, r.title || id)} <code>${esc(id)}</code>`, esc(r.text || ""), `<code>${esc(r.entity || "")}</code>`, r.kind === "code" ? (r.method ? `by its Entity Class: <code>${esc(r.entity)}.${esc(r.method)}</code>` : "by the application's code") : r.kind === "unique" ? `unique: ${codes(r.attributes)}` : `${esc(r.kind)}: ${[r.when ? `when <code>${esc(JSON.stringify(r.when))}</code>` : "", r.forbid ? `forbids <code>${esc(JSON.stringify(r.forbid))}</code>` : ""].filter(Boolean).join(", ")}`, esc(r.message || "")]))}` : ""}
    ${useCases.length ? `<h2>Use cases</h2>${table(["Use case", "Goal and steps", "Actors", "Operations", "Pages"], useCases.map(([id, u]) => [link(u.realizes, u.title || id), `${esc(u.goal || "")}${u.steps?.length ? `<ol>${u.steps.map((st: string) => `<li>${esc(st)}</li>`).join("")}</ol>` : ""}${u.alternatives?.length ? `<p class="design-term-meta">${u.alternatives.map(esc).join("<br>")}</p>` : ""}`, codes(u.actors), codes(u.operations), codes(u.pages)]))}` : ""}
    ${pages.length ? `<h2>Pages</h2>${table(["Page", "Route", "Kind", "For", "Roles", "Fields", "Actions", "Links to"], pages.map(([id, p]) => [link(p.realizes, p.title || id), `<code>${esc(p.route)}</code>`, esc(p.kind), esc(p.useCase || p.entity || ""), codes(p.roles), codes(p.fields), codes(p.actions), codes(p.links)]))}` : ""}
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}
