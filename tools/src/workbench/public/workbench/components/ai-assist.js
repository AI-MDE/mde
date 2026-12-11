// AI Assist panel + current-user popover. AI Assist is reachable from every page via the
// header's ✨ icon, as a floating drawer or popped out into its own window; the "Set user"
// popover sets the x-actor/x-role headers every role-checked request sends (see
// api-client.js's currentUserRequestHeaders), and the development-only authorization bypass.
//
// setAssistContext({...}) is the one export other parts of the app (app.js's own loadFile, and
// every extracted view module) call to say what's currently on screen, so an AI Assist question
// can be answered with real page context instead of just document.title/location. It's exported
// (not just used internally) because app.js needs the SAME reference back — see its own
// loadViewModules()/init() wiring, which threads it into every view module's init(deps) the
// same way this module receives its own dependencies below.
import { getJson, postJson, projectApiUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";
import { loadCurrentUser, saveCurrentUser } from "../services/api-client.js";
import { applyActivity, settleActivity, activityListHtml, toolCount } from "./ai-activity.js";

export function updateCurrentUserToggleLabel() {
  const toggle = document.getElementById("currentUserToggle");
  if (!toggle) return;
  const user = loadCurrentUser();
  // The avatar alone: who you act as (name, role) and the bypass are in its tooltip, and a bypass
  // also rings the avatar, so it stays visible at a glance.
  const bypass = user.bypassAuthorization ? "\nAuthorization bypassed (development)" : "";
  toggle.classList.toggle("user-bypassed", Boolean(user.bypassAuthorization));
  if (!user.name && !user.role) {
    toggle.innerHTML = `<span class="user-avatar user-avatar-empty" aria-hidden="true">&#128100;</span>`;
    toggle.title = `Set the user and role you act as${bypass}`;
    toggle.setAttribute("aria-label", "Set user");
    return;
  }
  const label = user.name || user.role;
  const words = label.trim().split(/\s+/);
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : label.slice(0, 2)).toUpperCase();
  let hash = 0;
  for (const ch of label) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  toggle.innerHTML = `<span class="user-avatar" aria-hidden="true" style="background:hsl(${hash} 55% 42%)">${escapeHtml(initials)}</span>`;
  const who = `${user.name || "(no name)"}${user.role ? ` · ${user.role}` : ""}`;
  toggle.title = `Acting as ${who}${bypass}\nClick to change`;
  toggle.setAttribute("aria-label", `Acting as ${who}`);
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
// The AI Assist window: the panel popped out into its own browser window (index.html?assist=window),
// showing only the panel. The main Workbench window and it talk over a BroadcastChannel scoped to
// the project: the main window sends what is on screen as it changes; the conversation moves to
// the popped-out window when it opens and back when it closes; a command link in a page is sent
// to it when it is open.
const isAssistWindow = new URLSearchParams(location.search).get("assist") === "window";
const ASSIST_WINDOW_NAME = "mde-ai-assist";
let assistChannel = null;
let assistWindowOpen = false; // main window: a popped-out window is open for this project
function channel() {
  if (!assistChannel && typeof BroadcastChannel === "function") assistChannel = new BroadcastChannel(`mde-ai-assist:${document.body?.dataset.projectRoot || location.pathname}`);
  return assistChannel;
}
const pageContext = () => ({ title: document.title, url: location.pathname + location.search, ...assistContext });
const conversation = () => ({ history: assistHistory, sessionIds: assistSessionIds, mode: assistMode });
function adoptConversation(state) {
  if (!state) return;
  assistHistory = Array.isArray(state.history) ? state.history : [];
  assistSessionIds = state.sessionIds || { claude: null, codex: null };
  if (state.mode === "designer" || state.mode === "user") assistMode = state.mode;
}
export function setAssistContext(context) {
  assistContext = context || {};
  if (!isAssistWindow && assistWindowOpen) channel()?.postMessage({ type: "context", context: pageContext() });
}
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
// Token use under an answer: this answer's, and the conversation's so far (every answer's input and
// output, as the CLIs report them; a resumed session's input includes the earlier turns again).
const tokens = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : String(n));
function usageText(usage, history) {
  if (!usage) return "";
  const parts = [`${tokens(usage.input)} in${usage.cachedInput ? ` (${tokens(usage.cachedInput)} cached)` : ""}`, `${tokens(usage.output)} out`];
  if (typeof usage.costUsd === "number") parts.push(`$${usage.costUsd.toFixed(usage.costUsd < 1 ? 3 : 2)}`);
  const all = history.filter((m) => m.usage).map((m) => m.usage).concat(usage);
  if (all.length > 1) {
    const total = all.reduce((sum, u) => sum + u.input + u.output, 0);
    const cost = all.some((u) => typeof u.costUsd === "number") ? all.reduce((sum, u) => sum + (u.costUsd || 0), 0) : null;
    parts.push(`chat ${tokens(total)} tokens${cost != null ? `, $${cost.toFixed(cost < 1 ? 3 : 2)}` : ""}`);
  }
  return parts.join(" · ");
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
// Access methods are distinct from the End-User/Designer chat modes.
// This is an honest hand-off UI: the external MCP prototype is operator-started;
// do not issue credentials through the Workbench until its admin boundary exists.
const LOCAL_AGENT_PROMPT = "Read bootstrap.md and follow the project's Goal and Method. Start with mde proceed.";
const REMOTE_AGENT_PROMPT = "Use the connected MDE MCP server. Call bootstrap first, follow the project's Goal and Method, and run verification on the server.";
function agentAccessHtml() {
  const root = document.body?.dataset.projectRoot || "";
  return `
    <details class="ai-assist-access" style="padding:6px 10px">
      <summary>AI access methods</summary>
      <div style="display:grid;gap:10px;margin:8px 0">
        <section>
          <strong>1. AI Assist</strong>
          <p>Chat here using the configured Claude or Codex CLI. Select End-User or Designer below.</p>
        </section>
        <section>
          <strong>2. Local agent</strong>
          <p>Open the project in Claude Code, Codex or another agent with folder access.</p>
          ${root ? `<code style="overflow-wrap:anywhere">${escapeHtml(root)}</code>` : ""}
          <p><button type="button" class="ai-assist-new-chat" data-copy-agent-prompt="local">Copy agent prompt</button></p>
        </section>
        <section>
          <strong>3. External agent (MCP)</strong>
          <p><strong>Local prototype only.</strong> An operator must start the MCP service for this project. Remote access, Workbench key issuance and revocation are not enabled yet.</p>
          <p>Local test endpoint: <code>http://127.0.0.1:3092/mcp</code>. Configure the operator-issued key in a compatible client, not in chat.</p>
          <p>Do not expose the prototype remotely. Production requires isolated execution and authenticated project-scoped access.</p>
          <button type="button" class="ai-assist-new-chat" data-copy-agent-prompt="remote">Copy MCP agent prompt</button>
        </section>
      </div>
      <p id="aiAssistAccessStatus" role="status" aria-live="polite"></p>
    </details>`;
}
function wireAgentAccess(panel) {
  panel.querySelectorAll("[data-copy-agent-prompt]").forEach(button => {
    button.addEventListener("click", async () => {
      const prompt = button.dataset.copyAgentPrompt === "remote" ? REMOTE_AGENT_PROMPT : LOCAL_AGENT_PROMPT;
      const status = panel.querySelector("#aiAssistAccessStatus");
      try {
        await navigator.clipboard.writeText(prompt);
        if (status) status.textContent = "Prompt copied.";
      } catch {
        // Clipboard may be unavailable on a non-secure origin. Show text to copy instead.
        if (status) status.textContent = prompt;
      }
    });
  });
}

function assistPanelHtml() {
  return `
    <div class="ai-assist-head">
      <strong>AI Assist</strong>
      <button type="button" id="aiAssistNewChat" class="ai-assist-new-chat" title="Start a new conversation">New chat</button>
      ${isAssistWindow
        ? `<button type="button" id="aiAssistDock" class="ai-assist-new-chat" title="Move AI Assist back into the Workbench window">Dock</button>`
        : `<button type="button" id="aiAssistPopOut" class="ai-assist-new-chat" title="Open AI Assist in its own window">Pop out ⧉</button>`}
      <button type="button" id="aiAssistClose" class="ai-assist-close" title="Close" aria-label="Close">×</button>
    </div>
    ${agentAccessHtml()}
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
  wireAgentAccess(panel);
  // `panel` here is #aiAssistBody (see initAiAssist) — the drawer's own hidden/shown state lives
  // on its outer #aiAssistPanel wrapper (which also now hosts the resize handle as a sibling of
  // this body), so Close has to reach for that ancestor by id rather than toggling `panel` itself.
  panel.querySelector("#aiAssistClose")?.addEventListener("click", () => {
    if (isAssistWindow) { window.close(); return; } // closing hands the conversation back (pagehide)
    const outer = document.getElementById("aiAssistPanel");
    if (outer) outer.hidden = true;
  });
  panel.querySelector("#aiAssistPopOut")?.addEventListener("click", () => popOutAssist());
  panel.querySelector("#aiAssistDock")?.addEventListener("click", () => {
    if (assistPending) { window.alert("Wait for the current answer, or cancel it, before docking."); return; }
    channel()?.postMessage({ type: "dock", state: conversation(), open: true });
    window.close();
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

    const page = isAssistWindow ? { ...assistContext } : pageContext();
    const sessionId = assistSessionIds[agent] || null;
    // The payload travels in the URL (EventSource is GET only), and a server rejects a URL past its
    // header limit (Node: 16 KB) before the request is ever handled, which the browser reports as a
    // lost connection. So the history carries only what the server uses, each turn's role and text,
    // capped, and none at all once the CLI session already holds the conversation.
    const history = sessionId ? [] : assistHistory.slice(0, -1).slice(-6).map((m) => ({ role: m.role, text: String(m.text || "").slice(0, 1500) }));
    const payload = { question, mode: assistMode, agent, model: model || undefined, page, history, sessionId };
    let settled = false;
    const es = new EventSource(projectApiUrl(`/ai/ask-stream?payload=${encodeURIComponent(JSON.stringify(payload))}`));
    assistEventSource = es;
    const metaFor = (result) => [result?.agent || agent, result?.model || model || "default model", `${assistElapsedSeconds()}s`, usageText(result?.usage, assistHistory)].filter(Boolean).join(" · ");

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
      finish({ message: { role: "assistant", text, prompt: result.prompt, demo: result.demo || false, activity: settleActivity(assistLive.activity), meta: result.demo ? "" : metaFor(result), ...(result.usage ? { usage: result.usage } : {}) } });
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
// Main window: open (or focus) the popped-out window, handing it the conversation.
function popOutAssist() {
  if (assistPending) { window.alert("Wait for the current answer, or cancel it, before popping out."); return; }
  const url = new URL(location.href);
  url.search = "";
  for (const [key, value] of new URLSearchParams(location.search)) if (key === "folder") url.searchParams.set(key, value);
  url.searchParams.set("assist", "window");
  // Opening by name finds an already open AI Assist window instead of opening a second one.
  const win = window.open("", ASSIST_WINDOW_NAME, "popup,width=480,height=820");
  if (!win) { window.alert("The browser blocked the pop-up window; allow pop-ups for the Workbench."); return; }
  let blank = true;
  try { blank = win.location.href === "about:blank"; } catch { /* another origin: treat as new */ }
  if (blank) win.location.href = url.toString();
  win.focus();
  const panel = document.getElementById("aiAssistPanel");
  if (panel) panel.hidden = true;
}

// The popped-out window: only the panel, filling the window.
function initAssistWindow(panel, body) {
  document.body.classList.add("assist-window");
  document.title = "AI Assist";
  const render = () => { body.innerHTML = assistPanelHtml(); wireAssistPanel(body); };
  render();
  panel.hidden = false;
  const ch = channel();
  if (!ch) return;
  ch.addEventListener("message", (event) => {
    const msg = event.data || {};
    if (msg.type === "context") assistContext = msg.context || {};
    else if (msg.type === "state") { adoptConversation(msg.state); assistContext = msg.context || assistContext; if (!assistPending) render(); }
    else if (msg.type === "ping") ch.postMessage({ type: "here" });
    else if (msg.type === "command") {
      window.focus();
      const input = document.getElementById("aiAssistInput");
      if (!input || assistPending) return;
      input.value = msg.text;
      document.getElementById("aiAssistForm")?.requestSubmit();
    }
  });
  ch.postMessage({ type: "hello" });
  // Closing the window, however it closes, hands the conversation back to the main window.
  window.addEventListener("pagehide", () => {
    if (assistPending) assistFinish?.({ cancelled: true });
    ch.postMessage({ type: "dock", state: conversation(), open: false });
  });
}

export function initAiAssist() {
  const toggle = document.getElementById("aiAssistToggle");
  const panel = document.getElementById("aiAssistPanel");
  const body = document.getElementById("aiAssistBody");
  if (!panel || !body) return;
  if (isAssistWindow) { initAssistWindow(panel, body); return; }
  if (!toggle) return;
  initAiAssistResizer(panel);
  const ch = channel();
  ch?.addEventListener("message", (event) => {
    const msg = event.data || {};
    if (msg.type === "hello") {
      // The popped-out window takes the conversation and what is on screen.
      assistWindowOpen = true;
      ch.postMessage({ type: "state", state: conversation(), context: pageContext() });
      panel.hidden = true;
    } else if (msg.type === "here") assistWindowOpen = true;
    else if (msg.type === "dock") {
      assistWindowOpen = false;
      adoptConversation(msg.state);
      if (msg.open) openPanel(); else if (!panel.hidden) { body.innerHTML = assistPanelHtml(); wireAssistPanel(body); }
    }
  });
  ch?.postMessage({ type: "ping" }); // a window popped out before this page (re)loaded answers "here"
  const openPanel = () => {
    body.innerHTML = assistPanelHtml();
    wireAssistPanel(body);
    panel.hidden = false;
    document.getElementById("aiAssistInput")?.focus();
  };
  toggle.addEventListener("click", () => {
    if (assistWindowOpen) { popOutAssist(); return; } // focuses the open AI Assist window
    if (!panel.hidden) { panel.hidden = true; return; }
    openPanel();
  });
  // Command links in a page (e.g. the Work view's "Release Current") send a Method command to
  // the AI as if typed: open the panel if needed, then submit the question through its own form.
  document.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest("a[data-ai-command], a[href='#release-current']") : null;
    if (!link) return;
    event.preventDefault();
    const command = link.dataset.aiCommand || "mde release";
    if (assistWindowOpen) { ch?.postMessage({ type: "command", text: command }); popOutAssist(); return; }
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
