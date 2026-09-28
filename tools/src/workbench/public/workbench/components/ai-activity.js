// Background-activity log for one AI Assist answer — what the agent is doing while it isn't writing
// answer text (reading files, running commands, thinking). The server streams normalized records
// (see ai.js's parseClaudeActivity/parseCodexActivity) as SSE "activity" events:
//   { kind: "status", label }  { kind: "tool", id, label }  { kind: "tool-done", id, label?, error }
//   { kind: "done", label, error }
// applyActivity folds each record into a display list of { kind, id?, label, state } entries,
// state being "running" | "done" | "error". Kept free of DOM access so it is unit-testable in Node.

export function applyActivity(list, record) {
  if (!record || typeof record !== "object") return list;
  const next = list.slice();
  const indexOfTool = (id) => (id == null ? -1 : next.findIndex((entry) => entry.kind === "tool" && entry.id === id));
  if (record.kind === "status") {
    const last = next[next.length - 1];
    if (last && last.kind === "status" && last.label === record.label) return list;
    next.push({ kind: "status", label: String(record.label || ""), state: "done" });
    return next;
  }
  if (record.kind === "tool") {
    const index = indexOfTool(record.id);
    if (index < 0) { next.push({ kind: "tool", id: record.id, label: String(record.label || "tool"), state: "running" }); return next; }
    // claude announces a call first by bare tool name, then again with its full input: keep the
    // more descriptive label, never regress one that has already finished.
    const existing = next[index];
    const label = record.label && String(record.label).length >= existing.label.length ? String(record.label) : existing.label;
    next[index] = { ...existing, label };
    return next;
  }
  if (record.kind === "tool-done") {
    const index = indexOfTool(record.id);
    const state = record.error ? "error" : "done";
    if (index < 0) { next.push({ kind: "tool", id: record.id, label: String(record.label || "tool"), state }); return next; }
    next[index] = { ...next[index], state, label: next[index].label || String(record.label || "tool") };
    return next;
  }
  if (record.kind === "done") {
    // The run is over: nothing can still be running, whatever events went missing.
    for (let i = 0; i < next.length; i++) if (next[i].state === "running") next[i] = { ...next[i], state: "done" };
    next.push({ kind: "done", label: String(record.label || "Done"), state: record.error ? "error" : "done" });
    return next;
  }
  return list;
}

// Marks anything still running as stopped — used when the run ends without a "done" record
// (cancelled, killed, connection lost), so no spinner is left turning in the saved message.
export function settleActivity(list) {
  return list.map((entry) => (entry.state === "running" ? { ...entry, state: "error" } : entry));
}

export function toolCount(list) {
  return list.filter((entry) => entry.kind === "tool").length;
}

const ICONS = { running: "◌", done: "✓", error: "✗" };

// limit, when given, shows only the most recent entries (the live view), with a count of hidden
// earlier ones, so a long tool-heavy run doesn't push the answer text out of sight.
export function activityListHtml(list, escapeHtml, { limit } = {}) {
  if (!list.length) return "";
  const hidden = limit && list.length > limit ? list.length - limit : 0;
  const shown = hidden ? list.slice(-limit) : list;
  const items = shown.map((entry) => {
    const icon = entry.kind === "status" ? "•" : ICONS[entry.state] || "•";
    return `<li class="ai-activity-item ai-activity-${entry.kind} is-${entry.state}"><span class="ai-activity-icon" aria-hidden="true">${icon}</span><span class="ai-activity-label">${escapeHtml(entry.label)}</span></li>`;
  }).join("");
  const more = hidden ? `<li class="ai-activity-more">… ${hidden} earlier step${hidden === 1 ? "" : "s"}</li>` : "";
  return `<ul class="ai-activity-list">${more}${items}</ul>`;
}
