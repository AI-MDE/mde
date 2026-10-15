// A use case in the Entity Data window (entity-data.html), against the live data, as the current
// user and role. A use case written the Method's way (Markdown) has prose for its Flow, so it is
// walked, not run: a wizard, one step at a time. It opens on the use case (goal, actors,
// preconditions, flow), then takes each of its Invoked Entity Operations in the order the use case
// lists them, showing that entity's page in a frame: Create its form, Read its records, Update the
// chosen record's form, and a transition or Delete runs on a record chosen from those it applies
// to, the frame showing the result; it ends on the outcome. The steps are listed in the right
// panel, the current one marked, each one a way back to it. An executable (JSON) use case collects
// its declared inputs and runs through POST /use-cases/<name>/run.
import { getJson, postJson, projectApiUrl, currentUserRequestHeaders } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";

const flat = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

function resolveEntity(model, op) {
  const names = Object.keys(model);
  return names.find((n) => n === op.entity) ?? names.find((n) => flat(n) === flat(op.entity) || flat(n) === flat(op.entityFile)) ?? null;
}
// "Read" is list; "Close" may be split by its target state (closeCompleted, closeCancelled).
function resolveOperations(entity, operation) {
  const ops = entity?.operations || {}, key = flat(operation);
  if (key === "read" || key === "view") return ["list"];
  const exact = Object.keys(ops).find((o) => flat(o) === key);
  if (exact) return [exact];
  return Object.keys(ops).filter((o) => flat(o).startsWith(key));
}
function recordLabel(entity, row) {
  const fields = [].concat(entity.display || "name");
  return fields.map((f) => row._labels?.[f] ?? row[f]).filter(Boolean).join(" ") || String(row[entity.key]);
}
const list = (items) => items?.length ? `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : `<p class="muted">—</p>`;

// stepsPanel: where the wizard lists its steps (the window's right panel).
export async function renderUseCase(doc, name, { stepsPanel } = {}) {
  let useCases, model;
  try { [useCases, model] = await Promise.all([getJson("/use-cases"), getJson("/model")]); }
  catch (err) { doc.innerHTML = `<p class="empty-state">Failed to load the use case: ${escapeHtml(String(err))}</p>`; return; }
  const uc = useCases[name];
  if (!uc) { doc.innerHTML = `<p class="empty-state">Unknown use case: ${escapeHtml(name)}</p>`; return; }
  if (uc.steps) { if (stepsPanel) stepsPanel.innerHTML = ""; await renderExecutable(doc, name, uc, model); }
  else await renderWizard(doc, stepsPanel, name, uc, model);
}

async function renderExecutable(doc, name, uc, model) {
  const field = async (fieldName, spec) => {
    const required = spec.required ? " required" : "";
    if (spec.entity) {
      const rows = await getJson(`/data/${encodeURIComponent(spec.entity)}`).catch(() => []);
      const e = model[spec.entity] || {};
      const options = rows.map((r) => `<option value="${escapeHtml(r[e.key])}">${escapeHtml(recordLabel(e, r))}</option>`).join("");
      return `<label class="notes-field-label">${escapeHtml(fieldName)}<select name="${escapeHtml(fieldName)}" class="notes-select"${required}><option value="">Select…</option>${options}</select></label>`;
    }
    if (spec.type === "enum") return `<label class="notes-field-label">${escapeHtml(fieldName)}<select name="${escapeHtml(fieldName)}" class="notes-select"${required}><option value="">Select…</option>${(spec.values || []).map((v) => `<option>${escapeHtml(v)}</option>`).join("")}</select></label>`;
    return `<label class="notes-field-label">${escapeHtml(fieldName)}<input name="${escapeHtml(fieldName)}" class="roles-actor-name"${required}></label>`;
  };
  const fields = await Promise.all(Object.entries(uc.inputs || {}).map(([n, spec]) => field(n, spec)));
  doc.innerHTML = `
    <div class="types-view uc-walkthrough">
      <header class="types-view-header">
        <h1>${escapeHtml(uc.title || name)}</h1>
        <p class="types-view-subtitle">${escapeHtml(uc.actor || "—")}</p>
      </header>
      <p>${escapeHtml(uc.goal || "")}</p>
      <h3>Inputs</h3>
      <form id="ucRunForm" class="notes-card">${fields.join("")}<button type="submit" class="command-run-btn">Run</button></form>
      <h3>Flow</h3>
      <ol>${(uc.steps || []).map((step) => `<li>${escapeHtml(step.title || (step.invoke ? `Invoke ${step.invoke.operation}` : "Step"))}</li>`).join("")}</ol>
      <h3>Outcome</h3>
      <p>${escapeHtml(uc.outcome || "")}</p>
      <div id="ucRunResult"></div>
    </div>`;
  doc.querySelector("#ucRunForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const result = doc.querySelector("#ucRunResult");
    result.innerHTML = `<p class="muted">Running…</p>`;
    try {
      const response = await postJson(`/use-cases/${encodeURIComponent(name)}/run`, Object.fromEntries(new FormData(event.currentTarget)));
      result.innerHTML = `<p><strong>Completed:</strong> ${escapeHtml(response.outcome || "")}</p>`
        + (response.results || []).map((r) => `<p>✓ Step ${escapeHtml(String(r.step))}. ${escapeHtml(r.title)}</p>`).join("");
    } catch (err) { result.innerHTML = `<p class="empty-state">Failed: ${escapeHtml(String(err))}</p>`; }
  });
}

// ---- The wizard ----------------------------------------------------------------------------
// Its steps are the use case's Flow, one line each, after the use case itself and before its
// outcome. Each line shows the page of the entity it names (as the Method writes them,
// capitalized: "selects Project"; a lowercase "the employee commitment" is prose), by what it does:
// - selects, chooses, reads, identifies: its records, to open the one meant;
// - creates, registers, establishes: its Create form; corrects, updates: the chosen record's form;
//   an operation the use case invokes (approve, close…) or deletes: run on a chosen record;
// - supplies, enters, provides (the actor's input): the form a later line creates or updates, which
//   then shows the saved record;
// - sees, confirms, or names nothing: stays on the record the line before showed.
// Records opened, created, or changed along the way are remembered: they fill the references of a
// later Create form. Invoked operations on an entity no line reaches are offered after the Flow.

const SELECT_VERB = /\b(selects?|chooses?|picks?|identif(y|ies)|finds?|looks? up)\b/i; // the actor's verb, not "the selected Client"
const CREATE_VERB = /\b(creat|regist|add|establish)\w*/i;
const UPDATE_VERB = /\b(updat|edit|correct|chang|amend|revis)\w*/i;
const DELETE_VERB = /\b(delet|remov)\w*/i;
const SUPPLY_VERB = /\b(suppl|enter|provid|fill|complet|propos)\w*/i;
const SEE_VERB = /\b(see|sees|view|confirm|review)\w*/i;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The entities a line names, in the order it names them: "ProjectAssignment", "ProjectAssignments",
// or "Project Assignment" name ProjectAssignment, and "Project" alone does not. Capitalized, as the
// Method writes an entity's name; lowercase only when nothing capitalized is named.
function named(text, names, { anyCase = false } = {}) {
  const found = [];
  for (const n of names) {
    const forms = [n, n.replace(/([a-z0-9])([A-Z])/g, "$1 $2")];
    const hit = forms.map((f) => new RegExp(`\\b${escapeRe(f)}(e?s)?\\b`, anyCase ? "i" : "").exec(text)).filter(Boolean).sort((a, b) => a.index - b.index)[0];
    if (hit) found.push([hit.index, n]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, n]) => n);
}

function invokedOperations(uc, model) {
  const ops = [], problems = [];
  for (const op of uc.operations || []) {
    const entityName = resolveEntity(model, op), entity = entityName && model[entityName];
    if (!entity) { problems.push(`No entity named ${op.entity} in the model.`); continue; }
    const resolved = resolveOperations(entity, op.operation);
    if (!resolved.length) { problems.push(`${entityName} has no operation ${op.operation}.`); continue; }
    for (const operation of resolved) {
      const spec = entity.operations?.[operation] || {};
      ops.push({ entityName, entity, operation, spec, action: spec.action || operation, note: op.note });
    }
  }
  return { ops, problems };
}

const show = (t) => ({ ...t, operation: "show", action: "show" });
const isChange = (t) => t && (t.action === "create" || t.action === "update");

function targetFor(text, ops, model) {
  const names = [...new Set([...ops.map((o) => o.entityName), ...Object.keys(model)])];
  let entities = named(text, names);
  if (!entities.length && !SEE_VERB.test(text)) entities = named(text, names, { anyCase: true });
  if (!entities.length) return null;
  const on = (name) => ops.filter((o) => o.entityName === name);
  const list = (name) => ({ entityName: name, entity: model[name], operation: "list", action: "list" });
  if (SELECT_VERB.test(text)) return list(entities[0]);
  for (const name of entities) {
    const special = on(name).find((o) => !["create", "list", "get", "update", "delete"].includes(o.action) && new RegExp(`\\b${escapeRe(flat(o.operation).slice(0, 5))}`, "i").test(text));
    if (special) return special;
    if (CREATE_VERB.test(text)) { const c = on(name).find((o) => o.action === "create"); if (c) return c; }
    if (UPDATE_VERB.test(text)) { const u = on(name).find((o) => o.action === "update"); if (u) return u; }
    if (DELETE_VERB.test(text)) { const d = on(name).find((o) => o.action === "delete"); if (d) return d; }
  }
  return list(entities[0]);
}

// An enhanced use case (method/features/business-requirements/enhanced-use-case.md) says which
// operations each step runs: the wizard follows that exactly, reading no verbs. A step shows its
// change (create, update, a state change, delete), else what it reads; a step that runs none stays
// on the record the step before showed.
function declaredSteps(uc, model) {
  const problems = [];
  const flow = uc.flowSteps.map((s) => {
    const resolved = [];
    for (const op of s.operations || []) {
      const entityName = resolveEntity(model, op), entity = entityName && model[entityName];
      if (!entity) { problems.push(`Step ${s.n}: no entity named ${op.entity} in the model.`); continue; }
      const names = resolveOperations(entity, op.operation);
      if (!names.length) { problems.push(`Step ${s.n}: ${entityName} has no operation ${op.operation}.`); continue; }
      for (const operation of names) {
        const spec = entity.operations?.[operation] || {};
        resolved.push({ entityName, entity, operation, spec, action: spec.action || operation, note: op.note });
      }
    }
    const target = resolved.find((o) => !["list", "get"].includes(o.action)) || resolved[0] || null;
    return { kind: "flow", n: s.n, title: `${s.n}. ${s.text}`, text: s.text, wait: s.wait, target, also: resolved.filter((o) => o !== target) };
  });
  for (let i = 1; i < flow.length; i++) if (!flow[i].target && flow[i - 1].target) flow[i].target = show(flow[i - 1].target);
  return [{ kind: "start", title: "The use case", problems }, ...flow, { kind: "end", title: "Outcome" }];
}

function wizardSteps(uc, model) {
  if (uc.flowSteps?.some((s) => s.operations?.length)) return declaredSteps(uc, model);
  const { ops, problems } = invokedOperations(uc, model);
  const flow = (uc.flow || []).map((text, i) => ({ kind: "flow", title: `${i + 1}. ${text}`, text, target: targetFor(text, ops, model) }));
  // The actor's input is the form a later line creates or updates; that line then shows the result.
  for (let i = 0; i < flow.length; i++) {
    const step = flow[i];
    if (isChange(step.target) || !(SUPPLY_VERB.test(step.text) || !step.target)) continue;
    const later = flow.slice(i + 1).find((s) => isChange(s.target) && (!step.target || s.target.entityName === step.target.entityName))
      || (!step.target ? null : flow.slice(i + 1).find((s) => isChange(s.target)));
    if (!later) continue;
    step.target = later.target;
    later.target = show(later.target);
  }
  for (let i = 1; i < flow.length; i++) {
    const before = flow[i - 1].target;
    if (before && (!flow[i].target || (SEE_VERB.test(flow[i].text) && !named(flow[i].text, Object.keys(model)).length))) flow[i].target = show(before);
  }
  const shown = new Set(flow.map((s) => s.target?.entityName).filter(Boolean));
  const extra = ops.filter((o) => !["list", "get"].includes(o.action) && !shown.has(o.entityName))
    .map((o) => ({ kind: "flow", title: `${o.entityName} · ${o.operation}`, text: `${o.operation} ${o.entityName}${o.note ? ` (${o.note})` : ""}.`, target: o }));
  return [
    { kind: "start", title: "The use case", problems },
    ...flow, ...extra,
    { kind: "end", title: "Outcome" },
  ];
}

// The entity's page as this window shows it, without its side panels (embed=1); `set` fills a new
// record's fields.
function frameUrl(entityName, { mode, id, set } = {}) {
  const url = new URL(location.href);
  for (const key of [...url.searchParams.keys()]) if (key !== "folder") url.searchParams.delete(key);
  url.searchParams.set("entity", entityName);
  if (mode) url.searchParams.set("mode", mode);
  if (id) url.searchParams.set("id", id);
  for (const [attribute, value] of Object.entries(set || {})) url.searchParams.set(`set.${attribute}`, value);
  url.searchParams.set("embed", "1");
  return url.pathname + url.search;
}
const frame = (entityName, opts) => `<iframe class="uc-frame" title="${escapeHtml(entityName)}" src="${escapeHtml(frameUrl(entityName, opts))}"></iframe>`;

// An enhanced use case's alternatives: "If <condition>: <what happens> → back to 3, or Refused".
const branchList = (branches) => `<ul class="uc-branches">${branches.map((b) => {
  const to = (b.to || []).map((t) => t.outcome ? `<strong>${escapeHtml(t.outcome)}</strong>` : `back to ${t.step}`).join(", or ");
  return `<li>If ${escapeHtml(b.condition)}${b.text ? `: ${escapeHtml(b.text)}` : ""}${to ? ` → ${to}` : ""}</li>`;
}).join("")}</ul>`;

// What an enhanced use case says about a step besides its page: that it waits, the other
// operations it runs, and the alternatives that branch from it.
function stepNotes(uc, step) {
  if (step.kind !== "flow" || step.n === undefined) return "";
  const branches = (uc.branches || []).filter((b) => b.at === step.n);
  const also = (step.also || []).map((o) => `${o.entityName} · ${o.operation}`);
  return [
    step.wait ? `<p class="uc-note">⏸ The use case waits here: act as the role it waits for (Set user) to continue.</p>` : "",
    also.length ? `<p class="uc-note muted">This step also runs: ${escapeHtml(also.join(", "))}.</p>` : "",
    branches.length ? `<div class="uc-note"><strong>Alternatives at this step</strong>${branchList(branches)}</div>` : "",
  ].join("");
}

async function renderWizard(doc, panel, name, uc, model) {
  const steps = wizardSteps(uc, model);
  const visited = new Set();
  const chosen = {}; // entity -> { id, label }: records chosen or created along the way
  let current = 0;

  // What the frame shows when the step is left: a record of an entity is that entity's chosen one.
  async function remember() {
    const frameEl = doc.querySelector(".uc-frame");
    let entity, id;
    try { const u = new URL(frameEl?.contentWindow?.location.href || ""); entity = u.searchParams.get("entity"); id = u.searchParams.get("id"); } catch { return; }
    if (!entity || !id || !model[entity] || chosen[entity]?.id === id) return;
    const row = await getJson(`/data/${encodeURIComponent(entity)}/${encodeURIComponent(id)}`).catch(() => null);
    chosen[entity] = { id, label: row ? recordLabel(model[entity], row) : id };
  }

  function renderPanel() {
    if (!panel) return;
    const picks = Object.entries(chosen);
    panel.innerHTML = `
      <div class="uc-steps">
        <h2>${escapeHtml(uc.title || name)}</h2>
        ${uc.actors?.length ? `<p class="muted">${escapeHtml(uc.actors.join(", "))}</p>` : ""}
        <ol>${steps.map((step, i) => `<li class="${[i === current ? "current" : visited.has(i) ? "visited" : ""].filter(Boolean).join(" ")}"><a href="#" data-uc-step="${i}"${i === current ? ' aria-current="step"' : ""}>${escapeHtml(step.title)}</a></li>`).join("")}</ol>
        ${picks.length ? `<h3>Chosen so far</h3><dl class="uc-chosen">${picks.map(([entity, pick]) => `<dt>${escapeHtml(model[entity]?.label || entity)}</dt><dd>${escapeHtml(pick.label)}</dd>`).join("")}</dl>` : ""}
      </div>`;
    panel.querySelectorAll("[data-uc-step]").forEach((link) => link.addEventListener("click", async (event) => { event.preventDefault(); await go(Number(link.dataset.ucStep)); }));
  }

  // A Create form's references start from the records chosen so far, where that is unambiguous: two
  // references to the same entity (an assessed Employee and a reviewer) are left to the user.
  function prefill(entity) {
    const refs = Object.entries(entity.attributes || {}).filter(([, spec]) => spec.type === "reference");
    const set = {};
    for (const [attribute, spec] of refs) {
      if (chosen[spec.entity] && refs.filter(([, other]) => other.entity === spec.entity).length === 1) set[attribute] = chosen[spec.entity].id;
    }
    return set;
  }

  async function body(step) {
    if (step.kind === "start") return `
      <p>${escapeHtml(uc.goal || uc.description || "")}</p>
      <h3>Preconditions</h3>${list(uc.preconditions)}
      ${uc.input?.length ? `<h3>Input</h3>${list(uc.input)}` : ""}
      <h3>Flow</h3>
      ${uc.flow?.length ? `<ol>${uc.flow.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>` : `<p class="muted">The use case has no Flow.</p>`}
      ${step.problems.length ? `<p class="empty-state">${step.problems.map(escapeHtml).join("<br>")}</p>` : ""}
      <p class="muted">Walk it line by line against the live data, as the current user and role.</p>`;
    if (step.kind === "end") {
      const anyStep = (uc.branches || []).filter((b) => b.at === null);
      if (uc.outcomes?.length) return `
        <ul class="uc-outcomes">${uc.outcomes.map((o) => `<li><strong>${escapeHtml(o.name)}</strong> — ${escapeHtml(o.text)}</li>`).join("")}</ul>
        ${anyStep.length ? `<h3>At any step</h3>${branchList(anyStep)}` : ""}`;
      return `
      <p>${escapeHtml(uc.outcome || "—")}</p>
      ${uc.alternatives?.length ? `<h3>Alternatives</h3>${list(uc.alternatives)}` : ""}`;
    }
    const t = step.target;
    if (!t) return `<p class="muted">Nothing to show in the application for this line.</p>`;
    const pick = chosen[t.entityName];
    if (t.action === "create") return frame(t.entityName, { mode: "edit", set: prefill(t.entity) });
    if (t.action === "show") return frame(t.entityName, pick ? { id: pick.id, mode: "show" } : {});
    if (t.action === "update" && pick) return frame(t.entityName, { id: pick.id, mode: "edit" });
    if (t.action === "list" || t.action === "get") return `${/\b(select|choos|pick|find)\w*/i.test(step.text) ? `<p class="muted">Choose the ${escapeHtml(model[t.entityName]?.label || t.entityName)} here: open its record.</p>` : ""}${frame(t.entityName, pick ? { id: pick.id, mode: "show" } : {})}`;
    const transition = t.action === "transition" ? t.entity.transitions?.[t.spec?.transition || t.operation] : null;
    const rows = (await getJson(`/data/${encodeURIComponent(t.entityName)}`).catch(() => []))
      .filter((row) => !transition || !t.entity.stateAttribute || (transition.from || []).includes(row[t.entity.stateAttribute]));
    const label = t.action === "update" ? "Edit" : t.action === "delete" ? "Delete" : (t.spec?.label || t.operation);
    const options = rows.map((row) => `<option value="${escapeHtml(row[t.entity.key])}"${pick?.id === String(row[t.entity.key]) ? " selected" : ""}>${escapeHtml(recordLabel(t.entity, row))}${t.entity.stateAttribute ? ` · ${escapeHtml(row[t.entity.stateAttribute])}` : ""}</option>`).join("");
    const control = rows.length
      ? `<select class="notes-select" data-uc-record>${options}</select> <button type="button" class="command-run-btn" data-uc-run="${escapeHtml(t.action)}">${escapeHtml(label)}</button>`
      : `<span class="muted">No ${escapeHtml(t.entityName)} record ${transition ? `in ${escapeHtml((transition.from || []).join(" or "))}` : "yet"}.</span>`;
    return `<div class="uc-op-controls">${control}</div><div class="uc-op-result"></div>${frame(t.entityName, pick ? { id: pick.id, mode: "show" } : {})}`;
  }

  async function go(i) { await remember(); await show(i); }

  async function show(i, message = "") {
    current = Math.max(0, Math.min(i, steps.length - 1));
    visited.add(current);
    const step = steps[current], last = current === steps.length - 1;
    renderPanel();
    const heading = step.kind === "start" ? (uc.title || name) : step.kind === "end" ? "Outcome" : step.text;
    doc.innerHTML = `
      <div class="types-view uc-walkthrough uc-wizard">
        <header class="types-view-header">
          <p class="types-view-subtitle">${escapeHtml(uc.title || name)} · ${step.kind === "start" ? escapeHtml((uc.actors || []).join(", ") || "—") : `step ${current} of ${steps.length - 2}`}</p>
          <h1 class="uc-step-text">${escapeHtml(heading)}</h1>
        </header>
        <div class="uc-wizard-body"><p class="muted">Loading…</p></div>
        <div class="uc-wizard-nav">
          <button type="button" class="command-run-btn" data-uc-back${current === 0 ? " disabled" : ""}>← Back</button>
          ${last ? `<button type="button" class="command-run-btn" data-uc-restart>Walk it again</button>` : `<button type="button" class="command-run-btn" data-uc-next>${current === 0 ? "Start" : "Next"} →</button>`}
        </div>
      </div>`;
    doc.querySelector("[data-uc-back]")?.addEventListener("click", () => go(current - 1));
    doc.querySelector("[data-uc-next]")?.addEventListener("click", () => go(current + 1));
    doc.querySelector("[data-uc-restart]")?.addEventListener("click", () => { visited.clear(); for (const k of Object.keys(chosen)) delete chosen[k]; show(0); });
    const target = doc.querySelector(".uc-wizard-body");
    target.innerHTML = stepNotes(uc, step) + await body(step);
    if (message) target.querySelector(".uc-op-result")?.insertAdjacentHTML("beforeend", message);
    target.querySelector("[data-uc-run]")?.addEventListener("click", async (event) => {
      const t = step.target, action = event.currentTarget.dataset.ucRun, id = target.querySelector("[data-uc-record]")?.value;
      if (!id) return;
      if (action === "update") { target.querySelector(".uc-frame").src = frameUrl(t.entityName, { mode: "edit", id }); return; }
      try {
        if (action === "delete") {
          if (!confirm(`Delete this ${t.entityName}?`)) return;
          const res = await fetch(projectApiUrl(`/data/${encodeURIComponent(t.entityName)}/${encodeURIComponent(id)}`), { method: "DELETE", headers: currentUserRequestHeaders() });
          if (!res.ok) throw new Error(await res.text());
          delete chosen[t.entityName];
        } else {
          await postJson(`/api/${encodeURIComponent(t.entityName)}/${encodeURIComponent(t.operation)}`, { id, data: {} });
          const row = await getJson(`/data/${encodeURIComponent(t.entityName)}/${encodeURIComponent(id)}`).catch(() => null);
          chosen[t.entityName] = { id, label: row ? recordLabel(t.entity, row) : id };
        }
        await show(current, `<p>✓ ${escapeHtml(t.operation)} done.</p>`);
      } catch (err) {
        target.querySelector(".uc-op-result").innerHTML = `<p class="empty-state">Failed: ${escapeHtml(String(err.message || err))}</p>`;
      }
    });
  }

  await show(0);
}
