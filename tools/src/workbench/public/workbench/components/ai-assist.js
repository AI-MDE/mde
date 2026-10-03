// AI Assist panel + current-user popover — ported from the retired React/Carbon Workbench's
// shell.js. A page-agnostic Q&A helper reachable from every page via the header's ✨ icon (a
// floating drawer — this Workbench has no docked property-panel-tab concept to host it in),
// plus the "Set user"/x-actor,x-role popover
// every RBAC-gated request depends on (see api-client.js's currentUserRequestHeaders).
//
// setAssistContext({...}) is the one export other parts of the app (app.js's own loadFile, and
// every extracted view module) call to say what's currently on screen, so an AI Assist question
// can be answered with real page context instead of just document.title/location. It's exported
// (not just used internally) because app.js needs the SAME reference back — see its own
// loadViewModules()/init() wiring, which threads it into every view module's init(deps) the
// same way this module receives its own dependencies below.
import { getJson, postJson } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { loadCurrentUser, saveCurrentUser } from "../services/api-client.js";
import { applyActivity, settleActivity, activityListHtml, toolCount } from "./ai-activity.js";

export function updateCurrentUserToggleLabel() {
  const toggle = document.getElementById("currentUserToggle");
  if (!toggle) return;
  const user = loadCurrentUser();
  const bypassBadge = user.bypassAuthorization ? `<span class="user-bypass" title="Authorization bypassed (development)">bypass</span>` : "";
  if (!user.name && !user.role) {
    toggle.innerHTML = `<span class="user-avatar user-avatar-empty" aria-hidden="true">&#128100;</span><span class="user-meta"><span class="user-name">Set user</span>${bypassBadge}</span>`;
    return;
  }
  const label = user.name || user.role;
  const words = label.trim().split(/\s+/);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : label.slice(0, 2)).toUpperCase();
  let hash = 0;
  for (const ch of label) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  toggle.innerHTML = `<span class="user-avatar" aria-hidden="true" style="background:hsl(${hash} 55% 42%)">${escapeHtml(initials)}</span>`
    + `<span class="user-meta"><span class="user-name">${escapeHtml(user.name || "(no name)")}</span>${user.role ? `<span class="user-role">${escapeHtml(user.role)}</span>` : ""}${bypassBadge}</span>`;
}

let assistContext = {};
let assistHistory = []; // [{role: "user"|"assistant", text, prompt?, activity?, meta?}], kept client-side only.
// `prompt` (assistant messages only) is the exact instructions block sent to the CLI for that
// answer — shown via a per-message "Show prompt" toggle rather than always-visible, so the
// normal chat reading experience isn't cluttered by default. `activity` is the background-work log
// for that answer (see ai-activity.js), kept collapsed under the message once it completes.
let assistPending = false;
// Live state for the in-flight streamed answer, while assistPending is true — reset each time a
// question is sent. partialText accumulates chunks as they arrive; activity accumulates what the
// agent is doing in the background (tool calls, thinking) so there is visible progress long before
// any answer text exists; requestId is what Cancel sends to POST /ai/cancel; startedAt drives the
// ticking elapsed-seconds display.
let assistLive = { partialText: "", requestId: null, startedAt: 0, activity: [] };
let assistElapsedTimer = null;
let assistEventSource = null;
let assistFinish = null; // ends the in-flight request (set per question; used by Cancel)
let assistMode = "user"; // "user" | "designer"
const ASSIST_AGENT_KEY = "mde-workbench:assist-agent";
const ASSIST_MODEL_KEY = "mde-workbench:assist-model:"; // + agent
const LIVE_ACTIVITY_LIMIT = 8;
function loadAssistAgent() {
  try { const v = localStorage.getItem(ASSIST_AGENT_KEY); return v === "codex" ? "codex" : "claude"; } catch { return "claude"; }
}
function saveAssistAgent(agent) { try { localStorage.setItem(ASSIST_AGENT_KEY, agent); } catch { /* ignore */ } }
// "" means the CLI's own configured default model.
function loadAssistModel(agent) { try { return localStorage.getItem(ASSIST_MODEL_KEY + agent) || ""; } catch { return ""; } }
function saveAssistModel(agent, model) { try { localStorage.setItem(ASSIST_MODEL_KEY + agent, model); } catch { /* ignore */ } }
let assistAgent = loadAssistAgent();
let assistModel = loadAssistModel(assistAgent);
// Model choices per agent from GET /ai/models, fetched once per page load; null = not loaded yet.
const assistModelLists = { claude: null, codex: null };
const assistModelLoads = {};
// CLI-level session/thread id from the last answer, keyed by agent — each CLI's resume flag only
// makes sense for its own prior session, so switching agents starts a fresh CLI session rather
// than handing one agent's id to the other's binary.
let assistSessionIds = { claude: null, codex: null };
export function setAssistContext(context) { assistContext = context || {}; }
function assistMessageHtml(message, index) {
  const promptToggle = message.role === "assistant" && message.prompt
    ? `<button type="button" class="ai-assist-show-prompt" data-msg-index="${index}">Show prompt</button>
       <pre class="ai-assist-prompt" data-msg-index="${index}" hidden>${escapeHtml(message.prompt)}</pre>`
    : "";
  const demoBadge = message.demo ? `<span class="ai-assist-demo-badge">Demo mode</span>` : "";
  const meta = message.meta ? `<div class="ai-assist-meta">${escapeHtml(message.meta)}</div>` : "";
  const steps = message.activity?.length ? toolCount(message.activity) : 0;
  const activity = message.activity?.length
    ? `<details class="ai-assist-activity"><summary>Activity${steps ? ` · ${steps} tool call${steps === 1 ? "" : "s"}` : ""}</summary>${activityListHtml(message.activity, escapeHtml)}</details>`
    : "";
  return `<div class="ai-assist-msg ai-assist-msg-${message.role}">${demoBadge}${activity}${escapeHtml(message.text)}${meta}${promptToggle}</div>`;
}
function assistElapsedSeconds() { return Math.max(0, Math.round((Date.now() - assistLive.startedAt) / 1000)); }
function assistPendingInnerHtml() {
  const current = [...assistLive.activity].reverse().find((entry) => entry.state === "running");
  const headline = current ? current.label : assistLive.partialText ? "Writing…" : "Working…";
  return `<div class="ai-assist-pending-head">
      <span class="ai-assist-spinner" aria-hidden="true"></span>
      <span class="ai-assist-pending-label">${escapeHtml(headline)}</span>
      <span class="ai-assist-elapsed">${assistElapsedSeconds()}s</span>
      <button type="button" class="ai-assist-cancel" data-action="cancel">Cancel</button>
    </div>
    ${activityListHtml(assistLive.activity, escapeHtml, { limit: LIVE_ACTIVITY_LIMIT })}
    ${assistLive.partialText ? `<div class="ai-assist-partial">${escapeHtml(assistLive.partialText)}</div>` : ""}`;
}
function assistPendingHtml() {
  if (!assistPending) return "";
  return `<div id="aiAssistPending" class="ai-assist-msg ai-assist-msg-assistant ai-assist-pending" aria-live="polite">${assistPendingInnerHtml()}</div>`;
}
function assistMessagesHtml() {
  return assistHistory.length
    ? assistHistory.map(assistMessageHtml).join("") + assistPendingHtml()
    : `<p class="ai-assist-empty">Ask a question about this page — how something works, what a field means, or how to do a task.</p>`;
}
function assistAgentOptionsHtml() {
  return [["claude", "Claude"], ["codex", "Codex"]].map(([value, label]) => `<option value="${value}" ${assistAgent === value ? "selected" : ""}>${label}</option>`).join("");
}
function assistModelOptionsHtml() {
  const list = assistModelLists[assistAgent];
  const options = [`<option value="" ${assistModel ? "" : "selected"}>Default model</option>`];
  const known = new Set();
  for (const model of list || []) {
    known.add(model.id);
    const title = model.description ? ` title="${escapeHtml(model.description)}"` : "";
    options.push(`<option value="${escapeHtml(model.id)}"${title} ${assistModel === model.id ? "selected" : ""}>${escapeHtml(model.label || model.id)}${model.isDefault ? " (default)" : ""}</option>`);
  }
  // A model typed in earlier (or saved before the list loaded) stays selectable.
  if (assistModel && !known.has(assistModel)) options.push(`<option value="${escapeHtml(assistModel)}" selected>${escapeHtml(assistModel)}</option>`);
  if (list === null) options.push(`<option value="" disabled>Loading models…</option>`);
  options.push(`<option value="__custom__">Other…</option>`);
  return options.join("");
}
function refreshAssistModelSelect(panel) {
  const select = panel.querySelector("#aiAssistModel");
  if (select) select.innerHTML = assistModelOptionsHtml();
}
function ensureAssistModels(panel, agent) {
  if (assistModelLists[agent] !== null || assistModelLoads[agent]) return;
  assistModelLoads[agent] = getJson(`/ai/models?agent=${agent}`)
    .then((result) => { assistModelLists[agent] = Array.isArray(result.models) ? result.models : []; })
    .catch(() => { assistModelLists[agent] = []; })
    .finally(() => { delete assistModelLoads[agent]; if (agent === assistAgent) refreshAssistModelSelect(panel); });
}
function assistPanelHtml() {
  return `
    <div class="ai-assist-head">
      <strong>AI Assist</strong>
      <button type="button" id="aiAssistNewChat" class="ai-assist-new-chat" title="Start a new conversation">New chat</button>
      <button type="button" id="aiAssistClose" class="ai-assist-close" title="Close" aria-label="Close">×</button>
    </div>
    <div class="ai-assist-agent-row">
      <select id="aiAssistAgent" class="ai-assist-agent-select" title="Which CLI answers your question" aria-label="Agent">${assistAgentOptionsHtml()}</select>
      <select id="aiAssistModel" class="ai-assist-model-select" title="Which model the CLI uses" aria-label="Model">${assistModelOptionsHtml()}</select>
    </div>
    <div class="seg ai-assist-mode" id="aiAssistMode">
      <button type="button" data-mode="user" class="${assistMode === "user" ? "active" : ""}">End-User</button>
      <button type="button" data-mode="designer" class="${assistMode === "designer" ? "active" : ""}">Designer</button>
    </div>
    <div id="aiAssistMessages" class="ai-assist-messages">${assistMessagesHtml()}</div>
    <form id="aiAssistForm" class="ai-assist-form">
      <textarea id="aiAssistInput" class="ai-assist-input" placeholder="${assistMode === "designer" ? "Ask how to edit this…" : "Ask about this page…"}" rows="2"></textarea>
      <button type="submit" class="ai-assist-send" title="Send" aria-label="Send">➤</button>
    </form>`;
}
function isNearBottom(element) { return element.scrollHeight - element.scrollTop - element.clientHeight < 60; }
// Streaming updates touch only the pending bubble, so an open "Show prompt" or "Activity" section
// in earlier messages isn't collapsed every second, and scrolling up to read isn't yanked back
// down unless the reader was already following the bottom.
function updateAssistPending(panel) {
  const messages = panel.querySelector("#aiAssistMessages");
  const pending = messages?.querySelector("#aiAssistPending");
  if (!messages || !pending) return;
  const follow = isNearBottom(messages);
  pending.innerHTML = assistPendingInnerHtml();
  if (follow) messages.scrollTop = messages.scrollHeight;
}
function renderAssistMessages(panel) {
  const messages = panel.querySelector("#aiAssistMessages");
  if (!messages) return;
  messages.innerHTML = assistMessagesHtml();
  messages.scrollTop = messages.scrollHeight;
}
function wireAssistPanel(panel) {
  // `panel` here is #aiAssistBody (see initAiAssist) — the drawer's own hidden/shown state lives
  // on its outer #aiAssistPanel wrapper (which also now hosts the resize handle as a sibling of
  // this body), so Close has to reach for that ancestor by id rather than toggling `panel` itself.
  panel.querySelector("#aiAssistClose")?.addEventListener("click", () => {
    const outer = document.getElementById("aiAssistPanel");
    if (outer) outer.hidden = true;
  });
  panel.querySelector("#aiAssistAgent")?.addEventListener("change", (event) => {
    assistAgent = event.target.value === "codex" ? "codex" : "claude";
    saveAssistAgent(assistAgent);
    assistModel = loadAssistModel(assistAgent);
    refreshAssistModelSelect(panel);
    ensureAssistModels(panel, assistAgent);
  });
  panel.querySelector("#aiAssistModel")?.addEventListener("change", (event) => {
    let value = event.target.value;
    if (value === "__custom__") {
      const typed = window.prompt(`Model name for ${assistAgent} (e.g. ${assistAgent === "codex" ? "gpt-5.1-codex" : "sonnet"}); leave empty for the default:`, assistModel);
      value = typed === null ? assistModel : typed.trim();
      if (value && !/^[A-Za-z0-9][A-Za-z0-9._:\[\]-]{0,99}$/.test(value)) { window.alert(`"${value}" is not a valid model name.`); value = assistModel; }
    }
    assistModel = value;
    saveAssistModel(assistAgent, assistModel);
    refreshAssistModelSelect(panel);
  });
  ensureAssistModels(panel, assistAgent);
  panel.querySelector("#aiAssistNewChat")?.addEventListener("click", () => {
    if (assistPending) assistFinish?.({ cancelled: true });
    assistHistory = [];
    assistSessionIds = { claude: null, codex: null };
    panel.innerHTML = assistPanelHtml();
    wireAssistPanel(panel);
  });
  panel.querySelector("#aiAssistMode").querySelectorAll("button").forEach((btn) => btn.addEventListener("click", () => {
    if (btn.dataset.mode === assistMode) return;
    assistMode = btn.dataset.mode;
    panel.innerHTML = assistPanelHtml();
    wireAssistPanel(panel);
  }));
  // Delegated, so buttons inside re-rendered message HTML (Show prompt, the pending bubble's
  // Cancel) work without re-wiring after every update.
  panel.querySelector("#aiAssistMessages").addEventListener("click", (event) => {
    const cancel = event.target.closest("[data-action='cancel']");
    if (cancel) { assistFinish?.({ cancelled: true }); return; }
    const toggle = event.target.closest(".ai-assist-show-prompt");
    if (!toggle) return;
    const pre = panel.querySelector(`.ai-assist-prompt[data-msg-index="${toggle.dataset.msgIndex}"]`);
    if (!pre) return;
    pre.hidden = !pre.hidden;
    toggle.textContent = pre.hidden ? "Show prompt" : "Hide prompt";
  });
  const form = panel.querySelector("#aiAssistForm");
  const input = panel.querySelector("#aiAssistInput");
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || assistPending) return;
    input.value = "";
    assistHistory.push({ role: "user", text: question });
    assistPending = true;
    assistLive = { partialText: "", requestId: null, startedAt: Date.now(), activity: [] };
    const agent = assistAgent;
    const model = assistModel;
    renderAssistMessages(panel);
    // The elapsed count keeps ticking even when neither text nor activity is arriving, as proof
    // the request is still alive; it only rewrites that one span.
    if (assistElapsedTimer) clearInterval(assistElapsedTimer);
    assistElapsedTimer = setInterval(() => {
      const elapsed = panel.querySelector("#aiAssistPending .ai-assist-elapsed");
      if (assistPending && elapsed) elapsed.textContent = `${assistElapsedSeconds()}s`;
    }, 1000);

    const page = { title: document.title, url: location.pathname + location.search, ...assistContext };
    const sessionId = assistSessionIds[agent] || null;
    const payload = { question, mode: assistMode, agent, model: model || undefined, page, history: assistHistory.slice(0, -1).slice(-10), sessionId };
    let settled = false;
    const es = new EventSource(`/ai/ask-stream?payload=${encodeURIComponent(JSON.stringify(payload))}`);
    assistEventSource = es;
    const metaFor = (result) => [result?.agent || agent, result?.model || model || "default model", `${assistElapsedSeconds()}s`].join(" · ");

    // Ends this request exactly once, whichever way it ends: answered, failed, or cancelled.
    const finish = ({ message, cancelled } = {}) => {
      if (settled) return;
      settled = true;
      es.close();
      if (cancelled && assistLive.requestId) postJson("/ai/cancel", { requestId: assistLive.requestId }).catch(() => {});
      if (message) assistHistory.push(message);
      else {
        const partial = assistLive.partialText.trim();
        const text = cancelled
          ? (partial ? `${partial}\n\n(Cancelled.)` : "Cancelled.")
          : "Sorry, I couldn't get an answer: connection lost";
        assistHistory.push({ role: "assistant", text, activity: settleActivity(assistLive.activity), meta: metaFor(null) });
      }
      assistPending = false;
      assistFinish = null;
      assistEventSource = null;
      if (assistElapsedTimer) { clearInterval(assistElapsedTimer); assistElapsedTimer = null; }
      renderAssistMessages(panel);
    };
    assistFinish = finish;

    es.addEventListener("requestId", (event) => { assistLive.requestId = JSON.parse(event.data).requestId; });
    es.addEventListener("chunk", (event) => {
      assistLive.partialText += JSON.parse(event.data).text;
      updateAssistPending(panel);
    });
    es.addEventListener("activity", (event) => {
      assistLive.activity = applyActivity(assistLive.activity, JSON.parse(event.data));
      updateAssistPending(panel);
    });
    es.addEventListener("done", (event) => {
      const result = JSON.parse(event.data);
      assistSessionIds[agent] = result.sessionId || null;
      // Prefer the accumulated stream text (what the user has been watching arrive) over
      // result.answer as the displayed message — they should be identical, but the stream is
      // what was actually shown, so use it as the source of truth for what gets saved to history.
      const text = assistLive.partialText.trim() || result.answer;
      finish({ message: { role: "assistant", text, prompt: result.prompt, demo: result.demo || false, activity: settleActivity(assistLive.activity), meta: result.demo ? "" : metaFor(result) } });
    });
    es.addEventListener("error", (event) => {
      // EventSource's own "error" fires both for a real server-sent error event AND for a
      // transport-level failure (connection dropped, server never responded) — event.data is
      // only present in the former case, so a generic message covers the latter.
      if (settled) return;
      let message = "connection lost";
      try { message = JSON.parse(event.data).error || message; } catch { /* transport-level error, no data */ }
      const partial = assistLive.partialText.trim();
      finish({ message: { role: "assistant", text: `${partial ? partial + "\n\n" : ""}Sorry, I couldn't get an answer: ${message}`, activity: settleActivity(assistLive.activity), meta: metaFor(null) } });
    });
  });
}
const ASSIST_WIDTH_KEY = "mde-workbench:assist-width";
const ASSIST_WIDTH_MIN = 260, ASSIST_WIDTH_MAX = 720;
function applyAssistWidth(panel, px) {
  panel.style.width = Math.max(ASSIST_WIDTH_MIN, Math.min(ASSIST_WIDTH_MAX, px)) + "px";
}
function initAiAssistResizer(panel) {
  const handle = document.getElementById("aiAssistResizer");
  if (!handle) return;
  try {
    const stored = Number(localStorage.getItem(ASSIST_WIDTH_KEY));
    if (stored) applyAssistWidth(panel, stored);
  } catch { /* ignore */ }
  handle.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    document.body.style.cursor = "col-resize";
    const onMove = (moveEvent) => {
      // The panel is right-docked, so dragging the handle LEFT should grow it — width is
      // measured from the handle's new position to the panel's own right edge, same
      // "opposite-direction" math makeResizer() uses for the existing right panel in app.js.
      const rect = panel.getBoundingClientRect();
      applyAssistWidth(panel, rect.right - moveEvent.clientX);
    };
    const onUp = (upEvent) => {
      handle.releasePointerCapture(upEvent.pointerId);
      document.body.style.cursor = "";
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      try { localStorage.setItem(ASSIST_WIDTH_KEY, String(Math.round(panel.getBoundingClientRect().width))); } catch { /* ignore */ }
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
  });
}
export function initAiAssist() {
  const toggle = document.getElementById("aiAssistToggle");
  const panel = document.getElementById("aiAssistPanel");
  const body = document.getElementById("aiAssistBody");
  if (!toggle || !panel || !body) return;
  initAiAssistResizer(panel);
  const openPanel = () => {
    body.innerHTML = assistPanelHtml();
    wireAssistPanel(body);
    panel.hidden = false;
    document.getElementById("aiAssistInput")?.focus();
  };
  toggle.addEventListener("click", () => {
    if (!panel.hidden) { panel.hidden = true; return; }
    openPanel();
  });
  // Command links in a page (e.g. the Work view's "Release Current") send a Method command to
  // the AI as if typed: open the panel if needed, then submit the question through its own form.
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[data-ai-command], a[href='#release-current']") : null;
    if (!link) return;
    event.preventDefault();
    const command = link.dataset.aiCommand || "/release";
    if (panel.hidden) openPanel();
    const input = document.getElementById("aiAssistInput");
    if (!input) return;
    input.value = command;
    document.getElementById("aiAssistForm")?.requestSubmit();
  });
}

export function initCurrentUser() {
  const toggle = document.getElementById("currentUserToggle");
  const popover = document.getElementById("currentUserPopover");
  const roleSelect = document.getElementById("currentUserRole");
  if (!toggle || !popover || !roleSelect) return;
  updateCurrentUserToggleLabel();
  const closePopover = () => { popover.hidden = true; };
  const openPopover = async () => {
    const user = loadCurrentUser();
    try {
      const roles = (await getJson("/roles")).roles?.actors || [];
      roleSelect.innerHTML = `<option value="">—</option>${roles.map((r) => `<option ${r === user.role ? "selected" : ""}>${escapeHtml(r)}</option>`).join("")}`;
    } catch { roleSelect.innerHTML = `<option value="">—</option>`; }
    document.getElementById("currentUserName").value = user.name || "";
    const bypass = document.getElementById("currentUserBypass");
    if (bypass) bypass.checked = Boolean(user.bypassAuthorization);
    popover.hidden = false;
  };
  toggle.addEventListener("click", (event) => {
    event.stopPropagation(); // don't let this same click immediately re-trigger the outside-click closer below
    if (!popover.hidden) { closePopover(); return; }
    openPopover();
  });
  popover.addEventListener("click", (event) => event.stopPropagation()); // clicks inside (select, input, Save) must not bubble to the outside-click closer
  document.getElementById("currentUserSave").addEventListener("click", () => {
    saveCurrentUser({ name: document.getElementById("currentUserName").value.trim(), role: roleSelect.value, bypassAuthorization: Boolean(document.getElementById("currentUserBypass")?.checked) });
    updateCurrentUserToggleLabel();
    closePopover();
  });
  document.addEventListener("click", closePopover);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closePopover(); });
  // Load execution roles only when the user opens the popover.

}
