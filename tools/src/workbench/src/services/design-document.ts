// The application's design, readable (method/metamodel/design/design-catalog.md,
// capability-design.md): the design catalog as its terms — what each gives, what it means
// precisely, how the application realizes it, the component that implements it, the scenarios that
// verify it and how they last ran, and where it is applied — and a capability design as its
// entities, each with the terms it and its operations apply. A term shows what it gives and its
// state on hover, and links to its entry in the catalog. Problems the Terms check finds
// (cli/terms-check.mjs) are marked on the term. The JSON itself stays one click away.
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
type Term = { appliesTo?: string | string[]; description?: string; means?: string; realization?: string; implementedBy?: string; options?: Record<string, string>; adds?: string[]; adopts?: string };
type Catalog = { terms?: Record<string, Term>; defaults?: Record<string, string[]>; description?: string };
/** A term's state from the Terms check. */
export type TermState = { implemented: boolean; verified: string; problems: string[]; appliedBy: string[]; scenarios: { file: string; line: number; name: string; status: string }[] };
const anchor = (id: string) => `term-${id.replace(/[^a-z0-9]+/gi, "-")}`;
const VERIFIED: Record<string, string> = { passed: "verified", failed: "verification failed", "not-run": "verification not run", none: "not verified" };
const STATUS: Record<string, string> = { passed: "✅", failed: "❌", "not-run": "⏸️" };

function optionsText(options: unknown): string {
  if (!options || typeof options !== "object" || !Object.keys(options).length) return "";
  return Object.entries(options as Record<string, unknown>).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? `(${x.join(", ")})` : String(x))).join(", ") : String(v)}`).join(" · ");
}

// A chip's state: done (described, implemented, verified), failing, or still open.
function stateClass(state: TermState | undefined) {
  if (!state || !state.appliedBy.length) return "";
  if (!state.problems.length) return " design-term-ok";
  return state.verified === "failed" ? " design-term-failed" : " design-term-open";
}

function chip(id: string, options: unknown, catalog: Catalog | null, catalogHref: string | null, states: Map<string, TermState> | null) {
  const term = catalog?.terms?.[id];
  const state = states?.get(id);
  const status = state ? `\n${VERIFIED[state.verified] || state.verified}${state.problems.length ? ` · ${state.problems.join("; ")}` : ""}` : "";
  const tip = term ? `${id}: ${term.description || term.means || ""}${status}` : `${id}: not a term of the design catalog`;
  const opts = optionsText(options);
  const label = `<code>${esc(id)}</code>${opts ? ` <span class="design-term-options">${esc(opts)}</span>` : ""}`;
  return `<span class="design-term${term ? stateClass(state) : " design-term-unknown"}" title="${esc(tip)}">${catalogHref && term ? `<a href="${esc(catalogHref)}#${anchor(id)}">${label}</a>` : label}</span>`;
}

/**
 * The design catalog, as its terms grouped by what they apply to, with where each is applied and,
 * when the Terms check has looked at the project, its verification. `link` turns a project path
 * into a link from the catalog file.
 */
export function renderCatalog(catalog: Catalog, raw: string, usage: Map<string, string[]>, states: Map<string, TermState> | null = null, link: (projectPath: string) => string = (p) => p): string {
  const terms = Object.entries(catalog.terms || {});
  const defaults = new Set(Object.values(catalog.defaults || {}).flat());
  const groups = ["app", "entity", "attribute", "relationship", "operation"].map((k) => [k, terms.filter(([, t]) => (Array.isArray(t.appliesTo) ? t.appliesTo[0] : t.appliesTo) === k)] as const).filter(([, list]) => list.length);
  const applied = states ? [...states.entries()].filter(([, s]) => s.appliedBy.length) : [];
  const open = applied.filter(([, s]) => s.problems.length);
  const summary = states
    ? `<p class="design-term-summary${open.length ? " design-term-summary-open" : ""}">${applied.length} Features applied: ${applied.length - open.length} described, implemented and verified${open.length ? `; <strong>${open.length} not yet</strong>: ${open.map(([id]) => `<a href="#${anchor(id)}"><code>${esc(id)}</code></a>`).join(", ")}` : ""}.</p>`
    : "";
  const verifiedBy = (id: string, state: TermState) => state.scenarios.length
    ? `<p class="design-term-meta"><strong>Verified by:</strong></p><ul class="design-scenarios">${state.scenarios.map((s) => `<li>${STATUS[s.status] || "❌"} <a href="${esc(link(s.file))}#scenario-${s.line}">${esc(s.name)}</a> <span class="design-term-meta">${esc(s.file.split("/").pop())}:${s.line}</span></li>`).join("")}</ul>`
    : `<p class="design-term-meta"><strong>Verified by:</strong> <em>no scenario tagged <code>@feature:${esc(id)}/&lt;promise&gt;</code></em></p>`;
  return `<section class="design-document">
    <h1>Design catalog</h1>
    ${catalog.description ? `<p class="design-intro">${esc(catalog.description)}</p>` : ""}
    <p>${terms.length} Features and design words · defaults apply to every ${["app", "entity", "operation"].filter((k) => catalog.defaults?.[k]?.length).join(", ")} unless a design says otherwise.</p>
    ${summary}
    ${groups.map(([kind, list]) => `<h2>${esc(kind === "app" ? "Application-wide" : `${kind[0].toUpperCase()}${kind.slice(1)} terms`)}</h2>
      <dl class="design-terms">${list.map(([id, t]) => {
        const state = states?.get(id);
        const used = Boolean(state?.appliedBy.length);
        return `
        <dt id="${anchor(id)}"${state?.problems.length ? ' class="design-term-has-problems"' : ""}><code>${esc(id)}</code>${defaults.has(id) ? ' <span class="design-badge">default</span>' : ""}${t.adopts ? ` <span class="design-badge" title="Adopts the Method's ${esc(t.adopts)} aspect">${esc(t.adopts)}</span>` : ""}${state && used ? ` <span class="design-badge design-verified-${esc(state.verified)}">${esc(VERIFIED[state.verified] || state.verified)}</span>` : ""}</dt>
        <dd>
          ${t.description ? `<p class="design-term-description">${esc(t.description)}</p>` : ""}
          ${state?.problems.length ? `<ul class="design-problems">${state.problems.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
          <p class="design-term-means"><strong>Means:</strong> ${esc(t.means)}</p>
          ${t.options && Object.keys(t.options).length ? `<p class="design-term-meta"><strong>Options:</strong> ${Object.entries(t.options).map(([k, v]) => `<code>${esc(k)}</code> ${esc(v)}`).join("; ")}</p>` : ""}
          ${t.adds?.length ? `<p class="design-term-meta"><strong>Adds columns:</strong> ${t.adds.map((c) => `<code>${esc(c)}</code>`).join(", ")}</p>` : ""}
          <p class="design-term-meta"><strong>Realization:</strong> ${esc(t.realization)}</p>
          <p class="design-term-meta"><strong>Implemented by:</strong> ${t.implementedBy ? `<a href="${esc(link(t.implementedBy))}"><code>${esc(t.implementedBy)}</code></a>${state && !state.implemented ? " <em>(does not exist)</em>" : ""}` : "<em>not yet</em>"}</p>
          ${state && used ? verifiedBy(id, state) : ""}
          <p class="design-term-meta"><strong>Applied by:</strong> ${defaults.has(id) ? "default" : (usage.get(id) || []).map(esc).join(", ") || "<em>nothing yet</em>"}</p>
        </dd>`;
      }).join("")}</dl>`).join("")}
    <details><summary>JSON source</summary><pre>${esc(raw)}</pre></details>
  </section>`;
}

/** A capability design, as its entities with the terms they and their operations apply. */
export function renderCapabilityDesign(design: any, raw: string, catalog: Catalog | null, catalogHref: string | null, states: Map<string, TermState> | null = null): string {
  const entities = Object.entries(design.entities || {}) as [string, any][];
  const defaults = catalog?.defaults || {};
  const c = (id: string, o: unknown) => chip(id, o, catalog, catalogHref, states);
  const chips = (applied: unknown) => Object.entries((applied && typeof applied === "object") ? applied as Record<string, unknown> : {}).map(([id, o]) => c(id, o)).join(" ");
  return `<section class="design-document">
    <h1>${esc(design.capability || "Capability")} design</h1>
    <p class="design-intro">Every entity takes the catalog's defaults (${(defaults.entity || []).map((id) => c(id, null)).join(" ") || "none"}) and every operation ${(defaults.operation || []).map((id) => c(id, null)).join(" ") || "none"}; below is only what differs. Hover a term for what it gives and whether it is verified; it links to its entry in the catalog.</p>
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
