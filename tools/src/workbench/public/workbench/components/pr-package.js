// "Create Pull Request Package" dialogs — extracted from app.js. See the comment on
// prPackageState below for how a package relates to Review sessions.

import { getJson, projectApiUrl } from "../services/api-client.js";
import { escapeHtml } from "../services/dom.js";

let showReviewCreateForm = async () => {};

export function init(deps) {
  ({ showReviewCreateForm } = deps);
}

// "Create Pull Request Package": stages + commits the CURRENT working-tree
// diff (git status), locally only. Deliberately distinct from Review
// Sessions, which compare any two existing commits — a package is the
// pre-commit side of the workflow, a review is the post-commit side. Once a
// package is committed, its new commit composes naturally as a review's
// target (parent commit as baseline) via the "Open as Review" shortcut.
const prPackageState = { files: [] };

function vcsApiUrl(suffix = "") {
  return projectApiUrl("/api/vcs" + suffix);
}

// Reuses reviews.py's SCOPE_ROOTS keys so a package's files map onto the
// same scope vocabulary a review session understands.
const PR_PACKAGE_SCOPE_ROOTS = {
  requirements: "specs/requirements",
  architecture: "specs/architecture",
  design: "specs/design",
  app: "app",
};

function scopesForPaths(paths) {
  const scopes = new Set();
  for (const p of paths) {
    for (const [scope, root] of Object.entries(PR_PACKAGE_SCOPE_ROOTS)) {
      if (p === root || p.startsWith(root + "/")) scopes.add(scope);
    }
  }
  return [...scopes];
}

// Keeps prPackageState.files/lastPackage current -- consumed by
// showPrPackageDialog()'s rendering below. The old "Git changes" section in
// the Trace tab (its own summary display + "Create Pull Request Package"
// button) was removed; that trigger now lives only on the Timeline tab
// ("data-timeline-package"), and the summary text moved into the Details
// tab's Git section (see loadDetailsPrPackageSummary, an independent fetch
// of the same GET /api/vcs/status data).
async function refreshPrPackageSummary() {
  let data;
  try {
    data = await getJson(vcsApiUrl("/status"));
  } catch (err) {
    return;
  }
  if (!data.available) return;
  prPackageState.files = data.files || [];
  prPackageState.lastPackage = data.lastPackage || null;
}

// Renders the package's file list in the same visual language as an active
// Review's tree (review-list rows + a review-progress-style summary line,
// review-changed-icon for the changed-since-marker dot) instead of a
// bespoke checkbox widget — packaging your own changes and reviewing
// someone else's use the same "list of files with status" pattern.
function renderPrPackageFiles() {
  const container = document.getElementById("prPackageFiles");
  if (!container) return;
  if (!prPackageState.files.length) {
    container.innerHTML = `<p class="review-list-empty">No changes since the last package.</p>`;
    return;
  }
  const committedCount = prPackageState.files.filter((f) => f.alreadyCommitted).length;
  const progress = committedCount
    ? `${prPackageState.files.length} file(s) · ${committedCount} already committed`
    : `${prPackageState.files.length} file(s)`;
  container.innerHTML = `
    <div class="review-progress">${escapeHtml(progress)}</div>
    <ul class="review-list pr-package-list">
      ${prPackageState.files.map((f) => `
        <li>
          <label class="review-list-item pr-package-list-item">
            <input type="checkbox" checked class="pr-package-checkbox" data-pr-package-path="${escapeHtml(f.path)}" data-pr-package-committed="${f.alreadyCommitted ? "1" : ""}">
            <span class="review-list-title">${escapeHtml(f.path)}</span>
            <span class="review-list-meta">
              ${escapeHtml(f.label)}
              ${f.alreadyCommitted ? `<span class="review-changed-icon" title="Already committed since the last package">●</span> already committed` : ""}
            </span>
          </label>
        </li>`).join("")}
    </ul>`;
}

async function showPrPackageDialog() {
  await refreshPrPackageSummary();
  renderPrPackageFiles();
  const errorEl = document.getElementById("prPackageError");
  if (errorEl) errorEl.hidden = true;
  const messageField = document.getElementById("prPackageMessage");
  if (messageField) messageField.value = "";
  const dialog = document.getElementById("prPackageDialog");
  if (dialog && typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
}

function hidePrPackageDialog() {
  const dialog = document.getElementById("prPackageDialog");
  if (dialog && dialog.open) dialog.close();
}

async function submitPrPackage() {
  const selectedEls = [...document.querySelectorAll("[data-pr-package-path]:checked")];
  const selected = selectedEls.map((el) => el.dataset.prPackagePath);
  const hasUncommitted = selectedEls.some((el) => !el.dataset.prPackageCommitted);
  const message = document.getElementById("prPackageMessage")?.value.trim() || "";
  const errorEl = document.getElementById("prPackageError");
  if (!selected.length) {
    if (errorEl) { errorEl.textContent = "Select at least one file."; errorEl.hidden = false; }
    return;
  }
  // A message is only required when there's something new to commit — a
  // package consisting entirely of already-committed files just advances
  // the marker, and doesn't create a new commit to write a message for.
  if (hasUncommitted && !message) {
    if (errorEl) { errorEl.textContent = "A commit message is required for the uncommitted files."; errorEl.hidden = false; }
    return;
  }
  let data;
  try {
    const res = await fetch(vcsApiUrl("/commit"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paths: selected, message }),
    });
    data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (errorEl) { errorEl.textContent = data.error || "Commit failed."; errorEl.hidden = false; }
      return;
    }
  } catch (err) {
    if (errorEl) { errorEl.textContent = String(err); errorEl.hidden = false; }
    return;
  }

  hidePrPackageDialog();
  await refreshPrPackageSummary();
  showPrPackageDone(data);
}

function showPrPackageDone(data) {
  const summaryEl = document.getElementById("prPackageDoneSummary");
  if (summaryEl) {
    summaryEl.textContent = data.committed
      ? `Committed ${data.paths.length} file(s) as ${data.commitHash || "?"}: "${data.message}"`
      : `Packaged ${data.paths.length} already-committed file(s) up to ${data.commitHash || "?"} — no new commit was needed.`;
  }
  const dialog = document.getElementById("prPackageDoneDialog");
  if (dialog) {
    dialog.dataset.commitHash = data.commitHash || "";
    dialog.dataset.parentHash = data.parentHash || "";
    dialog.dataset.message = data.message || "";
    dialog.dataset.paths = JSON.stringify(data.paths || []);
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
  }
}

function hidePrPackageDone() {
  const dialog = document.getElementById("prPackageDoneDialog");
  if (dialog && dialog.open) dialog.close();
}

// Opens the just-committed package as a Review: baseline = the parent
// commit, target = the new commit, scope = whatever the packaged files'
// top-level folders map onto in reviews.py's SCOPE_ROOTS.
async function openPrPackageAsReview() {
  const dialog = document.getElementById("prPackageDoneDialog");
  if (!dialog) return;
  const parentHash = dialog.dataset.parentHash || "";
  const commitHash = dialog.dataset.commitHash || "";
  const message = dialog.dataset.message || "";
  const paths = JSON.parse(dialog.dataset.paths || "[]");
  hidePrPackageDone();

  const scope = scopesForPaths(paths);
  await showReviewCreateForm({
    title: message.split("\n")[0].slice(0, 80) || "Pull request package",
    scope: scope.length ? scope : ["app"],
    baselineCommit: parentHash,
    targetCommit: commitHash,
  });
}

// Dialog button wiring + initial status fetch; called once from app.js's init().
function initPrPackage() {
  document.getElementById("prPackageCancel")?.addEventListener("click", hidePrPackageDialog);
  document.getElementById("prPackageSubmit")?.addEventListener("click", submitPrPackage);
  document.getElementById("prPackageDoneClose")?.addEventListener("click", hidePrPackageDone);
  document.getElementById("prPackageOpenAsReview")?.addEventListener("click", openPrPackageAsReview);
  refreshPrPackageSummary();
}

export { vcsApiUrl, refreshPrPackageSummary, showPrPackageDialog, initPrPackage };
