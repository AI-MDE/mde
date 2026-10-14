// The Evidence area, readable (method/metamodel/evidence/): the Evidence Package as a dashboard,
// and a bar on each of its reports. Built from evidence/package.json, which `mde verify` writes
// beside README.md:
//
//   - the dashboard: the verdict, when and for which commit, a warning when the evidence is older
//     than the code or specs, then one card per item by group (Build and tests, Built and tested,
//     Conformance, Audit) with its status, result, and what it proves, opening its report;
//     then the open findings;
//   - the bar on a report the package links: "Evidence · <item> · n of N", previous and next
//     report, and back to the dashboard.
//
// The README (the same package, as Markdown) stays one click away.
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export type EvidenceItem = { id: string; title: string; proves: string; status: string; detail: string; count?: string | null; report: string | null; log: string | null };
export type EvidencePackage = {
  type: "evidence-package"; producedAt: string; commit: string | null; dirty: boolean; verdict: string; summary: string;
  toolsVersion?: string; fingerprint?: string; // stamped by mde verify (evidence-fingerprint.mjs)
  groups: { name: string; items: EvidenceItem[] }[];
  findings: { file: string; exists: boolean; open: { id: string; topic: string; disposition: string; blocking: boolean }[]; closed: number };
  // The audit, summed (mde verify, from evidence/audit/): counts per report, and the fakes, most severe first.
  audit?: { genuine: number; fake: number; notExercised: number;
    reports: { target: string; file: string; genuine: number | null; fake: number | null; notExercised: number | null }[];
    fakes: { target: string; concern: string; severity: string | null; fix: string | null; file: string }[] };
};

/** The audit, summed, under the verdict: totals, a line per report, and the most severe fakes. */
function auditBlock(pkg: EvidencePackage | null, link: (projectPath: string) => string): string {
  if (!pkg) return "";
  const a = pkg.audit;
  if (!a || !a.reports.length) return `<section class="evidence-audit"><h2>Audit</h2><p class="evidence-muted">Not audited yet: say <code>mde audit</code> to the agent; a sub-agent, or a new session, judges every Target in scope.</p></section>`;
  const rows = a.reports.map((r) => `<tr><td><a href="${esc(link(r.file))}">${esc(r.target)}</a></td><td>${r.genuine ?? "—"}</td><td${r.fake ? ' class="evidence-audit-fake"' : ""}>${r.fake ?? "—"}</td><td>${r.notExercised ?? "—"}</td></tr>`).join("");
  const fakes = a.fakes.slice(0, 10).map((f) => `<li><strong>${esc(f.severity || "unrated")}</strong> · <a href="${esc(link(f.file))}">${esc(f.target)}</a>: ${esc(f.concern)}${f.fix ? ` <span class="evidence-muted">— ${esc(f.fix)}</span>` : ""}</li>`).join("");
  return `<section class="evidence-audit"><h2>Audit</h2>
    <p><strong>${a.genuine} genuine · ${a.fake} fake · ${a.notExercised} not exercised</strong>, judged by a second agent (<code>mde audit</code>) across ${a.reports.length} reports.</p>
    <table class="evidence-audit-table"><thead><tr><th>Target</th><th>Genuine</th><th>Fake</th><th>Not exercised</th></tr></thead><tbody>${rows}</tbody></table>
    ${fakes ? `<p>Most severe fakes:</p><ul class="evidence-audit-fakes">${fakes}</ul>${a.fakes.length > 10 ? `<p class="evidence-muted">… and ${a.fakes.length - 10} more, in the reports.</p>` : ""}` : ""}
  </section>`;
}
/** Why the evidence may no longer describe the code: null when it does. */
/** Why the Evidence may not hold. `rejected`: `mde verify` did not write it as it is (no fingerprint, or edited), so its results are not shown. */
export type Staleness = { reason: string; rejected?: boolean } | null;

const STATUS: Record<string, { icon: string; label: string }> = {
  passed: { icon: "✅", label: "Passed" }, failed: { icon: "❌", label: "Failed" }, partial: { icon: "⚠️", label: "Partial" },
  missing: { icon: "➖", label: "Missing" }, skipped: { icon: "⏭️", label: "Skipped" }, present: { icon: "📄", label: "Present" },
};
const status = (s: string) => STATUS[s] || { icon: "•", label: s };

export function isEvidencePackage(v: any): v is EvidencePackage {
  return v?.type === "evidence-package" && Array.isArray(v.groups) && v.groups.every((g: any) => Array.isArray(g?.items))
    && (!v.findings || Array.isArray(v.findings.open));
}

/** The package's reports in reading order: every item that has one. */
export function evidenceReports(pkg: EvidencePackage): EvidenceItem[] {
  return pkg.groups.flatMap((g) => g.items).filter((i) => i.report);
}

/** A box of the board (evidence-outline.mjs evidenceBoard): an item's latest result, or pending, or later. */
export type EvidenceBox = { id: string; title: string; proves: string; state: string; detail: string | null; report: string | null; log: string | null; target: string };
/** A Check of a Target, as a claim: passed, failed, not-run, not-applicable, waived, or later, with its witness. */
export type EvidenceClaim = {
  id: string; feature: string; text: string; state: string; why: string | null; target: string;
  witness: { boxes?: { id: string; title: string; report: string | null }[]; scenarios?: { file: string; line: number; name: string; status: string }[] } | null;
};
/** A Target's dates in the current slice (work/targets.json), and whether verification or audit is older than its completion. */
export type EvidenceTargetDates = { completed: string | null; verified: string | null; audited: string | null };
export type EvidenceBoardTarget = { id: string; title: string; stage: string; state: string; why: string | null; dates?: EvidenceTargetDates; stale?: { verify: boolean; audit: boolean } | null; boxes: EvidenceBox[]; claims?: EvidenceClaim[] };
export type EvidenceBoard = {
  targets: EvidenceBoardTarget[]; verdict: string; informational: boolean;
  counts: {
    due: number; passed: number; failed: number; partial: number; missing: number; pending: number; later: number; inProgress?: number; waived?: number;
    checks?: { due: number; passed: number; failed: number; notRun: number; waived: number; notApplicable: number };
  };
  failed: EvidenceBox[]; short: EvidenceBox[]; claimsFailed?: EvidenceClaim[]; claimsNotRun?: EvidenceClaim[]; notKept: { id: string; title: string; why: string | null }[];
};
/** What the page is for: the Goal's scope, its Strategy, the stage reached (evidence-outline.mjs evidenceOutline). */
export type EvidenceScope = {
  scope: "whole" | { capabilities: string[] }; strategy: string | null; stage: string | null; fallback: boolean;
  /** The slice the work's records cover (work/targets.json): its capabilities and use cases; `dated` when the work records its Targets. */
  slice?: { id: string; scope: { capabilities?: string[]; useCases?: string[] } | null } | null; dated?: boolean;
  /** The Targets the Goal records (work/targets.json), and whether they are in step with its Strategy and architecture. */
  goal?: { recorded: boolean; pending: boolean; outOfStep: boolean; extra: string[]; missing: string[]; file: string };
};

const BOX_STATE: Record<string, { icon: string; label: string }> = {
  pending: { icon: "⏳", label: "Pending verification" },
  later: { icon: "🕒", label: "Later: its stage is not reached" },
  waived: { icon: "🤝", label: "Waived by the user" },
  "not-run": { icon: "⏳", label: "Not run" },
  "not-applicable": { icon: "◻️", label: "Not applicable" },
};

/** A Target's Checks, one row each: its state, its witness (the rows that measure it, or its @check scenarios), and the claim. */
function renderClaims(claims: EvidenceClaim[], link: (projectPath: string) => string): string {
  const n = (s: string) => claims.filter((c) => c.state === s || (s === "not-run" && (c.state === "partial" || c.state === "missing"))).length;
  const tally = [["passed", "✅", "passed"], ["failed", "❌", "failed"], ["not-run", "⏳", "not run"], ["waived", "🤝", "waived"], ["not-applicable", "◻️", "not applicable"], ["later", "🕒", "later"]]
    .filter(([s]) => n(s)).map(([s, icon, label]) => `${icon} ${n(s)} ${label}`).join(" · ");
  const witness = (c: EvidenceClaim) => c.witness?.boxes
    ? c.witness.boxes.map((b) => (b.report ? `<a href="${esc(link(b.report))}">${esc(b.title)}</a>` : esc(b.title))).join(", ")
    : c.witness?.scenarios
      ? c.witness.scenarios.map((s) => `<a href="${esc(link(s.file))}" title="${esc(s.name)}">${esc(s.file.split("/").pop())}:${s.line}</a>`).join(", ")
      : esc(c.why || "");
  const open = claims.some((c) => c.state === "failed");
  return `<details class="evidence-claims"${open ? " open" : ""}><summary>Checks: ${tally}</summary><table class="evidence-claims-table"><tbody>${claims.map((c) => {
    const s = BOX_STATE[c.state] || status(c.state);
    return `<tr class="evidence-claim evidence-${esc(c.state)}" data-evidence-check="${esc(c.id)}"><td title="${esc(s.label)}">${s.icon}</td><td><code>${esc(c.id)}</code></td><td>${esc(c.text)}</td><td class="evidence-claim-witness">${witness(c)}</td></tr>`;
  }).join("")}</tbody></table></details>`;
}

/**
 * The dashboard: the outline of what the Goal must prove, built now from its Targets and Specs,
 * each box filled from the latest `mde verify` result for it, or pending. `pkg` is null before the
 * first run. `link` turns a project path into a link from the page.
 */
/**
 * A rule's words, as the Method writes them (inline Markdown), for a card: a link shows its text
 * (it is relative to the Target's page, not to this one), a code span stays code, the rest is text.
 */
export function ruleHtml(md: string): string {
  return String(md || "").split(/(`[^`]+`)/).map((part) => (/^`[^`]+`$/.test(part)
    ? `<code>${esc(part.slice(1, -1))}</code>`
    : esc(part.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1")))).join("");
}

export function renderEvidenceDashboard(board: EvidenceBoard, scope: EvidenceScope, pkg: EvidencePackage | null, stale: Staleness, link: (projectPath: string) => string, readmeHtml: string): string {
  const verdictClass = board.verdict === "Passed" ? "passed" : board.verdict === "Failed" ? "failed" : board.verdict === "Pending" ? "pending" : "partial";
  const card = (b: EvidenceBox) => {
    const s = BOX_STATE[b.state] || status(b.state);
    // Plain text, selectable and copyable; only the title (and "Open report") links to the report.
    const title = b.report ? `<a class="evidence-card-title" href="${esc(link(b.report))}">${esc(b.title)}</a>` : `<span class="evidence-card-title">${esc(b.title)}</span>`;
    return `<div class="evidence-card evidence-${esc(b.state)}${b.report ? "" : " evidence-card-noreport"}" data-evidence-item="${esc(b.id)}">
      <span class="evidence-card-head"><span class="evidence-card-status" title="${esc(s.label)}">${s.icon}</span>${title}</span>
      ${b.proves ? `<span class="evidence-card-proves"><span class="evidence-card-label">Rule</span> ${ruleHtml(b.proves)}</span>` : ""}
      <span class="evidence-card-detail"><span class="evidence-card-label">${b.state === "passed" || b.state === "present" ? "Result" : "Found"}</span> ${esc(b.detail || s.label)}</span>
      ${b.report ? `<a class="evidence-card-open" href="${esc(link(b.report))}">Open report ›</a>` : ""}
    </div>`;
  };
  const forWhat = `${scope.scope === "whole" ? "The whole application" : `The capabilities ${scope.scope.capabilities.join(", ")}`}, ${scope.strategy ? `under the ${esc(scope.strategy)} Strategy` : "with no Strategy selected"}${scope.stage ? `, at the ${esc(scope.stage)} stage` : ""}${board.informational ? " · verification optional: information, not a gate" : ""}${scope.fallback ? " · no architecture Targets recorded, so every Target is shown" : ""}${scope.dated ? `${scope.slice ? ` · slice ${esc(scope.slice.id)}` : ""} · only completed Targets are graded` : ""}`;
  // Where a Target stands, from its records (work/targets.json).
  const day = (d: string | null) => String(d || "").slice(0, 10);
  const standing = (t: EvidenceBoardTarget) => t.state === "later" ? (scope.dated ? "later: not started" : `later: the ${esc(t.stage)} stage`)
    : t.state === "in-progress" ? "in progress: shown, not graded"
    : t.dates?.completed ? `completed ${day(t.dates.completed)} · ${t.stale?.verify ? (t.dates.verified ? `⚠️ verified ${day(t.dates.verified)}, before it was completed` : "⚠️ not verified since") : `verified ${day(t.dates.verified)}`} · ${t.stale?.audit ? (t.dates.audited ? `⚠️ audited ${day(t.dates.audited)}, before it was completed` : "⚠️ not audited since") : `audited ${day(t.dates.audited)}`}` : "";
  const c = board.counts;
  const tally = [[c.passed, "✅", "passed"], [c.failed, "❌", "failed"], [c.partial, "⚠️", "partial"], [c.missing, "➖", "missing"], [c.pending, "⏳", "pending"], [c.waived || 0, "🤝", "waived"], [c.inProgress || 0, "🚧", "in progress, not graded"], [c.later, "🕒", "later"]]
    .filter(([n]) => n).map(([n, icon, label]) => `${icon} ${n} ${label}`).join(" · ");
  const ch = c.checks;
  const checkTally = ch && ch.due ? `Checks: ${[[ch.passed, "passed"], [ch.failed, "failed"], [ch.notRun, "not run"], [ch.waived, "waived"], [ch.notApplicable, "not applicable"]].filter(([n]) => n).map(([n, label]) => `${n} ${label}`).join(", ")}` : "";
  const claimsFailed = board.claimsFailed || [], claimsNotRun = board.claimsNotRun || [];
  // What the verdict rests on, one labeled line each: what failed, what is short, which Checks.
  const summaryLines: [string, string][] = board.verdict === "Pending" ? [["", "Nothing measured yet: every box is pending until `mde verify` runs."]]
    : [["Failed", board.failed.map((b) => b.title).join(", ")], ["Short of what is wanted", board.short.map((b) => b.title).join(", ")],
      ["Checks failed", claimsFailed.map((x) => x.id).join(", ")], ["Checks not run", claimsNotRun.length ? String(claimsNotRun.length) : ""]].filter(([, v]) => v) as [string, string][];
  const summary = summaryLines.length ? summaryLines.map(([label, v]) => `<p class="evidence-summary-line">${label ? `<strong>${esc(label)}:</strong> ` : ""}${esc(v)}</p>`).join("")
    : `<p class="evidence-summary-line">Every box and Check that is due has passed.</p>`;
  const open = pkg && Array.isArray(pkg.findings?.open) ? [...pkg.findings.open].sort((a, b) => Number(b.blocking) - Number(a.blocking)) : [];
  const empty = board.targets.filter((t) => !t.boxes.length && !t.claims?.length);
  return `<section class="evidence-dashboard">
    <header class="evidence-verdict evidence-verdict-${verdictClass}">
      <h1>Evidence: ${esc(board.informational && board.verdict !== "Pending" ? `${board.verdict} (information)` : board.verdict)}</h1>
      ${summary}
      <p class="evidence-when">${forWhat}</p>
      <p class="evidence-when">${pkg ? `Last measured by <code>mde verify</code> ${esc(new Date(pkg.producedAt).toLocaleString())}${pkg.commit ? `, commit <code>${esc(pkg.commit)}</code>${pkg.dirty ? " plus uncommitted changes" : ""}` : ""}` : "Not measured yet: run <code>mde verify</code>."}${tally ? ` · ${tally}` : ""}${checkTally ? ` · ${checkTally}` : ""}</p>
    </header>
    ${goalNote(scope, link)}
    ${stale?.rejected ? `<p class="evidence-stale" role="status">⚠️ <strong>This evidence was not written by <code>mde verify</code>, so its results are not shown.</strong> ${esc(stale.reason)} Only <code>mde verify</code> writes the Evidence Package: run it to produce it.</p>`
      : stale ? `<p class="evidence-stale" role="status">⚠️ <strong>This evidence may be out of date.</strong> ${esc(stale.reason)} Run <code>mde verify</code> to bring it up to date.</p>` : ""}
    ${auditBlock(pkg, link)}
    ${board.targets.filter((t) => t.boxes.length || t.claims?.length).map((t) => `<h2>${esc(t.title)}${standing(t) ? ` <span class="evidence-muted">${standing(t)}</span>` : ""}</h2>${t.boxes.length ? `<div class="evidence-cards">${t.boxes.map(card).join("")}</div>` : ""}${t.claims?.length ? renderClaims(t.claims, link) : ""}`).join("")}
    ${empty.length ? `<p class="evidence-muted">Also kept for this Goal, with nothing to measure yet: ${empty.map((t) => esc(t.title)).join(", ")}.</p>` : ""}
    ${board.notKept.length ? `<p class="evidence-muted">Not kept for this Goal: ${board.notKept.map((t) => `${esc(t.title)} (${esc(t.why || "")})`).join(", ")}.</p>` : ""}
    <h2>Open findings</h2>
    ${!pkg ? `<p class="evidence-muted">Shown once <code>mde verify</code> has run.</p>`
      : !pkg.findings.exists ? `<p class="evidence-muted">No findings recorded.</p>`
      : open.length ? `<ul class="evidence-findings">${open.map((f) => `<li>${f.blocking ? '<strong class="evidence-blocking">Blocking</strong> ' : ""}<a href="${esc(link(pkg.findings.file))}#${esc(f.id.toLowerCase())}">${esc(f.id)}</a> ${esc(f.topic)}${f.disposition ? ` <span class="evidence-muted">(${esc(f.disposition)})</span>` : ""}</li>`).join("")}</ul>`
      : `<p class="evidence-muted">None open.</p>`}
    ${pkg?.findings.exists ? `<p class="evidence-muted">${pkg.findings.closed ? `${pkg.findings.closed} more resolved or accepted. ` : ""}<a href="${esc(link(pkg.findings.file))}">All findings</a></p>` : ""}
    <p class="evidence-footer"><label><input type="checkbox" data-evidence-raw-toggle> Show raw tool output (logs, coverage files, JSON) in the tree</label></p>
    <details class="json-source"><summary>The package as Markdown (README.md)</summary><div class="evidence-readme">${readmeHtml}</div></details>
  </section>`;
}

/** Where the outline's Targets come from: the Goal's record, and whether the Goal is in step with its Strategy and architecture. */
function goalNote(scope: EvidenceScope, link: (projectPath: string) => string): string {
  const g = scope.goal;
  if (!g) return "";
  const goal = `<a href="${esc(link(g.file))}">the Goal</a>`;
  if (g.outOfStep) return `<p class="evidence-stale" role="status">⚠️ <strong>The Goal is out of step with its Strategy and architecture.</strong> ${g.extra.length ? `It holds ${g.extra.map(esc).join(", ")}, which they no longer give. ` : ""}${g.missing.length ? `They give ${g.missing.map(esc).join(", ")}, which it neither keeps nor leaves out. ` : ""}Review ${goal} (its Targets) with the user.</p>`;
  if (g.pending) return `<p class="evidence-muted">The Targets come from the Strategy and the architecture: ${goal} records them as pending until the architecture is settled.</p>`;
  if (!g.recorded) return `<p class="evidence-muted">The Targets come from the Strategy and the architecture: ${goal} does not record them yet.</p>`;
  return `<p class="evidence-muted">The Targets are those ${goal} records.</p>`;
}

/** The bar on a report the package links (null for any other page). `link` as above; `dashboardHref` opens the dashboard. */
export function renderEvidenceBar(pkg: EvidencePackage, projectPath: string, link: (projectPath: string) => string, dashboardHref: string): string | null {
  const reports = evidenceReports(pkg);
  const at = reports.findIndex((i) => i.report === projectPath);
  if (at < 0) return null;
  const item = reports[at], prev = reports[at - 1], next = reports[at + 1];
  const s = status(item.status);
  const step = (i: EvidenceItem | undefined, dir: string, sym: string) => (i
    ? `<a class="evidence-bar-step" href="${esc(link(i.report!))}" title="${esc(`${dir}: ${i.title}`)}" aria-label="${esc(dir)}">${sym}</a>`
    : `<span class="evidence-bar-step is-disabled" aria-hidden="true">${sym}</span>`);
  return `<nav class="evidence-bar" aria-label="Evidence" data-annotations-ui>
    <a class="evidence-bar-home" href="${esc(dashboardHref)}" title="Back to the Evidence dashboard">Evidence</a>
    <span class="evidence-bar-sep" aria-hidden="true">›</span>
    <span class="evidence-bar-item"><span title="${esc(s.label)}">${s.icon}</span> ${esc(item.title)}</span>
    <span class="evidence-bar-proves">${esc(item.proves)}</span>
    ${step(prev, "Previous", "‹")}<span class="evidence-bar-count">${at + 1} of ${reports.length}</span>${step(next, "Next", "›")}
  </nav>`;
}
