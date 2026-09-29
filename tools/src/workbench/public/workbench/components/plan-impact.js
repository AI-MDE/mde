// Active-plan impact badges: per-path change status (added/modified/deleted), +/- line counts and
// diff preview for files the selected plan touches — extracted from app.js. The three maps are
// (re)set from /api/tree's payload by tree-nav.js's loadTree() via setPlanImpacts().

import { el } from "../services/dom.js";

let normalizeNavPath = (p) => p;

export function init(deps) {
  ({ normalizeNavPath } = deps);
}

let activePlanImpactedFiles = new Set();
let activePlanImpactStatuses = new Map();
let activePlanImpactDetails = new Map();

// Called by tree-nav.js's loadTree() with each /api/tree payload.
function setPlanImpacts(payload) {
  activePlanImpactedFiles = new Set((Array.isArray(payload.activePlanImpactedFiles) ? payload.activePlanImpactedFiles : []).map(normalizeNavPath));
  activePlanImpactStatuses = new Map(Object.entries((payload && payload.activePlanImpactStatuses) || {}).map(([path, status]) => [normalizeNavPath(path), normalizeImpactStatus(status)]));
  activePlanImpactDetails = new Map(Object.entries((payload && payload.activePlanImpactDetails) || {}).map(([path, detail]) => [normalizeNavPath(path), normalizeImpactDetail(detail)]));
}

function normalizeImpactStatus(status) {
  const value = String(status || "").toLowerCase();
  if (
    value === "added" ||
    value === "deleted" ||
    value === "modified" ||
    value === "added-modified" ||
    value === "added-deleted" ||
    value === "modified-deleted" ||
    value === "added-modified-deleted"
  ) return value;
  return "modified";
}

function normalizeImpactDetail(detail) {
  const raw = detail && typeof detail === "object" ? detail : {};
  const status = normalizeImpactStatus(raw.status);
  return {
    status,
    additions: Number(raw.additions) || 0,
    deletions: Number(raw.deletions) || 0,
    diffLines: Array.isArray(raw.diffLines) ? raw.diffLines.map((line) => String(line)) : [],
  };
}

function impactStatusForPath(path) {
  const normalized = normalizeNavPath(path);
  return activePlanImpactStatuses.get(normalized) || (activePlanImpactedFiles.has(normalized) ? "modified" : "");
}

function impactDetailForPath(path) {
  const normalized = normalizeNavPath(path);
  return activePlanImpactDetails.get(normalized) || (impactStatusForPath(path) ? { status: impactStatusForPath(path), additions: 0, deletions: 0 } : null);
}

function impactChangeSummary(detail) {
  if (!detail || !String(detail.status || "").includes("modified")) return "";
  if (!detail.additions && !detail.deletions) return "";
  return `+${detail.additions} -${detail.deletions}`;
}

function impactStatusLabel(status) {
  const normalized = normalizeImpactStatus(status);
  return normalized.split("-").map((part) => {
    if (part === "added") return "Added";
    if (part === "deleted") return "Deleted";
    return "Modified";
  }).join("/");
}

function renderImpactDiffPreview(detail, options = {}) {
  if (!detail || detail.status !== "modified" || !Array.isArray(detail.diffLines) || !detail.diffLines.length) return null;
  const preview = el("section", { class: options.panel ? "plan-impact-diff plan-impact-diff-panel" : "plan-impact-diff" });
  if (options.panel) {
    const title = impactChangeSummary(detail) ? `Plan changes ${impactChangeSummary(detail)}` : "Plan changes";
    preview.appendChild(el("div", { class: "plan-impact-diff-title", text: title }));
  }
  for (const line of detail.diffLines.slice(0, 80)) {
    let cls = "plan-impact-diff-context";
    if (line.startsWith("+")) cls = "plan-impact-diff-add";
    else if (line.startsWith("-")) cls = "plan-impact-diff-del";
    else if (line.startsWith("@@")) cls = "plan-impact-diff-hunk";
    preview.appendChild(el("div", { class: `plan-impact-diff-line ${cls}`, text: line }));
  }
  return preview;
}

export { setPlanImpacts, impactStatusForPath, impactDetailForPath, impactChangeSummary, impactStatusLabel, renderImpactDiffPreview };
