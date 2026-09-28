// guide.js — Guide Strip + onboarding panel (see workbench/GUIDE-STRIP-DESIGN.md).
// Loaded before app.js; shares its globals (getJson, projectApiUrl, escapeHtml,
// loadFile, hideAppHost, refreshWorkbenchView) via the non-module script scope.

// ---- Onboarding: the business-requirements story panel ---------------------
// Fresh project — lead with the business story (the user's real input). Presents the
// entering-business-requirements guidance (write a story; include/avoid; a worked
// example), a large textarea, and file import (drop existing docs into source-inputs).
// Saves to specs/requirements/source-inputs/. This is what the BA plan consumes.
let _obGuideHtml = "";   // cached full-guide HTML for "Read more"
let _guidePanelOpen = false;   // is a Guide sub-panel the current #doc view?
let _guideView = null;         // which one: "onboarding" | "setup" (for SSE re-render)
let _obGoals = [];       // the goal catalogue (from /api/goals)
let _runSelectedCall = null;   // run monitor: which call's response is shown
let _runShowPrompt = false;    // run monitor: prompt panel expanded?

// Open the Guide as a full panel in #doc, on demand (clicking the top strip). Works
// in ANY state — it is not just first-run onboarding: it shows the business story,
// the build options, and (later) the live status. This is the "go to the Guide
// anytime" entry point.
async function openGuidePanel() {
  const doc = document.getElementById("doc");
  if (!doc) return;
  // If the loop is running (survives a browser refresh — it's a detached process),
  // open the RUN MONITOR, not onboarding, so a refresh lands you back on the live run.
  try {
    const rs = await getJson("/api/setup/run-status");
    if (rs && (rs.running || rs.now)) { hideAppHost && hideAppHost(); openRunPanel(); return; }
  } catch { /* fall through to onboarding */ }
  let guide = {};
  try { guide = await getJson("/api/guide"); } catch { /* no goal */ }
  hideAppHost && hideAppHost();
  _guidePanelOpen = true;

  // Plan-aware routing: once a plan exists (the project is underway), the Guide shows
  // a STATUS view (goal · plan · status · next), NOT the fresh-project onboarding form.
  // Onboarding is only for a truly new project (no plan yet).
  if (guide && guide.plan && guide.stage !== "onboarding") {
    _guideView = "status";
    renderGuideStatus(doc, guide);
    return;
  }

  _guideView = "onboarding";
  await renderOnboarding(doc, guide);
  // If a story is already saved, reveal the build options straight away so returning
  // to the Guide lands on "what's next", not a blank form.
  try {
    const ba = await getJson("/api/onboarding/ba");
    if (ba && (ba.story || "").trim()) {
      const mode = document.getElementById("obMode");
      if (mode) { mode.hidden = false; await populateModeOptions(); }
    }
  } catch { /* ignore */ }
}

// The Guide's STATUS view — shown once the project is underway (a plan exists). Shows
// goal · plan · status · the recommended next step, and lets the user jump to auto-pilot
// or reopen onboarding. This is why the panel no longer looks like a "new project".
function renderGuideStatus(doc, g) {
  document.getElementById("docTitle").textContent = "Guide";
  const statusChip = g.status
    ? `<span class="guide-status guide-status-${String(g.status).toLowerCase()}">${escapeHtml(g.status)}</span>` : "";
  doc.innerHTML = `
    <div class="onboarding">
      <h2>Guide</h2>
      <div class="gs-grid">
        <div class="gs-field"><span class="gs-k">Goal</span><span>${escapeHtml(g.goal || "—")}</span></div>
        <div class="gs-field"><span class="gs-k">Current plan</span><span class="gs-plan">${escapeHtml(g.plan || "—")}</span></div>
        <div class="gs-field"><span class="gs-k">Status</span><span>${statusChip}</span></div>
      </div>
      <div class="gs-next">
        <span class="gs-k">Next step</span>
        <p>${escapeHtml(g.next || "Decide the next plan toward the goal.")}</p>
      </div>
      <div class="onboarding-actions">
        <button id="gsOpenPlan" class="btn-secondary">Open plan ${escapeHtml(g.plan || "")}</button>
        <button id="gsAuto" class="btn-primary">Run auto-pilot ▸</button>
        <button id="gsOnboard" class="btn-secondary">Business story / setup</button>
      </div>
      <p class="ob-goal-hint">MDE recommends the next step from your goal and current state
      — nothing is pre-planned. Run it in your agent (manual) or let auto-pilot drive.</p>
    </div>`;
  const open = document.getElementById("gsOpenPlan");
  if (open && g.plan) open.addEventListener("click", () => loadFile(`plans/${g.plan}/`));
  const auto = document.getElementById("gsAuto");
  if (auto) auto.addEventListener("click", () => openSetupPanel());
  const ob = document.getElementById("gsOnboard");
  if (ob) ob.addEventListener("click", async () => {
    _guideView = "onboarding";
    await renderOnboarding(doc, g);
    try { const ba = await getJson("/api/onboarding/ba");
      if (ba && (ba.story || "").trim()) { const m = document.getElementById("obMode"); if (m) { m.hidden = false; await populateModeOptions(); } }
    } catch {}
  });
}

async function renderOnboarding(doc, guide) {
  document.getElementById("docTitle").textContent = "Tell us about your business";
  let existing = { story: "", imports: [] };
  try { existing = await getJson("/api/onboarding/ba"); } catch { /* first time */ }
  let ref = { examples: [], html: "" };
  try { ref = await getJson("/api/onboarding/guide"); } catch { /* reference missing */ }
  _obGuideHtml = ref.html || "";

  let goalsCat = { goals: [] };
  try { goalsCat = await getJson("/api/goals"); } catch { /* catalogue missing */ }
  _obGoals = goalsCat.goals || [];

  const exampleOptions = (ref.examples || [])
    .map((ex, i) => `<option value="${i}">${escapeHtml(ex.title)}</option>`).join("");
  // Match the current goal (if any) to a catalogue entry so the dropdown pre-selects it.
  const curGoalObj = (guide && guide.goal)
    ? _obGoals.find(go => go.objective === guide.goal || go.title === guide.goal) : null;
  const goalOptions = _obGoals
    .map(go => `<option value="${escapeHtml(go.id)}"${curGoalObj && curGoalObj.id === go.id ? " selected" : ""}>${go.order}. ${escapeHtml(go.title)}</option>`)
    .join("");

  doc.innerHTML = `
    <div class="onboarding">
      <h2>Set up your project</h2>

      <div class="ob-goal-row">
        <label class="ob-label" for="obGoal">Your goal for this milestone</label>
        <div class="ob-goal-input">
          <select id="obGoal" class="ob-goal">
            <option value="">— choose a goal —</option>
            ${goalOptions}
          </select>
          <button id="obGoalSave" class="btn-secondary">Set goal</button>
          <span id="obGoalMsg" class="ob-savemsg"></span>
        </div>
        <p id="obGoalDesc" class="ob-goal-hint">MDE builds toward one goal at a time (Foundation → First Release → Enhancements → Production → Expansion → Optimization). Pick where you are.</p>
      </div>

      <p class="onboarding-lead">
        MDE builds from a plain-English business story — describe what you want and MDE
        turns it into specifications, design, and a working app. Don't worry about
        screens, databases, or APIs; describe the <em>business</em>.
      </p>

      <div class="ob-grid">
        <div class="ob-main">
          <label class="ob-label" for="obStory">Your business story</label>
          <textarea id="obStory" class="ob-story" rows="16"
            placeholder="Business context: [who] operates in [domain]. It needs to address [problem]. Its objectives are [outcomes]. The main users are [roles].&#10;&#10;Business story: A [role] needs to [activity]. They [normal flow]. The business requires [rules, limits, approvals, exceptions].">${escapeHtml(existing.story || "")}</textarea>

          <div class="ob-import">
            <label class="ob-label">Or import existing documents</label>
            <div id="obDrop" class="ob-drop">
              <input id="obFiles" type="file" multiple hidden />
              <button id="obPick" type="button" class="btn-secondary">Choose files…</button>
              <span class="ob-drop-hint">or drag &amp; drop — requirements, notes, specs</span>
            </div>
            <ul id="obImports" class="ob-imports">
              ${(existing.imports || []).map(n => `<li>📎 ${escapeHtml(n)}</li>`).join("")}
            </ul>
          </div>

          <div class="onboarding-actions">
            <button id="obSave" class="btn-primary">Save &amp; continue ▸</button>
            <span id="obSaveMsg" class="ob-savemsg"></span>
          </div>

          <!-- mode branch (revealed after save) — BOTH options shown together -->
          <div id="obMode" class="ob-mode" hidden>
            <h3>Now build — pick either path (both stay available)</h3>
            <div class="ob-mode-cols">
              <div class="ob-mode-col ob-mode-manual">
                <h4>▶ Guide me step by step</h4>
                <p>Run each plan yourself; MDE recommends the next step. Run this in your
                AI coding agent to begin the business analysis:</p>
                <div class="ob-cmd">
                  <code id="obCmd">…</code>
                  <button id="obCopy" class="btn-secondary" title="Copy">Copy</button>
                </div>
                <ol id="obSteps" class="ob-steps"></ol>
              </div>
              <div class="ob-mode-col ob-mode-auto">
                <h4>🤖 Auto-pilot</h4>
                <p>MDE builds toward the goal unattended. Set up the environment and inputs
                up front, then it runs on its own.</p>
                <button id="obToSetup" class="btn-primary">Set up &amp; run auto-pilot ▸</button>
              </div>
            </div>
            <span id="obModeMsg" class="ob-savemsg"></span>
          </div>
        </div>

        <aside class="ob-guide">
          <h3>How to write it</h3>
          <p><strong>Include:</strong> the business &amp; its domain, the problem/opportunity,
          desired outcomes, the people involved &amp; what each needs to do, important
          policies/rules/limits.</p>
          <p><strong>Avoid:</strong> screens &amp; layouts, databases, APIs, frameworks —
          those come later, in design, unless they're genuine business constraints.</p>
          <label class="ob-label" for="obExample">Pick an example:</label>
          <select id="obExample" class="ob-example-select">
            <option value="">— choose an industry to see a sample story —</option>
            ${exampleOptions}
          </select>
          <p id="obExampleText" class="ob-example-text"></p>
          <button id="obUseExample" class="btn-secondary" hidden>Use this as a starting point</button>
          <p class="ob-guide-more"><a href="#" id="obGuideMore">Read the full guide ▸</a></p>
        </aside>
      </div>
    </div>`;

  // goal — pick from the catalogue; show its description; save its objective.
  const goalSel = document.getElementById("obGoal");
  const goalDesc = document.getElementById("obGoalDesc");
  const showGoalDesc = () => {
    const go = _obGoals.find(x => x.id === goalSel.value);
    if (go) goalDesc.textContent = go.description;
  };
  if (goalSel) { goalSel.addEventListener("change", showGoalDesc); showGoalDesc(); }
  const goalSave = document.getElementById("obGoalSave");
  if (goalSave) goalSave.addEventListener("click", async () => {
    const go = _obGoals.find(x => x.id === goalSel.value);
    const gm = document.getElementById("obGoalMsg");
    if (!go) { gm.textContent = "Choose a goal."; return; }
    gm.textContent = "Saving…";
    try {
      const res = await fetch(projectApiUrl("/api/goal"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: go.objective, goalId: go.id }),
      });
      const j = await res.json();
      gm.textContent = j.ok ? "Goal set ✓" : (j.error || "Failed");
    } catch (err) { gm.textContent = "Failed: " + err; }
  });

  // imports
  const filesInput = document.getElementById("obFiles");
  const drop = document.getElementById("obDrop");
  document.getElementById("obPick").addEventListener("click", () => filesInput.click());
  filesInput.addEventListener("change", () => uploadImports(filesInput.files));
  ["dragover", "dragenter"].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("ob-drop-over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("ob-drop-over"); }));
  drop.addEventListener("drop", (e) => { if (e.dataTransfer?.files?.length) uploadImports(e.dataTransfer.files); });

  // save → reveal mode branch
  document.getElementById("obSave").addEventListener("click", saveStory);

  // example dropdown (#1): show the picked example; offer to seed the textarea
  const exSelect = document.getElementById("obExample");
  const exText = document.getElementById("obExampleText");
  const exUse = document.getElementById("obUseExample");
  exSelect.addEventListener("change", () => {
    const ex = (ref.examples || [])[Number(exSelect.value)];
    if (ex) { exText.textContent = ex.text; exUse.hidden = false; exUse.dataset.text = ex.text; }
    else { exText.textContent = ""; exUse.hidden = true; }
  });
  exUse.addEventListener("click", () => {
    const ta = document.getElementById("obStory");
    ta.value = (ta.value ? ta.value + "\n\n" : "") + exUse.dataset.text;
    ta.focus();
  });

  // read the full guide (#2): render the cached HTML in an overlay, not loadFile
  const more = document.getElementById("obGuideMore");
  if (more) more.addEventListener("click", (e) => { e.preventDefault(); showGuideOverlay(); });
  // The build options (manual command + auto-pilot) are populated on Save, together
  // (populateModeOptions) — no either/or card click.
}

function showGuideOverlay() {
  if (!_obGuideHtml) { alert("Guide not available."); return; }
  let ov = document.getElementById("obGuideOverlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "obGuideOverlay";
    ov.className = "ob-overlay";
    ov.innerHTML = `<div class="ob-overlay-panel">
      <button class="ob-overlay-close" title="Close">✕</button>
      <div class="ob-overlay-body markdown-body">${_obGuideHtml}</div></div>`;
    document.body.appendChild(ov);
    ov.querySelector(".ob-overlay-close").addEventListener("click", () => ov.remove());
    ov.addEventListener("click", (e) => { if (e.target === ov) ov.remove(); });
  }
  ov.style.display = "flex";
}

async function uploadImports(fileList) {
  if (!fileList || !fileList.length) return;
  const fd = new FormData();
  for (const f of fileList) fd.append("files", f);
  try {
    const res = await fetch(projectApiUrl("/api/onboarding/import"), { method: "POST", body: fd });
    const j = await res.json();
    if (j.ok) {
      const ul = document.getElementById("obImports");
      for (const n of j.saved) {
        const li = document.createElement("li");
        li.textContent = `📎 ${n}`;
        ul.appendChild(li);
      }
    }
  } catch (err) { console.error("[onboarding] import failed", err); }
}

async function saveStory() {
  const story = document.getElementById("obStory").value.trim();
  const msg = document.getElementById("obSaveMsg");
  if (!story) { msg.textContent = "Write your business story first."; return; }
  msg.textContent = "Saving…";
  try {
    const res = await fetch(projectApiUrl("/api/onboarding/ba"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ story }),
    });
    const j = await res.json();
    if (j.ok) {
      msg.textContent = "Saved ✓";
      // Reveal BOTH build options together and populate the manual command now.
      const mode = document.getElementById("obMode");
      if (mode) { mode.hidden = false; mode.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
      await populateModeOptions();
    } else {
      msg.textContent = j.error || "Save failed.";
    }
  } catch (err) { msg.textContent = "Save failed: " + err; }
}

// Fill in BOTH build panels: the manual command (fetched, copyable) and the auto-pilot
// button — shown side by side, no either/or choice needed to see the command.
async function populateModeOptions() {
  let r = {};
  try {
    const res = await fetch(projectApiUrl("/api/guide/start"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "manual" }),   // fetch the command without committing a mode
    });
    r = await res.json();
  } catch { /* leave placeholders */ }

  const cmdEl = document.getElementById("obCmd");
  const stepsEl = document.getElementById("obSteps");
  if (cmdEl && r.command) cmdEl.textContent = r.command;
  if (stepsEl) stepsEl.innerHTML = (r.steps || []).map(s => `<li>${escapeHtml(s)}</li>`).join("");

  const copyBtn = document.getElementById("obCopy");
  if (copyBtn && r.command) {
    copyBtn.onclick = async () => {
      try { await navigator.clipboard.writeText(r.command); copyBtn.textContent = "Copied ✓"; }
      catch {
        const el = document.getElementById("obCmd"); const rng = document.createRange();
        rng.selectNode(el); getSelection().removeAllRanges(); getSelection().addRange(rng);
        copyBtn.textContent = "Select→Copy";
      }
      setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
    };
  }

  const toSetup = document.getElementById("obToSetup");
  if (toSetup) toSetup.onclick = () => openSetupPanel();
}

// ---- Auto-pilot setup questionnaire panel ----------------------------------
// Renders setup-questions.md (schema-driven) as a form, verifies via check-setup.mjs,
// and launches the loop when all green. Same file + verifier as the CLI gate.
async function openSetupPanel() {
  const doc = document.getElementById("doc");
  if (!doc) return;
  _guidePanelOpen = true;
  _guideView = "setup";
  document.getElementById("docTitle").textContent = "Set up auto-pilot";
  doc.innerHTML = `<div class="onboarding"><h2>Set up auto-pilot</h2>
    <p class="onboarding-lead">Provide the environment and inputs so MDE can build
    unattended. Each is checked — the run starts only when everything is green.</p>
    <div id="setupForm" class="setup-form">Loading…</div>
    <div class="run-agent-row">
      <label class="ob-label">Agent</label>
      <select id="runAgent" class="setup-input run-agent-sel">
        <option value="claude">Claude Code</option>
        <option value="codex">Codex</option>
      </select>
      <label class="ob-label">Model</label>
      <select id="runModel" class="setup-input run-agent-sel">
        <option value="">(agent default)</option>
        <option value="opus">Claude Opus</option>
        <option value="sonnet">Claude Sonnet</option>
        <option value="haiku">Claude Haiku</option>
      </select>
    </div>
    <div class="onboarding-actions">
      <button id="setupVerify" class="btn-secondary">Verify</button>
      <button id="setupRun" class="btn-primary" disabled>Start auto-pilot ▸</button>
      <span id="setupMsg" class="ob-savemsg"></span>
    </div></div>`;
  document.getElementById("setupVerify").addEventListener("click", () => loadSetupForm(true));
  document.getElementById("setupRun").addEventListener("click", startAutoPilot);
  await loadSetupForm(false);
}

async function loadSetupForm(saveFirst) {
  const formEl = document.getElementById("setupForm");
  const msg = document.getElementById("setupMsg");
  let data;
  try {
    if (saveFirst) {
      // collect answers from the current inputs and POST them, which re-verifies.
      const answers = {};
      formEl.querySelectorAll("[data-key]").forEach(el => { answers[el.dataset.key] = el.value; });
      msg.textContent = "Verifying…";
      const res = await fetch(projectApiUrl("/api/setup"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      data = await res.json();
    } else {
      data = await getJson("/api/setup");
    }
  } catch (err) { formEl.textContent = "Failed to load setup: " + err; return; }
  msg.textContent = "";
  renderSetupItems(formEl, data.items || []);
  document.getElementById("setupRun").disabled = !data.allOk;
  if (data.allOk) msg.textContent = "All set — ready to start.";
}

function renderSetupItems(formEl, items) {
  formEl.innerHTML = items.map(it => {
    const ok = it.ok ? "✓" : "✗";
    const okClass = it.ok ? "setup-ok" : "setup-bad";
    let control;
    if (it.control === "readonly") {
      control = `<span class="setup-readonly">${escapeHtml(it.detail || "")}</span>`;
    } else if (it.control === "choice" && Array.isArray(it.options)) {
      control = `<select data-key="${it.key}" class="setup-input">
        <option value="">—</option>
        ${it.options.map(o => `<option${(it.rawValue||"")===o?" selected":""}>${escapeHtml(o)}</option>`).join("")}</select>`;
    } else if (it.control === "multiline") {
      control = `<textarea data-key="${it.key}" class="setup-input" rows="4">${escapeHtml(it.rawValue||"")}</textarea>`;
    } else {
      // A DB connection string (check: db) must be VISIBLE text — you edit host/port/db,
      // not just a password — even if an older schema marked it `secret`. Only true
      // secrets (api keys/tokens) use a password field.
      const isDbUrl = it.test === "db" || String(it.test || "").startsWith("db:") || /url|database/i.test(it.key);
      const type = (it.control === "secret" && !isDbUrl) ? "password" : "text";
      control = `<input data-key="${it.key}" class="setup-input" type="${type}"
        placeholder="${escapeHtml(it.format||"")}" value="${escapeHtml(it.rawValue||"")}" />`;
    }
    return `<div class="setup-row">
      <div class="setup-key">${escapeHtml(it.key)} <span class="${okClass}">${ok}</span></div>
      <div class="setup-prompt">${escapeHtml(it.why||"")}</div>
      <div class="setup-control">${control}</div>
      ${!it.ok && it.detail ? `<div class="setup-detail">${escapeHtml(it.detail)}</div>` : ""}
    </div>`;
  }).join("");
}

async function startAutoPilot() {
  const msg = document.getElementById("setupMsg");
  msg.textContent = "Starting…";
  try {
    // save current answers + verify first, then run.
    await loadSetupForm(true);
    const agent = (document.getElementById("runAgent") || {}).value || "claude";
    const model = (document.getElementById("runModel") || {}).value || "";
    const res = await fetch(projectApiUrl("/api/setup/run"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent, model }),
    });
    const j = await res.json();
    if (j.ok) { openRunPanel(); }        // → the run monitor display
    else msg.textContent = j.error || "Could not start.";
  } catch (err) { msg.textContent = "Failed: " + err; }
}

// ---- Auto-pilot run monitor -------------------------------------------------
// After launching the loop, show a dedicated display that EXPLAINS what's happening:
// auto-pilot is building toward the goal, the current phase, and the live log. Polls
// the run state + log while active.
let _runPollTimer = null;
async function openRunPanel() {
  const doc = document.getElementById("doc");
  if (!doc) return;
  _guidePanelOpen = true;
  _guideView = "run";
  _runSelectedCall = null;
  document.getElementById("docTitle").textContent = "Auto-pilot running";
  doc.innerHTML = `
    <div class="onboarding run-panel">
      <h2>🤖 Auto-pilot is building your app</h2>
      <p class="onboarding-lead">
        MDE is now working toward your goal on its own — deriving the next step, running
        each plan (business analysis → design → build), and verifying as it goes. You can
        leave this running; the Guide strip at the top tracks progress from anywhere.
      </p>
      <div class="run-status" id="runStatus">Starting the loop…</div>
      <h3>What's happening</h3>
      <p class="run-explain">Each pass, the AI asks "are we at the goal yet? if not, what's
      the most valuable next step?" and does it — then re-checks. Nothing is pre-planned;
      the path is decided live from your goal. This can take a while per phase.</p>
      <h3>Loop activity</h3>
      <div class="run-transcript">
        <div class="run-calls" id="runCalls">(waiting for the loop to start…)</div>
        <div class="run-response" id="runResponse"><p class="run-hint">Select a step above to see the agent's work.</p></div>
      </div>
      <div class="onboarding-actions">
        <button id="runPause" class="btn-secondary">❚❚ Pause (finish current step)</button>
        <button id="runResume" class="btn-primary" hidden>▶ Resume</button>
        <button id="runStop" class="btn-danger">■ Stop (kill now)</button>
        <button id="runRefresh" class="btn-secondary">Refresh</button>
        <label class="run-raw-toggle"><input type="checkbox" id="runRawToggle" /> raw log</label>
        <span id="runMsg" class="ob-savemsg"></span>
      </div>
      <pre class="run-log" id="runLog" hidden></pre>
    </div>`;
  document.getElementById("runRefresh").addEventListener("click", pollRun);
  document.getElementById("runStop").addEventListener("click", stopAutoPilot);
  document.getElementById("runPause").addEventListener("click", pauseAutoPilot);
  document.getElementById("runResume").addEventListener("click", resumeAutoPilot);
  document.getElementById("runRawToggle").addEventListener("change", (e) => {
    document.getElementById("runLog").hidden = !e.target.checked;
  });
  if (_runPollTimer) clearInterval(_runPollTimer);
  _runPollTimer = setInterval(pollRun, 4000);
  await pollRun();
}

function renderRunCalls(calls) {
  const callsEl = document.getElementById("runCalls");
  const respEl = document.getElementById("runResponse");
  if (!callsEl) return;
  const items = [];
  let callIdx = -1;
  for (const c of calls) {
    if (c.type === "call") {
      callIdx++;
      const i = callIdx;
      const dur = c.duration ? `${c.duration}` : (c.state === "running" ? "running…" : "");
      const spin = c.state === "running" ? '<span class="run-spin">●</span>' : "✓";
      items.push(`<button class="run-call${_runSelectedCall === i ? " sel" : ""}" data-call="${i}">
        ${spin} <span class="run-call-kind">${escapeHtml(c.kind)}</span>
        <span class="run-call-meta">${escapeHtml(dur)} · ${c.response.length} steps</span></button>`);
    } else {
      items.push(`<div class="run-note">${escapeHtml(c.text)}</div>`);
    }
  }
  callsEl.innerHTML = items.join("") || "(no activity yet)";

  // default selection: the last (current) call
  const callList = calls.filter(c => c.type === "call");
  if (_runSelectedCall === null && callList.length) _runSelectedCall = callList.length - 1;

  callsEl.querySelectorAll(".run-call").forEach(btn =>
    btn.addEventListener("click", () => { _runSelectedCall = Number(btn.dataset.call); renderRunCalls(calls); }));

  const sel = callList[_runSelectedCall];
  if (sel && respEl) {
    const promptTxt = (sel.prompt || []).join("\n").trim();
    const promptBlock = promptTxt
      ? `<details class="run-prompt"${_runShowPrompt ? " open" : ""}>
           <summary>▸ The prompt the loop sent (loop → agent)</summary>
           <pre class="run-prompt-body">${escapeHtml(promptTxt)}</pre>
         </details>` : "";
    respEl.innerHTML = `
      <div class="run-resp-head">${escapeHtml(sel.kind)} — loop instruction &amp; agent response</div>
      ${promptBlock}
      <div class="run-resp-sub">Agent's work</div>
      <pre class="run-resp-body">${sel.response.map(escapeHtml).join("\n") || "(no output captured)"}</pre>`;
    const det = respEl.querySelector(".run-prompt");
    if (det) det.addEventListener("toggle", () => { _runShowPrompt = det.open; });
    const body = respEl.querySelector(".run-resp-body");
    if (body) body.scrollTop = body.scrollHeight;
  }
}

async function pauseAutoPilot() {
  const msg = document.getElementById("runMsg");
  msg.textContent = "Pausing…";
  try {
    const res = await fetch(projectApiUrl("/api/setup/run/pause"), { method: "POST" });
    const j = await res.json();
    msg.textContent = j.ok ? "Pause requested — will halt after the current step." : (j.error || "Failed");
    await pollRun();
  } catch (err) { msg.textContent = "Failed: " + err; }
}

async function resumeAutoPilot() {
  const msg = document.getElementById("runMsg");
  msg.textContent = "Resuming…";
  try {
    const res = await fetch(projectApiUrl("/api/setup/run/resume"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent: "claude" }),
    });
    const j = await res.json();
    msg.textContent = j.ok ? (j.note || "Resumed.") : (j.error || "Could not resume.");
    await pollRun();
  } catch (err) { msg.textContent = "Failed: " + err; }
}

async function stopAutoPilot() {
  const msg = document.getElementById("runMsg");
  if (!confirm("Stop the auto-pilot run? The loop and its agent will be terminated.")) return;
  msg.textContent = "Stopping…";
  try {
    const res = await fetch(projectApiUrl("/api/setup/run/stop"), { method: "POST" });
    const j = await res.json();
    msg.textContent = j.ok ? (j.note || "Stopped.") : (j.error || "Could not stop.");
    await pollRun();
  } catch (err) { msg.textContent = "Failed: " + err; }
}

async function pollRun() {
  if (_guideView !== "run") { if (_runPollTimer) { clearInterval(_runPollTimer); _runPollTimer = null; } return; }
  let r;
  try { r = await getJson("/api/setup/run-status"); } catch { return; }
  const statusEl = document.getElementById("runStatus");
  const logEl = document.getElementById("runLog");
  if (!statusEl || !logEl) return;
  const pauseBtn = document.getElementById("runPause");
  const resumeBtn = document.getElementById("runResume");
  const stopBtn = document.getElementById("runStop");
  if (r.running) {
    const n = r.now || {};
    const parts = [n.mode, n.pass ? `pass ${n.pass}` : null, n.plan, n.phase].filter(Boolean);
    const paused = r.paused;
    statusEl.textContent = paused
      ? "❚❚ Pausing — will halt after the current step…"
      : "▶ Running: " + (parts.join(" · ") || "working…");
    statusEl.className = "run-status run-running";
    if (pauseBtn) pauseBtn.hidden = false;
    if (resumeBtn) resumeBtn.hidden = true;
    if (stopBtn) stopBtn.hidden = false;
  } else {
    // Not running — say WHY from the last state: blocked (needs you), paused, or done.
    const ls = r.lastState;
    if (ls === "blocked") {
      statusEl.textContent = "⚠ Blocked — needs your input" + (r.reason ? `: ${r.reason}` : "");
      statusEl.className = "run-status run-blocked";
    } else if (ls === "paused" || r.paused) {
      statusEl.textContent = "❚❚ Paused — resume when ready.";
      statusEl.className = "run-status";
    } else if (ls === "done") {
      statusEl.textContent = "✓ Goal criteria met — awaiting your review.";
      statusEl.className = "run-status run-running";
    } else {
      statusEl.textContent = "The loop is not running.";
      statusEl.className = "run-status";
    }
    if (pauseBtn) pauseBtn.hidden = true;
    if (resumeBtn) resumeBtn.hidden = false;   // offer resume when stopped/paused/blocked
    if (stopBtn) stopBtn.hidden = true;
    if (_runPollTimer) { clearInterval(_runPollTimer); _runPollTimer = null; }
  }
  renderRunCalls(r.calls || []);
  logEl.textContent = r.log || "(no output yet)";
}

// Goal-anchored status bar: always shows Goal, and — when a plan exists — Plan and
// Status too, plus the Next step / live Now state. Hidden only when there is no goal.
