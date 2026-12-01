// Timeline view (GET /api/timeline): commits, releases, reviews and work files by day, with the
// branch-graph rail and two-commit "Create Review" selection bar — extracted from app.js.

import { getJson } from "../services/api-client.js";
import { escapeHtml, el } from "../services/dom.js";
import { getCurrentPath, setCurrentPath } from "../services/router.js";

let hideAppHost = () => {};
let syncBrowserHistory = () => {};
let renderBreadcrumb = () => {};
let clearTracePanel = () => {};
let loadFileDetails = () => {};
let setDocTabState = () => {};
let applyNavSelection = () => {};
let bindWorkbenchFileLinks = () => {};
let openReview = async () => {};
let setRightTab = () => {};
let showPrPackageDialog = async () => {};
let showReviewCreateForm = async () => {};
let loadFile = async () => {};
let showCommitDiff = async () => {};

export function init(deps) {
  ({ hideAppHost, syncBrowserHistory, renderBreadcrumb, clearTracePanel, loadFileDetails, setDocTabState, applyNavSelection, bindWorkbenchFileLinks, openReview, setRightTab, showPrPackageDialog, showReviewCreateForm, loadFile, showCommitDiff } = deps);
}

// The commit chosen in the Timeline: shown in the right panel (CommitDetails), kept across the
// Timeline's redraws (a live refresh), so the panel follows it.
let selectedCommit = null;

// One commit in the right panel's Details: its message, author, date, and the project's files it
// changed (GET /api/timeline/commit). A file opens with what the commit changed in it, marked
// (review.js showCommitDiff); a deleted file is listed, not opened.
class CommitDetails {
  static async show(ref) {
    selectedCommit = ref;
    // Details first: switching to it redraws the panel with the (empty) file details.
    await setRightTab("details");
    const panel = document.getElementById("detailsPanel");
    if (!panel) return;
    panel.innerHTML = `<p class="details-loading" role="status">Loading the commit…</p>`;
    let commit;
    try {
      commit = await getJson(`/api/timeline/commit?hash=${encodeURIComponent(ref)}`);
    } catch (err) {
      if (selectedCommit === ref) panel.innerHTML = `<p class="empty-state">Could not load the commit: ${escapeHtml(String(err.message || err))}</p>`;
      return;
    }
    if (selectedCommit !== ref || getCurrentPath() !== "__timeline__") return;
    panel.innerHTML = CommitDetails.html(commit);
    panel.querySelectorAll("[data-commit-file]").forEach((link) => link.addEventListener("click", async (e) => {
      e.preventDefault();
      const path = link.dataset.commitFile;
      await loadFile(path);
      if (!commit.uncommitted) await showCommitDiff(path, commit.shortHash || commit.hash);
    }));
  }

  static html(commit) {
    const when = commit.at && !commit.uncommitted ? new Date(commit.at).toLocaleString() : "";
    const files = commit.files || [];
    const rows = files.map((f) => {
      const name = f.status === "D"
        ? `<span class="commit-file-path">${escapeHtml(f.path)}</span>`
        : `<a href="#" class="commit-file-path" data-commit-file="${escapeHtml(f.path)}" title="Open ${escapeHtml(f.path)}${commit.uncommitted ? "" : ", with what this commit changed in it"}">${escapeHtml(f.path)}</a>`;
      return `<li class="commit-file commit-file-${escapeHtml(f.status)}">
        <span class="commit-file-status" title="${escapeHtml(f.label)}">${escapeHtml(f.label)}</span>
        ${name}${f.from ? `<span class="commit-file-from">from ${escapeHtml(f.from)}</span>` : ""}
      </li>`;
    }).join("");
    return `<div class="commit-details">
      <h3 class="commit-details-title">${commit.uncommitted ? "Uncommitted changes" : `Commit <code>${escapeHtml(commit.shortHash)}</code>`}</h3>
      ${commit.uncommitted ? "" : `<p class="commit-details-subject">${escapeHtml(commit.subject)}</p>`}
      ${commit.body ? `<p class="commit-details-body">${escapeHtml(commit.body)}</p>` : ""}
      ${commit.uncommitted ? "" : `<p class="commit-details-meta">${escapeHtml(commit.author)}${when ? ` · ${escapeHtml(when)}` : ""}</p>`}
      <h4 class="commit-details-count">${files.length} file${files.length === 1 ? "" : "s"} changed in this project</h4>
      ${files.length ? `<ul class="commit-files">${rows}</ul>` : `<p class="empty-state">No file of this project changed.</p>`}
      ${files.length && !commit.uncommitted ? `<p class="commit-details-hint">Click a file to open it with this commit's changes marked.</p>` : ""}
    </div>`;
  }
}

const TIMELINE_KIND_META = {
  commit: { icon: "⎇", label: "Commit" },
  release: { icon: "🚀", label: "Release" },
  review: { icon: "☑", label: "Review" },
  work: { icon: "📝", label: "Work" },
};

// A commit's status (TimelineService's ReleaseStatus), as shown and as explained on hover.
const RELEASE_STATUS_LABEL = { released: "released", reviewed: "reviewed", "in-review": "in review", pending: "pending" };
const RELEASE_STATUS_HELP = {
  released: "In the latest release",
  reviewed: "In the range of a review that is done: closed, or every page assessed",
  "in-review": "In the range of a review still open, not every page assessed",
  pending: "Neither released nor in a review",
};

function timelineEntryDetailHtml(entry) {
  if (entry.kind === "commit" || entry.kind === "release") {
    const d = entry.detail || {};
    const tags = (d.tags || []).map((t) => `<span class="timeline-tag-chip">${escapeHtml(t)}</span>`).join("");
    const statusChip = entry.kind === "commit" && d.releaseStatus
      ? ` <span class="timeline-status-chip timeline-status-chip-${escapeHtml(d.releaseStatus)}" title="${escapeHtml(RELEASE_STATUS_HELP[d.releaseStatus] || "")}">${escapeHtml(RELEASE_STATUS_LABEL[d.releaseStatus] || d.releaseStatus)}</span>`
      : "";
    // Only a commit that IS some branch's tip (or the synthetic
    // uncommitted-changes row) shows branch-name chip(s) — repeating them on
    // every commit in the lane would just be noise; the rail's color already
    // carries the lane identity down through the rest of that branch's
    // history. Several branches can share one tip commit (a branch just
    // created off another, no commits of its own yet) — show one chip per
    // branch rather than picking a single winner and hiding the rest.
    const branchChip = (d.branchTips || []).map((name) =>
      `<span class="timeline-branch-chip" style="border-color:${_timelineLaneColor(d.lane || 0)}">${escapeHtml(name)}${d.isUncommitted ? " (uncommitted)" : ""}</span>`
    ).join("");
    const hashLabel = d.isUncommitted ? "" : `${escapeHtml(d.shortHash || "")} · `;
    const authorLabel = d.isUncommitted ? "" : `${escapeHtml(d.author || "")}`;
    return `<span class="timeline-meta">${hashLabel}${authorLabel}</span>${branchChip}${statusChip}${tags}`;
  }
  if (entry.kind === "review") {
    const d = entry.detail || {};
    return `<span class="timeline-meta">Scope: ${escapeHtml((d.scope || []).join(", ") || "none")} · ${d.reviewedCount || 0} / ${d.pageCount || 0} assessed</span>`;
  }
  if (entry.kind === "work") {
    const d = entry.detail || {};
    return `<span class="timeline-meta">${escapeHtml(d.path || "")}</span>`;
  }
  return "";
}

const TIMELINE_LANE_COLORS = ["#6b8afd", "#f2994a", "#27ae60", "#bb6bd9", "#eb5757", "#2d9cdb", "#f2c94c"];

function _timelineLaneColor(lane) {
  return TIMELINE_LANE_COLORS[lane % TIMELINE_LANE_COLORS.length];
}

// One row's slice of the branch graph rail, pinned as the leftmost column of
// every row (commit, release, review, work, and day-divider rows alike) so
// the graph reads as one unbroken column down the whole panel instead of a
// per-entry decoration. Built from CSS-positioned segments (not fixed-size
// SVG) because rows have no fixed height here — a wrapped title or a day
// header is taller than a one-line commit row, and percentage/flex-based
// absolute positioning adapts to that automatically where a hardcoded SVG
// pixel height would misalign the moment a row wraps.
//
// Every lane that is "in flight" at this row (has a commit somewhere above
// AND somewhere below it in the flattened, newest-first list) gets a plain
// vertical pass-through line for its full height. On TOP of that, this
// entry's own lane (if it's commit-like) gets: a line segment only down to
// its dot (not the full height, so the dot reads as sitting ON the line,
// not floating below it), the dot itself, and — for a merge or a fork whose
// parent lives in a different lane — a colored connector continuing to that
// parent's lane for the bottom half of the row.
function _timelineGraphRailHtml(entry, flatEntries, railWidth) {
  const isCommitLike = entry.kind === "commit" || entry.kind === "release";
  const d = entry.detail || {};
  const idx = flatEntries.indexOf(entry);
  const segments = [];

  const commitLikeBefore = flatEntries.slice(0, idx).filter((e) => e.kind === "commit" || e.kind === "release");
  const commitLikeAfter = flatEntries.slice(idx + 1).filter((e) => e.kind === "commit" || e.kind === "release");
  const lanesBefore = new Set(commitLikeBefore.map((e) => e.detail?.lane || 0));
  const lanesAfter = new Set(commitLikeAfter.map((e) => e.detail?.lane || 0));

  const laneX = (lane) => 8 + lane * 14;

  // Full-height pass-through for every lane in flight, excluding this row's
  // own lane if it's commit-like (that one gets custom above/below segments
  // below so the dot sits correctly on top of it).
  const ownLane = isCommitLike ? (d.lane || 0) : null;
  const inFlightLanes = new Set([...lanesBefore].filter((l) => lanesAfter.has(l)));
  if (isCommitLike) inFlightLanes.delete(ownLane);
  // A lane also needs a pass-through line for JUST the top half or bottom
  // half when it starts or ends adjacent to this exact row (so a fork point
  // one row away still looks continuous rather than gapped).
  for (const lane of inFlightLanes) {
    const x = laneX(lane);
    const color = _timelineLaneColor(lane);
    segments.push(`<div class="timeline-rail-line" style="left:${x}px;top:0;bottom:0;background:${color};opacity:.3"></div>`);
  }

  if (isCommitLike) {
    const x = laneX(ownLane);
    const color = _timelineLaneColor(ownLane);

    // Upward half: only if the row directly above continues this same lane.
    const prev = idx > 0 ? flatEntries[idx - 1] : null;
    const prevIsCommitLike = prev && (prev.kind === "commit" || prev.kind === "release");
    if (prevIsCommitLike && (prev.detail?.lane || 0) === ownLane) {
      segments.push(`<div class="timeline-rail-line" style="left:${x}px;top:0;height:50%;background:${color}"></div>`);
    }

    // Downward half: one segment per parent — straight if the parent stays
    // in this lane, a diagonal (CSS gradient wedge, approximated as a
    // colored triangle-ish skew) to the parent's lane otherwise.
    for (const parentShort of d.parents || []) {
      const parentEntry = flatEntries.find((e) => e.detail?.shortHash === parentShort);
      const parentLane = parentEntry ? (parentEntry.detail?.lane || 0) : ownLane;
      if (parentLane === ownLane) {
        segments.push(`<div class="timeline-rail-line" style="left:${x}px;top:50%;height:50%;background:${color}"></div>`);
      } else {
        const parentX = laneX(parentLane);
        const parentColor = _timelineLaneColor(parentLane);
        const left = Math.min(x, parentX);
        const width = Math.abs(parentX - x);
        const flip = parentX < x ? "1" : "0";
        segments.push(`<svg class="timeline-rail-fork" style="left:${left}px;width:${width}px;top:50%;height:50%;" viewBox="0 0 ${width} 20" preserveAspectRatio="none">
          <path d="M ${flip === "1" ? width : 0} 0 C ${flip === "1" ? width : 0} 12, ${flip === "1" ? 0 : width} 12, ${flip === "1" ? 0 : width} 20" stroke="${parentColor}" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>
        </svg>`);
      }
    }

    const dotFill = d.isUncommitted ? "none" : color;
    const dotStroke = d.isUncommitted ? color : "none";
    const dotDash = d.isUncommitted ? "dashed" : "solid";
    segments.push(`<div class="timeline-rail-dot${d.isUncommitted ? " timeline-rail-dot-hollow" : ""}" style="left:${x}px;${d.isUncommitted ? `border-color:${dotStroke};border-style:${dotDash}` : `background:${dotFill}`}"></div>`);
  }

  return `<div class="timeline-graph-rail" style="width:${railWidth}px">${segments.join("")}</div>`;
}

// A day-divider row sits BETWEEN two real entries (or at the very top/bottom
// of the list) and carries no commit of its own, but every lane still "in
// flight" across it — active both before and after — needs a full-height
// pass-through line so the graph doesn't visibly reset at each date change.
// flatIndex is the position the divider would occupy if it were spliced into
// flatEntries (i.e. the index of the first real entry that follows it).
function _timelineDividerRailHtml(flatEntries, flatIndex, railWidth) {
  const commitLikeBefore = flatEntries.slice(0, flatIndex).filter((e) => e.kind === "commit" || e.kind === "release");
  const commitLikeAfter = flatEntries.slice(flatIndex).filter((e) => e.kind === "commit" || e.kind === "release");
  const lanesBefore = new Set(commitLikeBefore.map((e) => e.detail?.lane || 0));
  const lanesAfter = new Set(commitLikeAfter.map((e) => e.detail?.lane || 0));
  const inFlightLanes = [...lanesBefore].filter((l) => lanesAfter.has(l));
  const segments = inFlightLanes.map((lane) => {
    const x = 8 + lane * 14;
    const color = _timelineLaneColor(lane);
    return `<div class="timeline-rail-line" style="left:${x}px;top:0;bottom:0;background:${color};opacity:.3"></div>`;
  });
  return `<div class="timeline-graph-rail" style="width:${railWidth}px">${segments.join("")}</div>`;
}

function _dayKeyFor(atIso) {
  const parsed = new Date(atIso);
  return Number.isNaN(parsed.getTime())
    ? (atIso || "").slice(0, 10)
    : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

function timelineDayLabel(dayKey) {
  // dayKey is a bare "YYYY-MM-DD" local-calendar-day key (see loadTimelineView) —
  // parse its parts directly rather than via `new Date(dayKey)`, which treats a
  // bare date string as UTC midnight and would shift the label a day off in
  // negative-UTC-offset timezones.
  const [y, m, d] = dayKey.split("-").map(Number);
  if (!y || !m || !d) return dayKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
}

// Timeline: a vertical, chronologically-merged feed of the three things that
// mark project progress — commits, review sessions, and dated work/ record
// files — grouped by day, newest first. Lives in the right panel (a Trace-
// tab sibling) rather than the main doc pane, so it stays visible alongside
// whatever file is currently open instead of replacing it.
async function loadTimelineView(options = {}) {
  const historyMode = options.historyMode || "push";
  hideAppHost();
  setCurrentPath("__timeline__");
  syncBrowserHistory(getCurrentPath(), historyMode);
  document.getElementById("docTitle").textContent = "Timeline";
  renderBreadcrumb("");
  clearTracePanel();
  loadFileDetails("", { force: true });
  setDocTabState({ path: null, isSpec: false });
  applyNavSelection();

  const doc = document.getElementById("doc");
  doc.innerHTML = `<div id="timelinePanel" class="right-timeline-panel"></div><div id="timelineSelectionBarHost"></div>`;
  await loadTimelinePanel();
}

async function loadTimelinePanel() {
  const panel = document.getElementById("timelinePanel");
  if (!panel) return;
  panel.innerHTML = `<p class="empty-state">Loading timeline…</p>`;

  let data;
  try {
    data = await getJson("/api/timeline");
  } catch (err) {
    panel.innerHTML = `<p class="empty-state">Failed to load timeline: ${escapeHtml(String(err))}</p>`;
    return;
  }

  const entries = data.entries || [];
  if (!entries.length) {
    panel.innerHTML = `<p class="empty-state">No commits, reviews, or work files found yet.</p>`;
    return;
  }

  // Group by LOCAL calendar day, not a substring of the raw timestamp — git
  // commit timestamps carry a real UTC offset (e.g. -04:00) while work-file
  // entries are bare local dates, so slicing the ISO string's first 10
  // characters would split same-evening events across two day headers
  // whenever an offset crosses midnight in either direction.
  const days = new Map();
  for (const entry of entries) {
    const parsed = new Date(entry.at);
    const day = Number.isNaN(parsed.getTime())
      ? (entry.at || "").slice(0, 10)
      : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(entry);
  }

  // The branch graph rail: entries arrive newest-first, each commit-like
  // entry already carries its lane index from the backend (a minimal
  // git-graph-style layout — see _assign_lanes in timeline.py) except the
  // synthetic "uncommitted changes" entry, which has no lane of its own and
  // inherits whichever lane its branch's tip commit occupies.
  const flatEntries = [...days.values()].flat();
  const laneByBranchTip = new Map();
  for (const entry of flatEntries) {
    const d = entry.detail || {};
    if (d.lane != null) for (const name of d.branchTips || []) laneByBranchTip.set(name, d.lane);
  }
  for (const entry of flatEntries) {
    const d = entry.detail || {};
    if (d.lane == null) {
      const matchedName = (d.branchTips || []).find((name) => laneByBranchTip.has(name));
      if (matchedName) d.lane = laneByBranchTip.get(matchedName);
    }
  }
  const maxLane = Math.max(0, ...flatEntries.map((e) => (e.detail && e.detail.lane) || 0));
  const railWidth = 16 + maxLane * 14;

  // A commit is where a branch STARTS (in this graph's view of history) when
  // its own lane differs from every one of its parents' lanes — i.e. the
  // fork point. Label it with the branch name so lane color alone isn't the
  // only way to tell "a new branch began here" and which one it is.
  for (const entry of flatEntries) {
    const d = entry.detail || {};
    if (entry.kind !== "commit" && entry.kind !== "release") continue;
    if (!d.parents || !d.parents.length) continue;
    const ownLane = d.lane || 0;
    const parentLanes = d.parents.map((p) => {
      const parentEntry = flatEntries.find((e) => e.detail?.shortHash === p);
      return parentEntry ? (parentEntry.detail?.lane || 0) : ownLane;
    });
    if (parentLanes.every((l) => l !== ownLane)) {
      d.isBranchOrigin = true;
      d.originBranchName = (d.branches || [])[0] || (d.branchTips || [])[0] || "";
    }
  }

  // One flat, continuous list — day headers are ROWS in the same <ol> as the
  // entries, not separate sections each starting their own list. Splitting
  // into per-day <ol>s broke the graph rail visually at every day boundary
  // (each list restarted its own connector) and left the rail floating next
  // to each entry rather than forming one unbroken column down the panel.
  const rows = [];
  for (const [day, dayEntries] of days.entries()) {
    rows.push({ isDayDivider: true, day });
    for (const entry of dayEntries) rows.push({ entry });
  }
  // Precompute each row's position in flatEntries (day-divider rows aren't
  // themselves in flatEntries, but need to know "the next real entry's
  // index" to ask the rail helper which lanes are in flight across them).
  let _flatCursor = 0;
  for (const row of rows) {
    if (row.isDayDivider) {
      row.flatIndex = _flatCursor;
    } else {
      _flatCursor += 1;
    }
  }

  panel.innerHTML = `
    <div class="timeline-view">
      <p class="types-view-subtitle">Last ${entries.length} events.</p>
      <div class="timeline-track">
        <ol class="timeline-entries">
          ${rows.map((row) => {
            if (row.isDayDivider) {
              const dividerRail = _timelineDividerRailHtml(flatEntries, row.flatIndex, railWidth);
              return `<li class="timeline-day-divider">
                ${dividerRail}
                <h2 class="timeline-day-label">${escapeHtml(timelineDayLabel(row.day))}</h2>
              </li>`;
            }
            const entry = row.entry;
            const meta = TIMELINE_KIND_META[entry.kind] || { icon: "•", label: entry.kind };
            // Every entry opens something: a commit its files (right panel), a review, a work file.
            const commitRef = entry.kind === "commit" || entry.kind === "release" ? (entry.detail?.isUncommitted ? "uncommitted" : entry.detail?.hash) : null;
            const clickable = Boolean(commitRef) || entry.kind === "review" || entry.kind === "work";
            const kindLabel = entry.detail?.isUncommitted ? "Uncommitted" : meta.label;
            // Only plain commits get a release-status color (released /
            // reviewed / pending, relative to the nearest release tag) —
            // a "release" entry IS the release point, and review/work
            // entries have their own fixed kind color.
            const releaseStatus = entry.kind === "commit" ? entry.detail?.releaseStatus : null;
            const statusClass = releaseStatus ? ` timeline-status-${releaseStatus}` : "";
            // Both "commit" and "release" entries are real git commits —
            // either can anchor a Review's baseline/target.
            const isCommitLike = entry.kind === "commit" || entry.kind === "release";
            const commitHash = isCommitLike ? entry.detail?.hash : null;
            const packageLink = releaseStatus === "pending" && !entry.detail?.isUncommitted
              ? `<button type="button" class="timeline-package-link" data-timeline-package="1" title="Create a Pull Request Package (packages everything since the last package)">Package</button>`
              : "";
            const rail = _timelineGraphRailHtml(entry, flatEntries, railWidth);
            const branchOriginBanner = entry.detail?.isBranchOrigin
              ? `<div class="timeline-branch-origin" style="color:${_timelineLaneColor(entry.detail.lane || 0)}">
                   New branch <strong>${escapeHtml(entry.detail.originBranchName || "")}</strong> · ${escapeHtml(timelineDayLabel(_dayKeyFor(entry.at)))}
                 </div>`
              : "";
            return `
            <li class="timeline-entry timeline-entry-${entry.kind}${statusClass}">
              ${rail}
              ${isCommitLike && !entry.detail?.isUncommitted ? `
              <label class="timeline-select" title="Select for Review">
                <input type="checkbox" class="timeline-select-checkbox" data-timeline-commit="${escapeHtml(commitHash || "")}" data-timeline-commit-title="${escapeHtml(entry.title)}">
              </label>` : `<span class="timeline-select-spacer"></span>`}
              <div class="timeline-entry-clickzone${clickable ? " timeline-entry-clickable" : ""}${commitRef && commitRef === selectedCommit ? " selected" : ""}"
                   ${commitRef ? `data-timeline-commit-open="${escapeHtml(commitRef)}" title="Show this commit's files in the right panel"` : ""}
                   ${entry.kind === "review" ? `data-timeline-review="${escapeHtml(entry.id)}"` : ""}
                   ${entry.kind === "work" ? `data-workbench-file="${escapeHtml(entry.detail?.path || "")}"` : ""}>
                <span class="timeline-entry-icon" title="${escapeHtml(releaseStatus ? `${meta.label} · ${releaseStatus}` : meta.label)}">${meta.icon}</span>
                <div class="timeline-entry-body">
                  ${branchOriginBanner}
                  <div class="timeline-entry-title"><span class="timeline-kind timeline-kind-${escapeHtml(entry.detail?.isUncommitted ? "uncommitted" : entry.kind)}">${escapeHtml(kindLabel)}</span> ${escapeHtml(entry.title)}${packageLink}</div>
                  ${timelineEntryDetailHtml(entry)}
                </div>
              </div>
            </li>`;
          }).join("")}
        </ol>
      </div>
    </div>`;

  bindWorkbenchFileLinks(panel);
  panel.querySelectorAll("[data-timeline-review]").forEach((el) => {
    el.addEventListener("click", async () => {
      await openReview(el.dataset.timelineReview);
      await setRightTab("details");
    });
  });

  // A commit opens its files in the right panel; the chosen one stays marked, and is shown again
  // after a redraw.
  panel.querySelectorAll("[data-timeline-commit-open]").forEach((zone) => {
    zone.addEventListener("click", (e) => {
      if (e.target.closest("button, input, a")) return;
      panel.querySelectorAll(".timeline-entry-clickzone.selected").forEach((z) => z.classList.remove("selected"));
      zone.classList.add("selected");
      CommitDetails.show(zone.dataset.timelineCommitOpen);
    });
  });
  if (selectedCommit && panel.querySelector(`[data-timeline-commit-open="${CSS.escape(selectedCommit)}"]`)) CommitDetails.show(selectedCommit);

  panel.querySelectorAll("[data-timeline-package]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await showPrPackageDialog();
    });
  });

  panel.querySelectorAll(".timeline-select-checkbox").forEach((cb) => {
    cb.addEventListener("change", () => updateTimelineSelectionBar(panel));
  });
  updateTimelineSelectionBar(panel);
}

// Exactly two selected commits (in either order) enables a floating bar
// offering to create a Review spanning them — baseline is whichever is
// chronologically earlier in the feed (the timeline renders newest-first,
// so the LATER-appearing checked entry is the earlier commit).
function updateTimelineSelectionBar(panel) {
  let bar = document.getElementById("timelineSelectionBar");
  const checked = [...panel.querySelectorAll(".timeline-select-checkbox:checked")];

  if (checked.length !== 2) {
    if (bar) bar.remove();
    return;
  }

  // DOM order within the panel is newest-first; the one appearing LATER in
  // that order is chronologically earlier (baseline), the one appearing
  // FIRST is later (target).
  const allCheckboxes = [...panel.querySelectorAll(".timeline-select-checkbox")];
  const [targetEl, baselineEl] = checked.sort(
    (a, b) => allCheckboxes.indexOf(a) - allCheckboxes.indexOf(b)
  );
  const baselineHash = baselineEl.dataset.timelineCommit;
  const targetHash = targetEl.dataset.timelineCommit;
  const baselineTitle = baselineEl.dataset.timelineCommitTitle;
  const targetTitle = targetEl.dataset.timelineCommitTitle;

  if (!bar) {
    bar = el("div", { id: "timelineSelectionBar", class: "timeline-selection-bar" });
    const host = document.getElementById("timelineSelectionBarHost") || panel;
    host.appendChild(bar);
  }
  bar.innerHTML = `
    <div class="timeline-selection-summary">
      <span class="timeline-selection-label">Baseline</span>
      <span class="timeline-selection-title">${escapeHtml(baselineTitle || "")}</span>
      <span class="timeline-selection-arrow">→</span>
      <span class="timeline-selection-label">Target</span>
      <span class="timeline-selection-title">${escapeHtml(targetTitle || "")}</span>
    </div>
    <button type="button" id="timelineCreateReview" class="timeline-selection-create">Create Review</button>`;

  document.getElementById("timelineCreateReview")?.addEventListener("click", async () => {
    await showReviewCreateForm({
      title: `Review: ${targetTitle}`,
      scope: ["app"],
      baselineCommit: baselineHash,
      targetCommit: targetHash,
    });
    panel.querySelectorAll(".timeline-select-checkbox:checked").forEach((cb) => { cb.checked = false; });
    updateTimelineSelectionBar(panel);
  });
}

export { loadTimelineView };
