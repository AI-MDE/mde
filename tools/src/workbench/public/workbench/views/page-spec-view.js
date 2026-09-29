// Rendered views over UI-catalog panel-inventory tables and single page specs (## Composition),
// with page screenshots from /api/status/project — extracted from app.js. Called by
// doc-viewer.js after a file renders into #doc.

import { getJson, projectRawUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";

// Page name -> project-relative screenshot path (from projectStatus.ui.screenshots).
// Fetched lazily by renderPanelInventory; read by the UI catalog page view (draw()).
let _pageScreenshots = {};
let _pageScreenshotsLoaded = false;

// Screenshot HTML for a page (by name), or "" when none is available.
function pageScreenshotHtml(pageName) {
  const key = String(pageName || "").replace(/\.md$/, "").trim();
  const rel = _pageScreenshots && _pageScreenshots[key];
  if (!rel) return "";
  const url = projectRawUrl(rel);
  return `<figure class="pi-screenshot">
    <a href="${url}" target="_blank" rel="noopener">
      <img src="${url}" alt="Screenshot of ${escapeHtml(key)}" loading="lazy">
    </a>
  </figure>`;
}

// Panel inventory visualizer (Level 1): when a rendered doc contains a panel-inventory
// table (one row per panel, with Page / Canvas / Panel / Kind / Source / Purpose / Services),
// show it one page at a time — a page selector plus tidy panel tiles — instead of a wide table.
// Pure client-side enhancement over the table the server already rendered; the table stays the
// source of truth and is kept (collapsed) below.
async function renderPanelInventory(doc, path) {
  // Workbench paths can come from Windows project trees; normalize separators
  // before matching page-spec locations so the custom page renderer still runs.
  const p = String(path || "").replace(/\\/g, "/").toLowerCase();
  const headings = [...doc.querySelectorAll("h1,h2,h3")]
    .map((el) => el.textContent.trim().toLowerCase());
  const isPageSpecDoc = headings.includes("page id") && headings.includes("composition");
  const isPageSpec = /\/ui\/pages\/[^/]+\.md$/.test(p) || isPageSpecDoc;
  if (!isPageSpec && !/ui-catalog\.md$|ui-design-summary\.md$/.test(p)) return;
  // Page screenshots live in the project status payload; fetch it once, lazily,
  // on the first UI view that can actually show them.
  if (!_pageScreenshotsLoaded) {
    _pageScreenshotsLoaded = true;
    const status = await getJson("/api/status/project").catch(() => null);
    _pageScreenshots = (status && !status.indexing && status.ui?.screenshots) || {};
  }
  // At a page spec: render just that one page. Use both the conventional path
  // and the template headings so moved/imported page specs still render.
  if (isPageSpec) { renderSinglePageSpec(doc, path); return; }

  for (const table of doc.querySelectorAll("table")) {
    const heads = [...table.querySelectorAll("thead th, tr:first-child th")]
      .map(th => th.textContent.trim().toLowerCase());
    const col = (name) => heads.findIndex(h => h === name || h.startsWith(name));
    const iPage = col("page");
    const iCanvas = col("canvas"), iKind = col("kind"), iSource = col("source"),
          iRoute = col("route"), iServices = col("services"),
          iPanel = col("panel"), iPurpose = col("purpose"),
          iCapability = col("capability"), iRoles = col("role");
    // Accept either a panel-inventory table (has a Panel column) OR a page-set table
    // (Page + Route/Capability) — both can drive the page menu.
    const hasPanels = iPanel >= 0;
    if (iPage < 0 || (!hasPanels && iRoute < 0 && iCapability < 0)) continue;

    // Split a roles cell ("hr-administrator, manager") into a clean list.
    const splitRoles = (s) => String(s || "").split(/[,/]/).map(r => r.trim()).filter(Boolean);

    // Parse data rows into pages -> panels.
    const pages = new Map();
    for (const tr of table.querySelectorAll("tbody tr, tr")) {
      const cells = [...tr.querySelectorAll("td")].map(td => td.textContent.trim());
      if (!cells.length) continue;
      const page = cells[iPage]; if (!page) continue;
      if (!pages.has(page)) {
        pages.set(page, {
          page, route: iRoute >= 0 ? cells[iRoute] : "",
          capability: iCapability >= 0 ? cells[iCapability] : "",
          roles: iRoles >= 0 ? splitRoles(cells[iRoles]) : [],
          canvas: iCanvas >= 0 ? cells[iCanvas] : "", panels: []
        });
      }
      if (hasPanels) {
        pages.get(page).panels.push({
          panel: cells[iPanel],
          kind: iKind >= 0 ? cells[iKind] : "",
          source: iSource >= 0 ? cells[iSource] : "",
          purpose: iPurpose >= 0 ? cells[iPurpose] : "",
          services: iServices >= 0 ? cells[iServices] : "",
        });
      }
    }
    if (pages.size === 0) continue;

    const list = [...pages.values()];
    const wrap = document.createElement("div");
    wrap.className = "panel-inventory";

    // Panel title = just the entity/source name (strip "Entity:"/"Relationship:" prefix).
    const entityOf = (pn) => {
      const s = String(pn.source || "").replace(/^\s*(entity|view|relationship)\s*:\s*/i, "").trim();
      return s || pn.panel;
    };

    // App menu (derived from the catalog): a flat list of pages grouped by capability.
    // Every page is a real page you navigate to — no fake parent/child nesting.
    // The menu can be filtered by role: a page shows for a role when its Roles list
    // includes that role (navigation only — enforcement stays on entity operations).
    const home = list.findIndex(pg => (pg.route || "").trim() === "/");
    const groups = new Map();
    list.forEach((pg, i) => {
      const cap = (pg.capability || "—").trim();
      if (!groups.has(cap)) groups.set(cap, []);
      groups.get(cap).push(i);
    });
    // All roles across the catalog (for the role filter), only if any page declares roles.
    const allRoles = [...new Set(list.flatMap(pg => pg.roles || []))].sort();
    const pageVisibleFor = (pg, role) => !role || (pg.roles || []).includes(role);

    // Build the nav HTML for a given role filter ("" = all roles).
    const buildNav = (role) => {
      let nav = "";
      if (home >= 0 && pageVisibleFor(list[home], role)) {
        nav += `<button class="pi-nav-item pi-nav-home" data-idx="${home}">
          <span class="pi-nav-name">Home</span><span class="pi-nav-route">/</span></button>`;
      }
      for (const [cap, idxs] of groups) {
        const items = idxs.filter(i => i !== home && pageVisibleFor(list[i], role));
        if (!items.length) continue;
        nav += `<div class="pi-nav-group">${escapeHtml(cap)}</div>`;
        for (const i of items) {
          const pg = list[i];
          nav += `<button class="pi-nav-item" data-idx="${i}">
            <span class="pi-nav-name">${escapeHtml((pg.page || "").replace(/\.md$/, ""))}</span>
            ${pg.route ? `<span class="pi-nav-route">${escapeHtml(pg.route)}</span>` : ""}
          </button>`;
        }
      }
      return nav || `<div class="pi-nav-empty">No pages for this role.</div>`;
    };

    const roleFilter = allRoles.length
      ? `<select class="pi-role-filter"><option value="">All roles</option>${
          allRoles.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("")
        }</select>`
      : "";

    wrap.innerHTML = `
      <div class="pi-rendered-badge">◳ Rendered view — app menu &amp; pages derived from the catalog below, not the file itself</div>
      <div class="pi-layout">
        <nav class="pi-nav">
          <div class="pi-nav-title">App Menu</div>
          ${roleFilter ? `<div class="pi-nav-role">View as: ${roleFilter}</div>` : ""}
          <div class="pi-nav-list">${buildNav("")}</div>
        </nav>
        <div class="pi-stage"></div>
      </div>`;

    const stage = wrap.querySelector(".pi-stage");
    const draw = (idx) => {
      const pg = list[idx];
      const fld = (k, v) => v ? `<span class="pi-fld"><span class="pi-fld-k">${k}:</span> ${escapeHtml(v)}</span>` : "";
      const kindLabel = (k) => {
        const v = String(k || "").toLowerCase();
        if (v.startsWith("list")) return "List panel";
        if (v.startsWith("detail")) return "Detail panel";
        return k ? `${k} panel` : "Panel";
      };
      const rows = pg.panels.map(pn => {
        const ref = /reference/i.test(pn.purpose);
        const badge = ref ? "R" : "M";
        const cls = ref ? "pi-ref" : "pi-maint";
        return `<div class="pi-panel ${cls}">
          <span class="pi-badge ${cls}">${badge}</span>
          <span class="pi-panel-name">${escapeHtml(entityOf(pn))}
            <span class="pi-panel-kind">${escapeHtml(kindLabel(pn.kind))}</span></span>
          <div class="pi-fields">
            ${fld("Purpose", pn.purpose)}
            ${fld("Services", pn.services)}
          </div>
        </div>`;
      }).join("");
      stage.innerHTML = `
        <div class="pi-page">
          <div class="pi-page-head">
            <span class="pi-hd"><span class="pi-hd-k">Page:</span> ${escapeHtml((pg.page || "").replace(/\.md$/, ""))}</span>
            <span class="pi-sep">|</span>
            <span class="pi-hd"><span class="pi-hd-k">Canvas:</span> ${escapeHtml(pg.canvas || "—")}</span>
            ${pg.route ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Route:</span> <code>${escapeHtml(pg.route)}</code></span>` : ""}
            ${(pg.roles && pg.roles.length) ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Roles:</span> ${escapeHtml(pg.roles.join(", "))}</span>` : ""}
          </div>
          ${pageScreenshotHtml(pg.page)}
          <div class="pi-panels">${rows || `<div class="pi-pageset-note">Page-set view — panel detail appears once the panel inventory is generated.${pg.capability ? ` Capability: <b>${escapeHtml(pg.capability)}</b>.` : ""}</div>`}</div>
        </div>`;
    };

    // (Re)bind menu clicks; called after the nav list is (re)built by the role filter.
    const navList = wrap.querySelector(".pi-nav-list");
    const bindNav = () => {
      const navBtns = [...navList.querySelectorAll(".pi-nav-item")];
      navBtns.forEach(btn => {
        btn.addEventListener("click", () => {
          navBtns.forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          draw(+btn.dataset.idx);
        });
      });
      if (navBtns[0]) {
        navBtns[0].classList.add("active");
        draw(+navBtns[0].dataset.idx);
      }
      return navBtns.length;
    };
    bindNav();

    // Role filter: rebuild the menu for the chosen role, then re-bind + reset selection.
    const roleSel = wrap.querySelector(".pi-role-filter");
    if (roleSel) {
      roleSel.addEventListener("change", () => {
        navList.innerHTML = buildNav(roleSel.value);
        if (!bindNav()) stage.innerHTML = `<div class="pi-pageset-note">No pages for <b>${escapeHtml(roleSel.value)}</b>.</div>`;
      });
    }

    // Keep the raw table available but collapsed, as the source of truth.
    const details = document.createElement("details");
    details.className = "pi-raw";
    const sum = document.createElement("summary");
    sum.textContent = "Full panel inventory (table)";
    details.appendChild(sum);
    table.replaceWith(wrap);
    wrap.after(details);
    details.appendChild(table);
  }
}

// At a page spec: render just that one page from its ## Composition YAML + metadata.
// Pure client-side enhancement over the rendered markdown; the raw doc stays below.
function renderSinglePageSpec(doc, path) {
  // Find a heading element whose text matches (case-insensitive).
  const headingEl = (name) => [...doc.querySelectorAll("h1,h2,h3")].find(
    el => el.textContent.trim().toLowerCase() === name);
  // Read the text under a heading (first <p>/<li> after it).
  const headText = (name) => {
    const h = headingEl(name);
    if (!h) return "";
    let n = h.nextElementSibling;
    while (n && !/^(P|UL|OL)$/.test(n.tagName)) n = n.nextElementSibling;
    return n ? n.textContent.trim() : "";
  };
  // Grab the first <table>/<ul>/<ol> following a heading, as HTML, until the next heading.
  const sectionBlock = (name, tags) => {
    const h = headingEl(name);
    if (!h) return "";
    let n = h.nextElementSibling;
    while (n && !/^H[1-3]$/.test(n.tagName)) {
      if (tags.includes(n.tagName)) return n.outerHTML;
      n = n.nextElementSibling;
    }
    return "";
  };
  // A collapsible card wrapping a section's content, only when content exists.
  const card = (title, html) => html
    ? `<div class="pi-sec"><div class="pi-sec-head">${escapeHtml(title)}</div><div class="pi-sec-body">${html}</div></div>`
    : "";
  // Gather the Composition source text — tolerant of how it was authored. Prefer the
  // first fenced code block (canonical YAML), but fall back to the plain text under the
  // "## Composition" heading (some specs author it as prose / bold labels / bullets, not
  // a code block). Parse whichever we find with flexible matchers.
  const compositionText = () => {
    const code = doc.querySelector("pre code, pre");
    if (code && /canvas|panel/i.test(code.textContent)) return code.textContent;
    // Fall back: concatenate the rendered text of everything under "## Composition"
    // up to the next heading of the same/higher level.
    const h = [...doc.querySelectorAll("h1,h2,h3")].find(
      el => el.textContent.trim().toLowerCase() === "composition");
    if (!h) return "";
    const stop = h.tagName; // collect siblings until we hit another H1/H2/H3
    let n = h.nextElementSibling, out = [];
    while (n && !(/^H[1-3]$/.test(n.tagName) && n.tagName <= stop)) {
      out.push(n.innerText !== undefined ? n.innerText : n.textContent);
      n = n.nextElementSibling;
    }
    return out.join("\n");
  };
  const src = compositionText();
  if (!/canvas|panel/i.test(src)) return; // not a composition page

  // Flexible parse: accept both the canonical YAML (`- type:`, `- source:`, `kind:`) and
  // the prose form (`**Canvas:** X` / `type: X`, `**Panel: Name**`, `- panelType:`,
  // `- source:`, `- purpose:`, `- services:`, `- operations:`). A panel may also be
  // introduced by its `source:`/`- source:` line alone.
  const canvases = [];
  let curCanvas = null, curPanel = null;
  let namedPanels = false; // true once any explicit "Panel: ..." header is seen (prose format)
  const ensureCanvas = (type) => { curCanvas = { type: (type || "Canvas").trim(), panels: [] }; canvases.push(curCanvas); curPanel = null; };
  const startPanel = (name, source, named) => {
    if (!curCanvas) ensureCanvas("Canvas");
    curPanel = { name: (name || "").trim(), source: (source || name || "").trim() };
    curCanvas.panels.push(curPanel);
    if (named) namedPanels = true;
  };
  const stripBullet = (s) => s.replace(/^\s*[-*]\s*/, "");
  const canvasFor = (type) => {
    const name = (type || "Canvas").trim();
    let canvas = canvases.find((item) => item.type === name);
    if (!canvas) {
      canvas = { type: name, panels: [] };
      canvases.push(canvas);
    }
    return canvas;
  };
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.replace(/\t/g, "  ").replace(/\*\*/g, "").trim();
    if (!line) continue;
    let m;
    // Canvas: "**Canvas:** MultiPanel", "Canvas: X", "type: X", or "- type: X"
    if ((m = line.match(/^(?:-\s*)?(?:canvas|type)\s*:\s*(.+)$/i))) { ensureCanvas(m[1]); continue; }
    // Panel header (prose form): "Panel: Name" — owns every attribute line until the next header.
    if ((m = line.match(/^panel\s*:?\s*(.+)$/i)) && !/^panel\s*type/i.test(line)) { startPanel(m[1], "", true); continue; }
    // source line. In the prose form (named panels), it just sets the current panel's source —
    // never starts a new one. In the canonical YAML form (no "Panel:" headers), `- source:` is
    // what introduces each panel.
    if ((m = stripBullet(line).match(/^source\s*:\s*(.+)$/i))) {
      if (namedPanels) { if (curPanel) curPanel.source = m[1].trim(); }
      else startPanel("", m[1], false);
      continue;
    }
    // Panel attributes (bulleted or plain): kind/panelType/purpose/services/operations
    if (curPanel && (m = stripBullet(line).match(/^(kind|paneltype|purpose|services|operations)\s*:\s*(.+)$/i))) {
      const key = m[1].toLowerCase() === "paneltype" ? "kind" : m[1].toLowerCase();
      curPanel[key] = m[2].replace(/^\[|\]$/g, "").trim();
    }
  }
  const compositionTable = (() => {
    const h = headingEl("composition");
    if (!h) return null;
    let n = h.nextElementSibling;
    while (n && !/^H[1-3]$/.test(n.tagName)) {
      if (n.tagName === "TABLE") return n;
      n = n.nextElementSibling;
    }
    return null;
  })();
  if (compositionTable) {
    // Demo page specs use a composition table instead of fenced YAML; parse
    // that table so the same custom page renderer works for both formats.
    const heads = [...compositionTable.querySelectorAll("thead th, tr:first-child th")]
      .map((th) => th.textContent.trim().toLowerCase());
    const col = (name) => heads.findIndex((h) => h === name || h.startsWith(name));
    const iCanvas = col("canvas");
    const iPanel = col("panel");
    const iKind = col("panel type");
    const iSource = col("source");
    const iPurpose = col("purpose");
    const iServices = col("services");
    for (const tr of compositionTable.querySelectorAll("tbody tr")) {
      const cells = [...tr.querySelectorAll("td")].map((td) => td.textContent.trim());
      if (!cells.length) continue;
      const panelName = iPanel >= 0 ? cells[iPanel] : "";
      const source = iSource >= 0 ? cells[iSource] : "";
      if (!panelName && !source) continue;
      canvasFor(iCanvas >= 0 ? cells[iCanvas] : "").panels.push({
        name: panelName,
        source,
        kind: iKind >= 0 ? cells[iKind] : "",
        purpose: iPurpose >= 0 ? cells[iPurpose] : "",
        services: iServices >= 0 ? cells[iServices] : "",
      });
    }
  }
  // Drop empty placeholder canvases that ended up with no panels.
  for (let i = canvases.length - 1; i >= 0; i--) if (!canvases[i].panels.length) canvases.splice(i, 1);
  if (!canvases.length) return;

  const pageTitle = doc.querySelector("h1")?.textContent?.trim() || "";
  const pageId = headText("page id") || pageTitle || (path.split(/[\\/]/).pop() || "").replace(/\.md$/, "");
  const capability = headText("capability");
  const actor = headText("primary actor");
  const roles = headText("roles");
  const entityOf = (s) => String(s || "").replace(/^\s*(entity|view|relationship)\s*:\s*/i, "").trim();
  const kindLabel = (k) => { const v = String(k || "").toLowerCase(); return v.startsWith("list") ? "List panel" : v.startsWith("detail") ? "Detail panel" : (k ? `${k} panel` : "Panel"); };
  const fld = (k, v) => v ? `<span class="pi-fld"><span class="pi-fld-k">${k}:</span> ${escapeHtml(v)}</span>` : "";

  const canvasHtml = canvases.map(cv => {
    const panels = cv.panels.map(pn => {
      const ref = /reference/i.test(pn.purpose || "");
      const cls = ref ? "pi-ref" : "pi-maint";
      const label = (pn.name && pn.name.trim()) ? pn.name.trim() : entityOf(pn.source);
      return `<div class="pi-panel ${cls}">
        <span class="pi-badge ${cls}">${ref ? "R" : "M"}</span>
        <span class="pi-panel-name">${escapeHtml(label)}
          <span class="pi-panel-kind">${escapeHtml(kindLabel(pn.kind))}</span></span>
        <div class="pi-fields">
          ${fld("Purpose", pn.purpose)}
          ${fld("Services", pn.services)}
          ${fld("Operations", pn.operations)}
        </div>
      </div>`;
    }).join("");
    return `<div class="pi-canvas"><div class="pi-canvas-head">Canvas: <b>${escapeHtml(cv.type)}</b></div>
      <div class="pi-panels">${panels || '<div class="muted">no panels</div>'}</div></div>`;
  }).join("");

  // Pull the descriptive sections so the visual covers most of the page spec, not just composition.
  const purpose = headText("purpose");
  const intent = headText("intent");
  const context = sectionBlock("page context", ["TABLE"]);
  const dataCovered = sectionBlock("data covered", ["TABLE"]);
  const useCases = sectionBlock("supported use cases", ["UL", "OL"]);
  const actions = sectionBlock("actions", ["TABLE", "UL", "OL"]);
  const filters = sectionBlock("filters / search", ["TABLE", "UL", "OL"]) || sectionBlock("filters", ["TABLE", "UL", "OL"]);
  const validation = sectionBlock("validation and business rules", ["TABLE", "UL", "OL"]);
  const states = sectionBlock("page states", ["UL", "OL"]);
  const navIn = sectionBlock("navigation in", ["TABLE"]);
  const navOut = sectionBlock("navigation out", ["TABLE"]);
  const navigation = sectionBlock("navigation", ["TABLE", "UL", "OL"]);

  const wrap = document.createElement("div");
  wrap.className = "panel-inventory";
  wrap.innerHTML = `
    <div class="pi-rendered-badge">◳ Rendered view — this page, derived from the spec below</div>
    <div class="pi-page">
      <div class="pi-page-head">
        <span class="pi-hd"><span class="pi-hd-k">Page:</span> ${escapeHtml(pageId)}</span>
        ${capability ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Capability:</span> ${escapeHtml(capability)}</span>` : ""}
        ${roles ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Roles:</span> ${escapeHtml(roles)}</span>` : (actor ? `<span class="pi-sep">|</span><span class="pi-hd"><span class="pi-hd-k">Actor:</span> ${escapeHtml(actor)}</span>` : "")}
      </div>
      ${purpose ? `<div class="pi-purpose">${escapeHtml(purpose)}${intent && intent !== purpose ? ` <span class="pi-intent">${escapeHtml(intent)}</span>` : ""}</div>` : ""}
      ${card("Page Context", context)}
      ${canvasHtml}
      ${card("Data Covered", dataCovered)}
      ${card("Actions", actions)}
      ${card("Filters / Search", filters)}
      ${card("Validation & Rules", validation)}
      ${card("Page States", states)}
      ${card("Supported Use Cases", useCases)}
      ${navigation ? card("Navigation", navigation) : ""}
      ${(navIn || navOut) ? `<div class="pi-nav-flow">${card("Navigation In", navIn)}${card("Navigation Out", navOut)}</div>` : ""}
    </div>`;

  // Insert the rendered view at the top; keep the full spec below in a collapsed details.
  const container = doc.firstElementChild ? doc : doc;
  const details = document.createElement("details");
  details.className = "pi-raw";
  const sum = document.createElement("summary");
  sum.textContent = "Full page spec";
  details.appendChild(sum);
  // Move existing rendered content into the details, then show the wrap on top.
  while (doc.firstChild) details.appendChild(doc.firstChild);
  doc.appendChild(wrap);
  doc.appendChild(details);
}

export { renderPanelInventory };
