// MDE Start Wizard — the browser front-end for creating a new application when the Workbench
// is started against a folder with no mde.json (see routes/wizard.ts, which shares its actual
// file-writing logic with `mde init`'s terminal prompts via framework/scripts/
// app-scaffold.mjs). Vanilla JS, no build step, no framework — same convention as the rest of
// this Workbench's client code.

const STEP_LABELS = ["Application", "Architecture", "Tech Stack", "Git", "Goal & Strategy", "Review & Go"];

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function wizardUrl(url) {
  const folder = new URL(location.href).searchParams.get("folder");
  if (!folder) return url;
  const target = new URL(url, location.origin);
  target.searchParams.set("folder", folder);
  target.searchParams.set("setup", "1");
  return target.href;
}

async function getJson(url) {
  const res = await fetch(wizardUrl(url));
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `${res.status}`);
  return res.json();
}
async function postJson(url, data) {
  const res = await fetch(wizardUrl(url), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `${res.status}`);
  return body;
}

// state.answers is the single source of truth for every step's collected input; each step
// module reads/writes it directly (all state lives here, not scattered across the DOM) and
// renderReview()/submit() read the same shape create() on the server expects.
const state = {
  step: 0,
  maxStepReached: 0,
  setup: null, // GET /wizard/setup response, fetched once
  answers: {
    name: "", requirements: "", inputs: [], goal: "", goalCustom: false,
    strategy: null, architecture: null, stack: null,
    gitOptions: { mode: "none", branch: "", commit: true },
  },
  error: null,
  done: null, // the /wizard/create response, once submitted
};

function setStep(n) {
  // the Tech Stack step (2) is the architecture's when it names one: passed over, either way
  if (n === 2 && architectureStack()) n = n > state.step ? 3 : 1;   // one stack, chosen by the architecture: not asked
  state.step = n;
  state.maxStepReached = Math.max(state.maxStepReached, n);
  render();
}

// ---- Step 1: Application ----------------------------------------------------------------

// Input files (documents, spreadsheets, notes) are copied into specs/requirements/inputs/, and the
// domain spec lists them, so the requirements are drawn from them. The whole request stays under
// the server's limit for /wizard/create.
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const sizeText = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const inputsBytes = () => state.answers.inputs.reduce((n, f) => n + f.size, 0);

function renderApplicationStep() {
  const a = state.answers;
  const files = a.inputs.map((f, i) => `<li class="wiz-file-row"><span>${esc(f.name)}</span> <span class="wiz-hint">${sizeText(f.size)}</span> <button type="button" class="wiz-btn wiz-btn-small" data-remove-input="${i}" aria-label="Remove ${esc(f.name)}">Remove</button></li>`).join("");
  return `
    <h2>1. Application</h2>
    <div class="wiz-field">
      <label for="wizName">Application name</label>
      <input type="text" id="wizName" value="${esc(a.name)}" placeholder="${esc(state.setup.name)}">
      <div class="wiz-hint">Starts as the folder name (${esc(state.setup.name)}); change it as you like.</div>
    </div>
    <div class="wiz-field">
      <label for="wizRequirements">Requirements statement</label>
      <textarea id="wizRequirements" placeholder="Describe what you want to build...">${esc(a.requirements)}</textarea>
    </div>
    <div class="wiz-field">
      <label for="wizInputs">Input files</label>
      <input type="file" id="wizInputs" multiple>
      <div class="wiz-hint">Documents the requirements are drawn from (briefs, notes, spreadsheets, screenshots). They are copied into specs/requirements/inputs/; up to ${sizeText(MAX_INPUT_BYTES)} in all.</div>
      ${files ? `<ul class="wiz-file-list">${files}</ul>` : ""}
    </div>
    ${state.error ? `<div class="wiz-banner wiz-banner-error">${esc(state.error)}</div>` : ""}
    <div class="wiz-actions"><span></span><div class="wiz-actions-right">
      <button class="wiz-btn wiz-btn-primary" data-action="next">Continue →</button>
    </div></div>`;
}
function readAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error || new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}
function bindApplicationStep(panel) {
  panel.querySelector("#wizName").addEventListener("input", (e) => { state.answers.name = e.target.value; });
  panel.querySelector("#wizRequirements").addEventListener("input", (e) => { state.answers.requirements = e.target.value; });
  panel.querySelector("#wizInputs").addEventListener("change", async (e) => {
    state.error = null;
    for (const file of [...e.target.files]) {
      if (inputsBytes() + file.size > MAX_INPUT_BYTES) { state.error = `${file.name} was not added: the input files may be ${sizeText(MAX_INPUT_BYTES)} in all.`; continue; }
      try {
        const data = await readAsBase64(file);
        state.answers.inputs = [...state.answers.inputs.filter((f) => f.name !== file.name), { name: file.name, size: file.size, data }];
      } catch (err) { state.error = err.message; }
    }
    render();
  });
  panel.querySelectorAll("[data-remove-input]").forEach((btn) => btn.addEventListener("click", () => {
    state.answers.inputs = state.answers.inputs.filter((_, i) => i !== Number(btn.dataset.removeInput));
    render();
  }));
}

// ---- Step 2: Goal & Strategy --------------------------------------------------------------

function effectiveName() { return state.answers.name.trim() || state.setup.name; }

// What a step shows as selected is what is created: the person's choice, else the default the step
// shows. A prototype's default stack is mde-runtime (method/strategy/prototype.md): no backend or
// database to install; a stack chosen here is then the build's.
function effectiveStrategy() {
  const list = state.setup.strategies;
  return state.answers.strategy || list.find((s) => s.default) || list[0] || null;
}
function effectiveArchitecture() {
  const list = state.setup.architectures;
  return state.answers.architecture || list.find((a) => a.default) || list[0] || null;
}
// An architecture that names its stack (mdex-application: the MDE runtime) chooses it, and its step is skipped.
// The stacks the architecture runs on: one chooses it (the step is passed over); several are the only ones offered.
function architectureStacks() {
  const ids = effectiveArchitecture()?.stacks ?? [];
  return ids.map((id) => state.setup.stacks.find((s) => s.id === id)).filter(Boolean);
}
function architectureStack() {
  const only = architectureStacks();
  return only.length === 1 ? only[0] : null;
}
function effectiveStack() {
  const list = state.setup.stacks;
  if (architectureStack()) return architectureStack();
  const allowed = architectureStacks();
  if (allowed.length) return allowed.find((s) => s.id === state.answers.stack?.id) || allowed[0];
  if (state.answers.stack) return state.answers.stack;
  if (effectiveStrategy()?.id === "prototype") return list.find((s) => s.id === "mde-runtime") || null;
  return list.find((s) => s.default) || null;
}

function renderGoalStrategyStep() {
  const a = state.answers;
  const suggestions = state.setup.suggestedGoals.map((g) => g.replace(state.setup.name, effectiveName()));
  const goalRadios = suggestions.map((g, i) => `
      <label class="wiz-radio-row">
        <input type="radio" name="wizGoalChoice" value="${i}" ${!a.goalCustom && a.goal === g ? "checked" : ""}>
        <span>${esc(g)}</span>
      </label>`).join("");
  const customChecked = a.goalCustom ? "checked" : "";
  const strategies = state.setup.strategies;
  const selectedStrategy = effectiveStrategy();
  const strategyCards = strategies.map((s) => strategyCardHtml(s, selectedStrategy?.id === s.id)).join("");
  return `
    <h2>5. Goal &amp; Strategy</h2>
    <div class="wiz-field">
      <div class="wiz-field-label">Goal</div>
      <div class="wiz-hint" style="margin:0 0 8px">Suggested goals:</div>
      <div class="wiz-radio-list">
        ${goalRadios}
        <label class="wiz-radio-row"><input type="radio" name="wizGoalChoice" value="custom" ${customChecked}><span>Custom</span></label>
      </div>
      <textarea id="wizGoalText" ${a.goalCustom ? "" : "readonly"}>${esc(a.goal)}</textarea>
    </div>
    <div class="wiz-field">
      <div class="wiz-field-label">Strategy</div>
      <div id="wizStrategyCards">${strategyCards}</div>
    </div>
    <div class="wiz-actions">
      <button class="wiz-btn" data-action="back">← Back</button>
      <div class="wiz-actions-right"><button class="wiz-btn wiz-btn-primary" data-action="next">Continue →</button></div>
    </div>`;
}
function strategyCardHtml(s, selected) {
  return `<div class="wiz-card ${selected ? "selected" : ""}" data-strategy-id="${esc(s.id)}">
      <div class="wiz-card-head"><span>${selected ? "✓ " : ""}${esc(s.title || s.id)}</span>${selected ? '<span class="wiz-card-badge">Selected</span>' : ""}</div>
      <div class="wiz-card-desc">${esc(s.description || "")}</div>
    </div>`;
}
function bindGoalStrategyStep(panel) {
  const suggestions = state.setup.suggestedGoals.map((g) => g.replace(state.setup.name, effectiveName()));
  if (!state.answers.goal) { state.answers.goal = suggestions[0]; }
  panel.querySelectorAll('input[name="wizGoalChoice"]').forEach((radio) => radio.addEventListener("change", (e) => {
    if (e.target.value === "custom") { state.answers.goalCustom = true; }
    else { state.answers.goalCustom = false; state.answers.goal = suggestions[Number(e.target.value)]; }
    render();
  }));
  panel.querySelector("#wizGoalText").addEventListener("input", (e) => { if (state.answers.goalCustom) state.answers.goal = e.target.value; });
  panel.querySelectorAll("[data-strategy-id]").forEach((card) => card.addEventListener("click", () => {
    state.answers.strategy = state.setup.strategies.find((s) => s.id === card.dataset.strategyId) || null;
    render();
  }));
}

// ---- Step 3: Architecture ------------------------------------------------------------------

function architectureCardHtml(arch, selected) {
  const rows = (arch.layers || []).map((l) => `<dd>${esc(l)}</dd>`).join("");
  return `<div class="wiz-card ${selected ? "selected" : ""}" data-architecture-id="${esc(arch.id)}">
      <div class="wiz-card-head"><span>${selected ? "✓ " : ""}${esc(arch.name || arch.id)}</span>${selected ? '<span class="wiz-card-badge">Selected</span>' : ""}</div>
      <div class="wiz-card-list">${rows}</div>
    </div>`;
}
function renderArchitectureStep() {
  const archs = state.setup.architectures;
  const selected = effectiveArchitecture();
  const recommended = archs.filter((a) => a.default);
  const others = archs.filter((a) => !a.default);
  return `
    <h2>2. Architecture</h2>
    ${recommended.length ? `<div class="wiz-field-label">Recommended</div>${recommended.map((a) => architectureCardHtml(a, selected?.id === a.id)).join("")}` : ""}
    ${others.length ? `<div class="wiz-field-label" style="margin-top:14px">Other available architectures</div>${others.map((a) => architectureCardHtml(a, selected?.id === a.id)).join("")}` : ""}
    ${!archs.length ? `<p class="wiz-hint">No architecture presets found under mde/method/defaults/architectures/.</p>` : ""}
    <div class="wiz-actions">
      <button class="wiz-btn" data-action="back">← Back</button>
      <div class="wiz-actions-right"><button class="wiz-btn wiz-btn-primary" data-action="next">Continue →</button></div>
    </div>`;
}
function bindArchitectureStep(panel) {
  panel.querySelectorAll("[data-architecture-id]").forEach((card) => card.addEventListener("click", () => {
    state.answers.architecture = state.setup.architectures.find((a) => a.id === card.dataset.architectureId) || null;
    render();
  }));
}

// ---- Step 4: Tech Stack --------------------------------------------------------------------

function stackCardHtml(stack, selected) {
  const fields = [
    ["Language", stack.language], ["Runtime", stack.runtime], ["Backend", stack.backend],
    ["Frontend", stack.frontend], ["UI", stack.ui], ["Database", stack.database], ["API", stack.api], ["Build", stack.build],
  ].filter(([, v]) => v);
  const rows = fields.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join("");
  return `<div class="wiz-card ${selected ? "selected" : ""}" data-stack-id="${esc(stack.id)}">
      <div class="wiz-card-head"><span>${selected ? "✓ " : ""}${esc(stack.id)}</span>${selected ? '<span class="wiz-card-badge">Selected</span>' : ""}</div>
      <div class="wiz-card-desc" style="margin-bottom:8px">${esc(stack.description || "")}</div>
      <div class="wiz-card-rows">${rows}</div>
    </div>`;
}
function renderStackStep() {
  const stacks = architectureStacks().length ? architectureStacks() : state.setup.stacks;
  const selected = effectiveStack();
  const recommended = stacks.filter((s) => selected && s.id === selected.id);
  const others = stacks.filter((s) => !selected || s.id !== selected.id);
  return `
    <h2>3. Technology Stack</h2>
    ${selected ? `<div class="wiz-field-label">Selected</div>${stackCardHtml(selected, true)}` : ""}
    ${others.length ? `<div class="wiz-field-label" style="margin-top:14px">Other stacks</div>${others.map((s) => stackCardHtml(s, false)).join("")}` : ""}
    ${!stacks.length ? `<p class="wiz-hint">No stack presets found under mde/method/defaults/stacks/. You can still continue and set one up later.</p>` : ""}
    <div class="wiz-actions">
      <button class="wiz-btn" data-action="back">← Back</button>
      <div class="wiz-actions-right"><button class="wiz-btn wiz-btn-primary" data-action="next">Continue →</button></div>
    </div>`;
}
function bindStackStep(panel) {
  panel.querySelectorAll("[data-stack-id]").forEach((card) => card.addEventListener("click", () => {
    state.answers.stack = state.setup.stacks.find((s) => s.id === card.dataset.stackId) || null;
    render();
  }));
}

// ---- Step 5: Git ----------------------------------------------------------------------------

function renderGitStep() {
  const g = state.setup.git;
  const opts = state.answers.gitOptions;
  if (!g.gitAvailable) {
    return `<h2>4. Git</h2><p class="wiz-hint">git was not found on this machine's PATH — skipping git setup.</p>
      <div class="wiz-actions"><button class="wiz-btn" data-action="back">← Back</button>
      <div class="wiz-actions-right"><button class="wiz-btn wiz-btn-primary" data-action="next">Continue →</button></div></div>`;
  }
  return `
    <h2>4. Git</h2>
    <div class="wiz-field">
      <div class="wiz-field-label">Repository</div>
      <div class="wiz-radio-list">
        <label class="wiz-radio-row"><input type="radio" name="wizGitMode" value="existing" ${opts.mode === "existing" ? "checked" : ""} ${!g.insideRepo && !g.enclosingRepo ? "disabled" : ""}>
          <span>Use existing Git repository${g.insideRepo ? ` (current branch: ${esc(g.currentBranch || "?")})` : g.enclosingRepo ? ` — the enclosing repository at ${esc(g.enclosingRepo)}; its history would hold this project's` : " — none found here"}</span></label>
        <label class="wiz-radio-row"><input type="radio" name="wizGitMode" value="init" ${opts.mode === "init" ? "checked" : ""}>
          <span>Initialize new Git repository${g.enclosingRepo ? " for this project (recommended)" : ""}</span></label>
        <label class="wiz-radio-row"><input type="radio" name="wizGitMode" value="none" ${opts.mode === "none" ? "checked" : ""}>
          <span>Do not configure Git</span></label>
      </div>
    </div>
    ${opts.mode !== "none" ? `
    <div class="wiz-field">
      <div class="wiz-field-label">Branch</div>
      <input type="text" id="wizGitBranch" value="${esc(opts.branch)}" placeholder="${opts.mode === "init" ? "main" : g.currentBranch ? `keep ${esc(g.currentBranch)}` : "main"}">
      <div class="wiz-hint">${opts.mode === "init" ? "Initial branch name (default main)." : "Leave blank to stay on the current branch, or name a new branch to create."}</div>
    </div>
    <div class="wiz-field">
      <label class="wiz-radio-row"><input type="checkbox" id="wizGitCommit" ${opts.commit ? "checked" : ""}> <span>Commit initial MDE setup</span></label>
    </div>` : ""}
    <div class="wiz-actions">
      <button class="wiz-btn" data-action="back">← Back</button>
      <div class="wiz-actions-right"><button class="wiz-btn wiz-btn-primary" data-action="next">Continue →</button></div>
    </div>`;
}
function bindGitStep(panel) {
  panel.querySelectorAll('input[name="wizGitMode"]').forEach((radio) => radio.addEventListener("change", (e) => {
    state.answers.gitOptions.mode = e.target.value;
    render();
  }));
  panel.querySelector("#wizGitBranch")?.addEventListener("input", (e) => { state.answers.gitOptions.branch = e.target.value; });
  panel.querySelector("#wizGitCommit")?.addEventListener("change", (e) => { state.answers.gitOptions.commit = e.target.checked; });
}

// ---- Step 6: Review & Go --------------------------------------------------------------------

function fileTreeHtml() {
  const a = state.answers;
  const lines = ["mde.json", "bootstrap.md", "AGENTS.md", ".gitignore", "", "work/", "  goal.md"];
  lines.push("  current/", "    README.md", "    status.md", "    questions.md", "    notes/", "    reviews/", "    logs/", "", "specs/", "  README.md", "  requirements/");
  lines.push("    domain.md");
  if (a.inputs.length) lines.push("    inputs/", ...a.inputs.map((f) => `      ${f.name}`));
  if (effectiveArchitecture() || effectiveStack()) lines.push("  architecture/", "    overview.md");
  return lines.join("\n");
}
function renderReviewStep() {
  const a = state.answers;
  const strategy = effectiveStrategy(), architecture = effectiveArchitecture(), stack = effectiveStack();
  const gitSummary = a.gitOptions.mode === "none" ? "Not configured"
    : `${a.gitOptions.mode === "init" ? "New repository" : "Existing repository"}${a.gitOptions.branch ? ` · branch: ${esc(a.gitOptions.branch)}` : ""}${a.gitOptions.commit ? " · commit setup" : ""}`;
  return `
    <h2>6. Review &amp; Go</h2>
    <dl class="wiz-review-section"><dt>Application</dt><dd>${esc(effectiveName())}</dd></dl>
    <dl class="wiz-review-section"><dt>Requirements</dt><dd>${esc(a.requirements) || "<em>(none given)</em>"}</dd></dl>
    <dl class="wiz-review-section"><dt>Input files</dt><dd>${a.inputs.length ? a.inputs.map((f) => esc(f.name)).join(", ") : "<em>(none)</em>"}</dd></dl>
    <dl class="wiz-review-section"><dt>Goal</dt><dd>${esc(a.goal)}</dd></dl>
    <dl class="wiz-review-section"><dt>Strategy</dt><dd>${strategy ? `✓ ${esc(strategy.title || strategy.id)}` : "None selected"}</dd></dl>
    <dl class="wiz-review-section"><dt>Architecture</dt><dd>${architecture ? `✓ ${esc(architecture.name || architecture.id)}` : "None selected"}</dd></dl>
    <dl class="wiz-review-section"><dt>Technology</dt><dd>${stack ? `✓ ${esc(stack.id)}` : "None selected"}</dd></dl>
    <dl class="wiz-review-section"><dt>Git</dt><dd>${gitSummary}</dd></dl>
    <div class="wiz-field-label" style="margin-top:8px">What MDE will create/configure</div>
    <div class="wiz-tree">${esc(fileTreeHtml())}</div>
    ${state.error ? `<div class="wiz-banner wiz-banner-error" style="margin-top:16px">${esc(state.error)}</div>` : ""}
    <div class="wiz-actions">
      <button class="wiz-btn" data-action="back">← Back</button>
      <div class="wiz-actions-right">
        <button class="wiz-btn wiz-btn-primary" data-action="go">GO →</button>
      </div>
    </div>`;
}
function bindReviewStep(panel) {
  panel.querySelector('[data-action="go"]').addEventListener("click", submit);
}

async function submit() {
  state.error = null;
  const a = state.answers;
  try {
    const result = await postJson("/wizard/create", {
      name: effectiveName(),
      requirements: a.requirements,
      inputs: a.inputs.map(({ name, data }) => ({ name, data })),
      goal: a.goal,
      strategy: effectiveStrategy()?.id || null,
      architecture: effectiveArchitecture()?.id || null,
      stack: effectiveStack()?.id || null,
      gitOptions: a.gitOptions,
    });
    state.done = result;
    render();
  } catch (err) {
    state.error = err.message || "Could not create the application.";
    render();
  }
}

// After a successful create, main.ts closes the wizard's HTTP server and starts the real
// Workbench on the same port (see routes/wizard.ts's onCreated) — but that handoff takes a
// moment (buildContext() re-reads everything just written to disk), and this same page's own
// fetch is what triggered it, so an immediate reload can race a brief window where the port
// isn't accepting connections yet. Poll a route that only the REAL Workbench serves
// (/api/version — the wizard doesn't have it) until it responds, then reload for real, instead
// of guessing at a fixed delay or leaving the person to click a button that might still fail.
async function waitForHandoff() {
  const folder = new URL(location.href).searchParams.get("folder");
  if (folder) {
    location.href = `/?folder=${encodeURIComponent(folder)}`;
    return;
  }
  const status = document.getElementById("wizHandoffStatus");
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch("/api/version");
      if (res.ok) { if (status) status.textContent = "Ready — reloading…"; location.reload(); return; }
    } catch { /* still switching over, or a transient blip while the old server closes */ }
    await new Promise((r) => setTimeout(r, 400));
  }
  if (status) status.innerHTML = 'This is taking longer than expected. <a href="/">Reload manually</a> or restart mde workbench.';
}

function renderDone() {
  const d = state.done;
  const hasStrategy = d.created.includes("work/current/README.md");
  const nextStep = hasStrategy
    ? `it already knows your Goal and Strategy from what you just entered — say: <code>define the requirements</code> (or <code>/build</code>)`
    : `say: <code>/proceed</code> to confirm a Strategy and pick up from your Goal`;
  return `<div class="wiz-done">
    <h2>✓ ${esc(d.name)} is ready</h2>
    <p class="wiz-hint">Created ${d.created.length} files${d.freshRepo ? " and a new git repository" : ""}${d.committed ? " (committed)" : ""}.</p>
    <p id="wizHandoffStatus">Switching this server over to the real Workbench…</p>
    <p class="wiz-hint">Then, with your AI tool open in this folder, ${nextStep}.</p>
    <p class="wiz-hint">In the Workbench, open AI Assist → AI access methods for the built-in assistant, a local agent, or external MCP (local prototype only).</p>
  </div>`;
}

// ---- shell / step nav -----------------------------------------------------------------------

const STEP_RENDER = [renderApplicationStep, renderArchitectureStep, renderStackStep, renderGitStep, renderGoalStrategyStep, renderReviewStep];
const STEP_BIND = [bindApplicationStep, bindArchitectureStep, bindStackStep, bindGitStep, bindGoalStrategyStep, bindReviewStep];

function renderSteps() {
  const nav = document.getElementById("wizSteps");
  nav.innerHTML = STEP_LABELS.map((label, i) => {
    const cls = ["wiz-step-btn"];
    if (i === state.step && !state.done) cls.push("active");
    if (i < state.maxStepReached || state.done) cls.push("done");
    const disabled = i > state.maxStepReached || state.done;
    return `<button type="button" class="${cls.join(" ")}" data-step="${i}" ${disabled ? "disabled" : ""}>${i + 1}. ${esc(label.toUpperCase())}</button>`;
  }).join("");
  nav.querySelectorAll("[data-step]").forEach((btn) => btn.addEventListener("click", () => setStep(Number(btn.dataset.step))));
}

function render() {
  document.getElementById("wizProjectPath").textContent = state.setup?.project || "";
  renderSteps();
  const panel = document.getElementById("wizPanel");
  if (state.done) { panel.innerHTML = renderDone(); waitForHandoff(); return; }
  panel.innerHTML = STEP_RENDER[state.step]();
  STEP_BIND[state.step](panel);
  panel.querySelector('[data-action="next"]')?.addEventListener("click", () => setStep(state.step + 1));
  panel.querySelector('[data-action="back"]')?.addEventListener("click", () => setStep(state.step - 1));
}

async function init() {
  try {
    state.setup = await getJson("/wizard/setup");
    state.answers.name = state.setup.name;
    state.answers.gitOptions.mode = state.setup.git.gitAvailable ? (state.setup.git.insideRepo ? "existing" : "init") : "none";
    render();
  } catch (err) {
    document.getElementById("wizPanel").innerHTML = `<div class="wiz-banner wiz-banner-error">Could not load setup: ${esc(err.message)}</div>`;
  }
}

init();
