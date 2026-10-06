// The application's design, readable (method/metamodel/design/design-catalog.md,
// capability-design.md): the design catalog as its terms — what each means, how the application
// realizes it, where it applies, and whether it is a default — and a capability design as its
// entities, each with the terms it applies and its operations' terms. A term shows what it means
// on hover and links to its entry in the catalog. The JSON itself stays one click away.
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
type Term = { appliesTo?: string; means?: string; realization?: string; implementedBy?: string; options?: Record<string, string>; adds?: string[]; adopts?: string };
type Catalog = { terms?: Record<string, Term>; defaults?: Record<string, string[]>; description?: string };
const anchor = (id: string) => `term-${id.replace(/[^a-z0-9]+/gi, "-")}`;

function optionsText(options: unknown): string {
  if (!options || typeof options !== "object" || !Object.keys(options).length) return "";
  return Object.entries(options as Record<string, unknown>).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? `(${x.join(", ")})` : String(x))).join(", ") : String(v)}`).join(" · ");
}

function chip(id: string, options: unknown, catalog: Catalog | null, catalogHref: string | null) {
  const term = catalog?.terms?.[id];
  const tip = term ? `${id}: ${term.means}` : `${id}: not a term of the design catalog`;
  const opts = optionsText(options);
  const label = `<code>${esc(id)}</code>${opts ? ` <span class="design-term-options">${esc(opts)}</span>` : ""}`;
  return `<span class="design-term${term ? "" : " design-term-unknown"}" title="${esc(tip)}">${catalogHref && term ? `<a href="${esc(catalogHref)}#${anchor(id)}">${label}</a>` : label}</span>`;
}

/** The design catalog, as its terms grouped by what they apply to, with where each is applied. */
export function renderCatalog(catalog: Catalog, raw: string, usage: Map<string, string[]>): string {
  const terms = Object.entries(catalog.terms || {});
  const defaults = new Set(Object.values(catalog.defaults || {}).flat());
  const groups = ["app", "entity", "attribute", "relationship", "operation"].map((k) => [k, terms.filter(([, t]) => t.appliesTo === k)] as const).filter(([, list]) => list.length);
  return `<section class="design-document">
    <h1>Design catalog</h1>
    ${catalog.description ? `<p class="design-intro">${esc(catalog.description)}</p>` : ""}
    <p>${terms.length} terms · defaults apply to every ${["app", "entity", "operation"].filter((k) => catalog.defaults?.[k]?.length).join(", ")} unless a design says otherwise.</p>
    ${groups.map(([kind, list]) => `<h2>${esc(kind === "app" ? "Application-wide" : `${kind[0].toUpperCase()}${kind.slice(1)} terms`)}</h2>
      <dl class="design-terms">${list.map(([id, t]) => `
        <dt id="${anchor(id)}"><code>${esc(id)}</code>${defaults.has(id) ? ' <span class="design-badge">default</span>' : ""}${t.adopts ? ` <span class="design-badge" title="Adopts the Method's ${esc(t.adopts)} aspect">${esc(t.adopts)}</span>` : ""}</dt>
        <dd>
          <p>${esc(t.means)}</p>
          ${t.options && Object.keys(t.options).length ? `<p class="design-term-meta"><strong>Options:</strong> ${Object.entries(t.options).map(([k, v]) => `<code>${esc(k)}</code> ${esc(v)}`).join("; ")}</p>` : ""}
          ${t.adds?.length ? `<p class="design-term-meta"><strong>Adds columns:</strong> ${t.adds.map((c) => `<code>${esc(c)}</code>`).join(", ")}</p>` : ""}
          <p class="design-term-meta"><strong>Realization:</strong> ${esc(t.realization)}</p>
          <p class="design-term-meta"><strong>Implemented by:</strong> ${t.implementedBy ? `<code>${esc(t.implementedBy)}</code>` : "<em>not yet</em>"}</p>
          <p class="design-term-meta"><strong>Applied by:</strong> ${defaults.has(id) ? "default" : (usage.get(id) || []).map(esc).join(", ") || "<em>nothing yet</em>"}</p>
        </dd>`).join("")}</dl>`).join("")}
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}

/** A capability design, as its entities with the terms they and their operations apply. */
export function renderCapabilityDesign(design: any, raw: string, catalog: Catalog | null, catalogHref: string | null): string {
  const entities = Object.entries(design.entities || {}) as [string, any][];
  const defaults = catalog?.defaults || {};
  const chips = (applied: unknown) => Object.entries((applied && typeof applied === "object") ? applied as Record<string, unknown> : {}).map(([id, o]) => chip(id, o, catalog, catalogHref)).join(" ");
  return `<section class="design-document">
    <h1>${esc(design.capability || "Capability")} design</h1>
    <p class="design-intro">Every entity takes the catalog's defaults (${(defaults.entity || []).map((id) => chip(id, null, catalog, catalogHref)).join(" ") || "none"}) and every operation ${(defaults.operation || []).map((id) => chip(id, null, catalog, catalogHref)).join(" ") || "none"}; below is only what differs.</p>
    ${entities.map(([name, e]) => {
      const ops = Object.entries(e.operations || {}) as [string, unknown][];
      const storage = e.storage ? optionsText({ ...(e.storage.table ? { table: e.storage.table } : {}), ...(e.storage.columns || {}), ...(e.storage.extra || {}) }) : "";
      return `<h2>${esc(name)}</h2>
        ${e.terms && Object.keys(e.terms).length ? `<p>${chips(e.terms)}</p>` : `<p class="design-term-meta">The defaults only.</p>`}
        ${ops.length ? `<table class="design-operations"><thead><tr><th>Operation</th><th>Terms</th></tr></thead><tbody>${ops.map(([op, applied]) => `<tr><td><code>${esc(op)}</code></td><td>${chips(applied)}</td></tr>`).join("")}</tbody></table>` : ""}
        ${storage ? `<p class="design-term-meta"><strong>Storage, where it differs from the convention:</strong> ${esc(storage)}</p>` : ""}`;
    }).join("")}
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}

/** The test vocabulary, as its phrases: the keyword and pattern, what each does, its table, its implementation. */
export function renderTestVocabulary(vocabulary: any, raw: string): string {
  const steps = Object.entries(vocabulary.steps || {}) as [string, any][];
  const order = ["Given", "When", "Then"];
  return `<section class="design-document">
    <h1>Test vocabulary</h1>
    <p class="design-intro">${steps.length} step phrases. Scenarios are written only in these; each phrase is implemented once, for every entity. In a pattern, <code>{Entity}</code> and <code>{operation}</code> are names, <code>{role}</code> a role id, and the other placeholders quoted values.</p>
    ${order.map((k) => {
      const list = steps.filter(([, s]) => s.keyword === k);
      return list.length ? `<h2>${k}</h2><dl class="design-terms">${list.map(([id, s]) => `
        <dt id="${anchor(id)}"><code>${esc(k)} ${esc(s.pattern)}</code></dt>
        <dd>
          <p>${esc(s.means)}</p>
          ${s.table ? `<p class="design-term-meta"><strong>Table:</strong> ${esc(s.table)}</p>` : ""}
          <p class="design-term-meta"><strong>Implemented by:</strong> ${s.implementedBy ? `<code>${esc(s.implementedBy)}</code>` : "<em>not yet</em>"} · <code>${esc(id)}</code></p>
        </dd>`).join("")}</dl>` : "";
    }).join("")}
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}
