// Product Dashboard (manifest-based capability/entity/rule/use-case/workflow status tables) —
// extracted from app.js. No current call site renders it.

import { getJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";

let loadFile = async () => {};

export function init(deps) {
  ({ loadFile } = deps);
}

// ----- Product Dashboard (5 core memory categories) ----------------------
// Renders the five business memory buckets — Capabilities / Entities /
// Business Rules / Use Cases / Workflows — each as a condensed table
// with status icons:
//   ✓ Built     — has src and/or tests and/or db (real implementation)
//   ◐ Specified — only memory and/or docs reference it (design cascade,
//                  no executable artifacts yet)
//   — Orphan    — nothing references it
// Click a row to render the full breakdown in the right panel.

const _PROD_BUCKETS = [
  { label: "Capabilities",   prefix: "specs/requirements/capabilities/" },
  { label: "Entities",       prefix: "specs/requirements/entities/" },
  { label: "Business Rules", prefix: "specs/requirements/rules/" },
  { label: "Use Cases",      prefix: "specs/requirements/usecases/" },
  { label: "Workflows",      prefix: "specs/requirements/workflows/" },
];

function _hasImpl(m, kinds) {
  const impl = m.implemented_by || {};
  return kinds.some((k) => (impl[k] || []).length > 0);
}

function _prodStatus(m) {
  if (_hasImpl(m, ["src", "tests", "db"])) return { mark: "✓", cls: "built", label: "Built" };
  if (_hasImpl(m, ["specs", "docs"])) return { mark: "◐", cls: "spec", label: "Specified" };
  return { mark: "—", cls: "orphan", label: "Orphan" };
}

function _mergeImpl(target, source) {
  for (const [kind, values] of Object.entries(source || {})) {
    if (!Array.isArray(values)) continue;
    const existing = new Set(target[kind] || []);
    for (const value of values) existing.add(value);
    target[kind] = [...existing];
  }
}

function _aggregateCapabilityItems(all) {
  const prefix = "specs/requirements/capabilities/";
  const bySlug = new Map();
  for (const item of all) {
    const spec = item.spec || "";
    if (!spec.startsWith(prefix)) continue;
    const tail = spec.slice(prefix.length);
    const slug = tail.split("/")[0] || "";
    if (!slug || slug.toLowerCase() === "readme.md") continue;
    let aggregate = bySlug.get(slug);
    if (!aggregate) {
      aggregate = {
        spec: `${prefix}${slug}/overview.md`,
        implemented_by: {},
        counts: { implementors: 0 },
      };
      bySlug.set(slug, aggregate);
    }
    _mergeImpl(aggregate.implemented_by, item.implemented_by);
  }
  for (const aggregate of bySlug.values()) {
    aggregate.counts.implementors = Object.values(aggregate.implemented_by || {})
      .reduce((sum, values) => sum + (Array.isArray(values) ? values.length : 0), 0);
  }
  return [...bySlug.values()].sort((a, b) => a.spec.localeCompare(b.spec));
}

function _basename(path) {
  const parts = (path || "").split("/");
  const file = parts[parts.length - 1] || "";
  if (file.toLowerCase() === "overview.md" && parts.length > 1) return parts[parts.length - 2] || "overview";
  return file.replace(/\.md$/, "");
}

function renderProductDashboardHtml(bySpecs) {
  if (!bySpecs || bySpecs.missing) {
    return `<div class="prod-dashboard-empty">No manifest yet. Run any <code>mde go</code> to populate the product dashboard.</div>`;
  }
  const all = (bySpecs.specs_files || []).filter((m) => m.spec && !m.spec.endsWith("/"));
  const out = [`<div class="prod-dashboard">`];
  for (const { label, prefix } of _PROD_BUCKETS) {
    const items = prefix === "specs/requirements/capabilities/"
      ? _aggregateCapabilityItems(all)
      : all.filter((m) => m.spec.startsWith(prefix) && !_basename(m.spec).toLowerCase().startsWith("readme"))
        .sort((a, b) => a.spec.localeCompare(b.spec));
    const built = items.filter((m) => _hasImpl(m, ["src", "tests", "db"])).length;
    const spec  = items.filter((m) => !_hasImpl(m, ["src", "tests", "db"]) && _hasImpl(m, ["specs", "docs"])).length;
    const orph  = items.filter((m) => (m.counts?.implementors ?? 0) === 0).length;
    out.push(`<section class="prod-section">`);
    out.push(`<h3>${escapeHtml(label)} <span class="prod-count">[${items.length}]</span> <span class="prod-summary">${built} built · ${spec} specified · ${orph} orphan</span></h3>`);
    if (items.length === 0) {
      out.push(`<p class="prod-empty">No ${label.toLowerCase()} defined yet.</p>`);
    } else {
      out.push(`<table class="prod-table"><thead><tr><th></th><th>Name</th><th class="num">src</th><th class="num">tests</th><th class="num">db</th><th class="num">docs</th><th class="num">derived</th></tr></thead><tbody>`);
      for (const m of items) {
        const st = _prodStatus(m);
        const impl = m.implemented_by || {};
        const cell = (k) => {
          const n = (impl[k] || []).length;
          return n === 0 ? `<td class="num zero">—</td>` : `<td class="num">${n}</td>`;
        };
        out.push(`<tr class="prod-row" data-mem="${escapeHtml(m.spec)}" title="${escapeHtml(st.label)}"><td><span class="prod-status ${st.cls}">${st.mark}</span></td><td class="name">${escapeHtml(_basename(m.spec))}</td>${cell("src")}${cell("tests")}${cell("db")}${cell("docs")}${cell("specs")}</tr>`);
      }
      out.push(`</tbody></table>`);
    }
    out.push(`</section>`);
  }
  out.push(`</div>`);
  return out.join("");
}

function bindProductDashboard(root) {
  root.querySelectorAll(".prod-row").forEach((row) => {
    row.addEventListener("click", () => {
      const memPath = row.dataset.mem;
      if (memPath) renderProductDetailInPanel(memPath);
    });
    row.addEventListener("dblclick", () => {
      const memPath = row.dataset.mem;
      if (memPath) loadFile(memPath);
    });
  });
}

// Used only by the Product Dashboard below (a separate, still manifest-based
// feature from the file-refs-based Trace tab above) — kept isolated here so
// a missing manifest/by-specs.json degrades to "no manifest entry" rather
// than throwing.
let _prodDashboardBySpecsCache = null;
async function _ensureBySpecsCache() {
  if (_prodDashboardBySpecsCache === null) {
    try { _prodDashboardBySpecsCache = await getJson("/api/by-specs"); }
    catch { _prodDashboardBySpecsCache = { missing: true, specs_files: [] }; }
  }
  return _prodDashboardBySpecsCache;
}

async function renderProductDetailInPanel(memPath) {
  const bm = await _ensureBySpecsCache();
  const m = (bm.specs_files || []).find((x) => x.spec === memPath);
  const sel = document.getElementById("selected");
  if (!sel) return;
  if (!m) {
    sel.innerHTML = `<p class="empty-state">${escapeHtml(memPath)}<br><span class="muted">No manifest entry.</span></p>`;
    return;
  }
  const st = _prodStatus(m);
  const impl = m.implemented_by || {};
  const out = [];
  out.push(`<div class="prod-detail">`);
  out.push(`<div class="prod-detail-head"><span class="prod-status ${st.cls}">${st.mark}</span><strong>${escapeHtml(_basename(m.spec))}</strong></div>`);
  out.push(`<div class="prod-detail-path"><a class="prod-detail-open" href="#" data-mem-open="${escapeHtml(m.spec)}">${escapeHtml(m.spec)}</a></div>`);
  out.push(`<div class="prod-detail-status"><span class="prod-status-pill ${st.cls}">${st.label}</span> · ${m.counts?.implementors ?? 0} implementor(s)</div>`);

  // Implementation (src/tests/db/docs) — what's actually built
  const implKinds = ["src", "tests", "db", "docs"];
  const hasAnyImpl = implKinds.some((k) => (impl[k] || []).length > 0);
  out.push(`<h4>Implementation</h4>`);
  if (!hasAnyImpl) {
    out.push(`<p class="prod-detail-empty muted">Nothing built yet.</p>`);
  } else {
    for (const kind of implKinds) {
      const items = impl[kind] || [];
      if (!items.length) continue;
      out.push(`<div class="prod-group"><div class="prod-group-title">${escapeHtml(kind)} (${items.length})</div><ul class="prod-impl-list">`);
      for (const it of items) {
        const cBy = it.created_by ?? it.implementor ?? "";
        const lBy = it.last_by ?? it.implementor ?? "";
        const plans = cBy === lBy ? `<span class="trace-tag">${escapeHtml(cBy)}</span>` : `<span class="trace-tag">${escapeHtml(cBy)}</span><span class="trace-arrow">→</span><span class="trace-tag">${escapeHtml(lBy)}</span>`;
        out.push(`<li><a class="prod-impl-link" href="#" data-impl-open="${escapeHtml(it.artifact ?? "")}">${escapeHtml(it.artifact ?? "")}</a>${plans}</li>`);
      }
      out.push(`</ul></div>`);
    }
  }

  // Derived memory — design cascade, not implementation
  const derived = impl["specs"] || [];
  out.push(`<h4>Derived memory <span class="muted">(specs that cite this)</span></h4>`);
  if (!derived.length) {
    out.push(`<p class="prod-detail-empty muted">No derived memory.</p>`);
  } else {
    out.push(`<ul class="prod-impl-list">`);
    for (const it of derived) {
      out.push(`<li><a class="prod-impl-link" href="#" data-impl-open="${escapeHtml(it.artifact ?? "")}">${escapeHtml(it.artifact ?? "")}</a></li>`);
    }
    out.push(`</ul>`);
  }

  // Created by + History
  if (m.created_by) {
    const c = m.created_by;
    const ip = c.implementor || {};
    out.push(`<h4>Created by</h4>`);
    out.push(`<p class="prod-created">${escapeHtml(ip.planId ?? "?")}${ip.intent_ref ? ` · ${escapeHtml(ip.intent_ref)}` : ""} · history ${c.history ?? "?"}</p>`);
  }

  out.push(`</div>`);
  sel.innerHTML = out.join("");
  // Wire link clicks: clicking a path opens the file in the center.
  sel.querySelectorAll("[data-mem-open]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); loadFile(a.dataset.memOpen); }));
  sel.querySelectorAll("[data-impl-open]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); loadFile(a.dataset.implOpen); }));
}

export { renderProductDashboardHtml, bindProductDashboard, renderProductDetailInPanel };
