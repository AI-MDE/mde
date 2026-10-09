// The application's design, readable (method/metamodel/design/design-catalog.md,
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

/** A capability design, as its entities with the Features and design words they and their operations apply. */
export function renderCapabilityDesign(design: any, raw: string, catalog: Catalog | null, catalogHref: string | null): string {
  const entities = Object.entries(design.entities || {}) as [string, any][];
  const defaults = catalog?.defaults || {};
  const c = (id: string, o: unknown) => chip(id, o, catalog, catalogHref);
  const chips = (applied: unknown) => Object.entries((applied && typeof applied === "object") ? applied as Record<string, unknown> : {}).map(([id, o]) => c(id, o)).join(" ");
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
