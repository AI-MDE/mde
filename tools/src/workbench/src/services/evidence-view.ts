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
};
/** Why the evidence may no longer describe the code: null when it does. */
export type Staleness = { reason: string } | null;

const STATUS: Record<string, { icon: string; label: string }> = {
  passed: { icon: "✅", label: "Passed" }, failed: { icon: "❌", label: "Failed" }, partial: { icon: "⚠️", label: "Partial" },
  missing: { icon: "➖", label: "Missing" }, skipped: { icon: "⏭️", label: "Skipped" }, present: { icon: "📄", label: "Present" },
};
const status = (s: string) => STATUS[s] || { icon: "•", label: s };

export function isEvidencePackage(v: any): v is EvidencePackage {
  return v?.type === "evidence-package" && Array.isArray(v.groups);
}

/** The package's reports in reading order: every item that has one. */
export function evidenceReports(pkg: EvidencePackage): EvidenceItem[] {
  return pkg.groups.flatMap((g) => g.items).filter((i) => i.report);
}

/** The dashboard. `link` turns a project path into a link from the page. */
export function renderEvidenceDashboard(pkg: EvidencePackage, stale: Staleness, link: (projectPath: string) => string, readmeHtml: string): string {
  const verdictClass = pkg.verdict === "Passed" ? "passed" : pkg.verdict === "Partial" ? "partial" : "failed";
  const when = new Date(pkg.producedAt);
  const counts = new Map<string, number>();
  for (const i of pkg.groups.flatMap((g) => g.items)) counts.set(i.status, (counts.get(i.status) || 0) + 1);
  const card = (i: EvidenceItem) => {
    const s = status(i.status);
    // Plain text, selectable and copyable; only the title (and "Open report") links to the report.
    const title = i.report ? `<a class="evidence-card-title" href="${esc(link(i.report))}">${esc(i.title)}</a>` : `<span class="evidence-card-title">${esc(i.title)}</span>`;
    return `<div class="evidence-card evidence-${esc(i.status)}${i.report ? "" : " evidence-card-noreport"}" data-evidence-item="${esc(i.id)}">
      <span class="evidence-card-head"><span class="evidence-card-status" title="${esc(s.label)}">${s.icon}</span>${title}</span>
      <span class="evidence-card-detail">${esc(i.count || i.detail)}</span>
      <span class="evidence-card-proves">${esc(i.proves)}</span>
      ${i.report ? `<a class="evidence-card-open" href="${esc(link(i.report))}">Open report ›</a>` : ""}
    </div>`;
  };
  const open = [...pkg.findings.open].sort((a, b) => Number(b.blocking) - Number(a.blocking));
  return `<section class="evidence-dashboard">
    <header class="evidence-verdict evidence-verdict-${verdictClass}">
      <h1>Evidence: ${esc(pkg.verdict)}</h1>
      <p>${esc(pkg.summary)}</p>
      <p class="evidence-when">Produced by <code>mde verify</code> ${esc(when.toLocaleString())}${pkg.commit ? `, commit <code>${esc(pkg.commit)}</code>${pkg.dirty ? " plus uncommitted changes" : ""}` : ""} · ${[...counts].map(([s, n]) => `${status(s).icon} ${n} ${esc(status(s).label.toLowerCase())}`).join(" · ")}</p>
    </header>
    ${stale ? `<p class="evidence-stale" role="status">⚠️ <strong>This evidence may be out of date.</strong> ${esc(stale.reason)} Run <code>mde verify</code> to bring it up to date.</p>` : ""}
    ${pkg.groups.map((g) => `<h2>${esc(g.name)}</h2><div class="evidence-cards">${g.items.map(card).join("")}</div>`).join("")}
    <h2>Open findings</h2>
    ${!pkg.findings.exists ? `<p class="evidence-muted">No findings recorded.</p>`
      : open.length ? `<ul class="evidence-findings">${open.map((f) => `<li>${f.blocking ? '<strong class="evidence-blocking">Blocking</strong> ' : ""}<a href="${esc(link(pkg.findings.file))}#${esc(f.id.toLowerCase())}">${esc(f.id)}</a> ${esc(f.topic)}${f.disposition ? ` <span class="evidence-muted">(${esc(f.disposition)})</span>` : ""}</li>`).join("")}</ul>`
      : `<p class="evidence-muted">None open.</p>`}
    ${pkg.findings.exists ? `<p class="evidence-muted">${pkg.findings.closed ? `${pkg.findings.closed} more resolved or accepted. ` : ""}<a href="${esc(link(pkg.findings.file))}">All findings</a></p>` : ""}
    <p class="evidence-footer"><label><input type="checkbox" data-evidence-raw-toggle> Show raw tool output (logs, coverage files, JSON) in the tree</label></p>
    <details class="json-source"><summary>The package as Markdown (README.md)</summary><div class="evidence-readme">${readmeHtml}</div></details>
  </section>`;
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
