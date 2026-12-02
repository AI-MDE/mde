// The tree's status filter: beside "Find by name" and the type filter, it narrows the tree to the
// files with one review or history status. The tree (components/tree-nav.js) asks it which
// statuses apply now, and whether a file has one.
//
// Each status comes from data the Workbench already has, and is offered only while it applies:
//   git           /api/vcs/status (the review family's; absent when it is off, or not a git
//                 repository): files not committed, and, once there is a package, files changed
//                 since the last one
//   this session  the files changed on disk while the Workbench is open (the Changes list)
//   the review    while a review is open: its pages that changed between its baseline and
//                 target, and each page's answer (Looks correct, Needs change, …, Not reviewed);
//                 the counts match the review's own ("0 of 56 assessed · 56 changed")
//   the plan      while a plan is selected: the files it impacts
// Every status is offered with how many of the tree's files have it.

import { getJson, projectApiUrl } from "../services/api-client.js";

export const TreeStatus = {
  NotCommitted: "not-committed",
  SincePackage: "since-package",
  ChangedWhileOpen: "changed-while-open",
  ChangedInReview: "changed-in-review",
  NotReviewed: "not-reviewed",
  LooksCorrect: "looks-correct",
  NeedsChange: "needs-change",
  NeedsClarification: "needs-clarification",
  NotApplicable: "not-applicable",
  ImpactedByPlan: "impacted-by-plan",
};

// A review page's answer, as the review stores it, for each answer status.
const REVIEW_ANSWERS = {
  [TreeStatus.LooksCorrect]: "Looks correct",
  [TreeStatus.NeedsChange]: "Needs change",
  [TreeStatus.NeedsClarification]: "Needs clarification",
  [TreeStatus.NotApplicable]: "Not applicable",
};

const key = (p) => String(p || "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");

export class TreeStatusFilter {
  // deps: getReviewState(), getChangedFiles() (a Set), impactStatusForPath(path) ("" when none).
  constructor(deps) {
    this.deps = deps;
    this.vcs = null; // { uncommitted: Set, sincePackage: Set, since: string } once read; null without git
    this.loading = null;
  }

  // Reads git's status again; resolves once read (or found unavailable).
  refresh() {
    this.loading = getJson(projectApiUrl("/api/vcs/status"))
      .then((data) => {
        if (!data?.available) { this.vcs = null; return; }
        const files = data.files || [];
        // "Since the last package" only when there is one: without, git's status holds only the
        // uncommitted files, and the option would offer "since the repository started" with none.
        this.vcs = {
          uncommitted: new Set(files.filter((f) => !f.alreadyCommitted).map((f) => key(f.path))),
          sincePackage: data.lastPackage ? new Set(files.map((f) => key(f.path))) : null,
        };
      })
      .catch(() => { this.vcs = null; });
    return this.loading;
  }

  // The review's pages and changed files, while a review's detail is open (as the tree's badges).
  review() {
    const state = this.deps.getReviewState?.() || {};
    if (!state.detailOpen || !state.activeReview) return null;
    return { pages: state.activeReview.pages || {} };
  }

  // The statuses that apply now: [{ id, label, group, has(path) }].
  statuses() {
    const out = [];
    if (this.vcs) {
      const { uncommitted, sincePackage } = this.vcs;
      out.push({ id: TreeStatus.NotCommitted, label: "Not committed", group: "History", has: (p) => uncommitted.has(key(p)) });
      if (sincePackage) out.push({ id: TreeStatus.SincePackage, label: "Changed since the last package", group: "History", has: (p) => sincePackage.has(key(p)) });
    }
    const changed = this.deps.getChangedFiles?.() || new Set();
    if (changed.size) {
      const set = new Set([...changed].map(key));
      out.push({ id: TreeStatus.ChangedWhileOpen, label: "Changed while open", group: "History", has: (p) => set.has(key(p)) });
    }
    const review = this.review();
    if (review) {
      const page = (p) => review.pages[key(p)];
      // The review's own pages that changed, the review's "N changed": not every file changed
      // between its commits (.gitignore, AGENTS.md, …), which the tree's ● badge also marks.
      out.push({ id: TreeStatus.ChangedInReview, label: "Changed in the review", group: "Review", has: (p) => Boolean(page(p)?.changed) });
      out.push({ id: TreeStatus.NotReviewed, label: "Not reviewed", group: "Review", has: (p) => Boolean(page(p)) && !Object.values(REVIEW_ANSWERS).includes(page(p).status) });
      for (const [id, answer] of Object.entries(REVIEW_ANSWERS)) out.push({ id, label: answer, group: "Review", has: (p) => page(p)?.status === answer });
    }
    const impacted = (p) => Boolean(this.deps.impactStatusForPath?.(p));
    out.push({ id: TreeStatus.ImpactedByPlan, label: "Impacted by plan", group: "Plan", has: impacted, optional: true });
    return out;
  }

  // A test of whether a file (by path) has the status `id`: every file for no status, none for a
  // status that does not apply now. Made once per render, not per file.
  tester(id) {
    if (!id) return () => true;
    const status = this.statuses().find((s) => s.id === id);
    return status ? status.has : () => false;
  }

  // Fills the <select>: "Any status", then each status that applies, grouped, with its count among
  // `paths` (the tree's files). A plan's status is offered only when some file is impacted. Returns
  // whether `selected` is still offered.
  render(select, paths, selected) {
    const statuses = this.statuses()
      .map((s) => ({ ...s, count: paths.filter((p) => s.has(p)).length }))
      .filter((s) => !s.optional || s.count);
    const groups = [...new Set(statuses.map((s) => s.group))];
    const option = (value, label) => { const o = document.createElement("option"); o.value = value; o.textContent = label; return o; };
    select.replaceChildren(option("", "Any status"), ...groups.map((group) => {
      const g = document.createElement("optgroup");
      g.label = group;
      g.append(...statuses.filter((s) => s.group === group).map((s) => option(s.id, `${s.label} (${s.count})`)));
      return g;
    }));
    const offered = !selected || statuses.some((s) => s.id === selected);
    select.value = offered ? selected : "";
    select.hidden = !statuses.length;
    return offered;
  }
}
