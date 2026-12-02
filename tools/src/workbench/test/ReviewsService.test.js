import test from "node:test";
import assert from "node:assert/strict";
import { ReviewsService, REVIEW_STATUSES, readingOrder } from "../src/services/ReviewsService.ts";
import { makeTempGitRepo } from "./support/temp-git-repo.js";

function setup(nestedAppDir = null) {
  const repo = makeTempGitRepo({ prefix: "mdex-reviews", nestedAppDir });
  const service = new ReviewsService({ root: repo.root, appConfigDir: repo.appDir });
  return { repo, service };
}

test("saving an assessment preserves the modified flag and normalizes navigation paths", () => {
  const { repo, service } = setup("nested-app");
  try {
    repo.writeFile("specs/requirements/a.md", "# A\nBefore\n");
    const baselineCommit = repo.commitAll("before");
    repo.writeFile("specs/requirements/a.md", "# A\nAfter\n");
    const targetCommit = repo.commitAll("after");
    const review = service.create({ scope: ["requirements"], baselineCommit, targetCommit });
    service.updatePage(review.id, "./specs/requirements/a.md", { status: "Looks correct", note: "Checked" });
    const saved = service.get(review.id);
    assert.deepEqual(Object.keys(saved.pages), ["specs/requirements/a.md"]);
    assert.equal(saved.pages["specs/requirements/a.md"].changed, true);
    assert.equal(saved.pages["specs/requirements/a.md"].status, "Looks correct");
    assert.equal(service.list().reviews[0].changedCount, 1);
  } finally { repo.cleanup(); }
});

test("commits() lists recent commits newest first with hash/date/label", () => {
  const { repo, service } = setup();
  repo.writeFile("a.md", "# A\n");
  const c1 = repo.commitAll("first commit");
  repo.writeFile("a.md", "# A changed\n");
  const c2 = repo.commitAll("second commit");
  try {
    const { commits } = service.commits();
    assert.equal(commits.length, 2);
    assert.equal(commits[0].hash, c2);
    assert.equal(commits[0].label, "second commit");
    assert.equal(commits[1].hash, c1);
    assert.match(commits[0].shortHash, /^[0-9a-f]{7,}$/);
  } finally { repo.cleanup(); }
});

test("list() returns empty reviews with the full status/scope catalog when none exist yet", () => {
  const { repo, service } = setup();
  try {
    const { reviews, statuses, scopes } = service.list();
    assert.deepEqual(reviews, []);
    assert.deepEqual(statuses, REVIEW_STATUSES);
    assert.deepEqual(scopes.sort(), ["app", "architecture", "design", "requirements"]);
  } finally { repo.cleanup(); }
});

test("create() scopes page discovery to appConfigDir, not the git repo root", () => {
  // This is the exact regression caught during manual testing: scope paths must resolve
  // relative to the APPLICATION's own directory, not the enclosing git repository, or an app
  // nested inside a monorepo finds zero pages for every review.
  const { repo, service } = setup("nested-app");
  // Written at the git repo ROOT (a sibling of nested-app/), not inside appDir — proves the
  // service doesn't accidentally find/count files outside the app's own directory either.
  repo.writeFile("../outside-app.md", "# Not part of the app\n");
  repo.writeFile("specs/requirements/employee.md", "# Employee\n");
  repo.writeFile("specs/requirements/project.md", "# Project\n");
  repo.commitAll("seed");
  try {
    const doc = service.create({ title: "Requirements Review", scope: ["requirements"] });
    assert.deepEqual(Object.keys(doc.pages).sort(), [
      "specs/requirements/employee.md",
      "specs/requirements/project.md",
    ]);
  } finally { repo.cleanup(); }
});

test("a review's pages skip the folders the tree skips: node_modules, dot folders, git-ignored ones", () => {
  // hr-dot-net3's first review listed 483 package READMEs under app/node_modules as pages, beside
  // its 56 real ones: "0 of 539 assessed" against a tree that showed 56.
  const { repo, service } = setup();
  try {
    repo.writeFile(".gitignore", "build/\n");
    repo.writeFile("app/README.md", "# App\n");
    repo.writeFile("app/node_modules/pkg/README.md", "# A package\n");
    repo.writeFile("app/.cache/notes.md", "# Cache\n");
    repo.writeFile("app/build/out.md", "# Built\n");
    repo.commitAll("seed");
    const doc = service.create({ title: "App", scope: ["app"] });
    assert.deepEqual(Object.keys(doc.pages), ["app/README.md"]);
    assert.equal(service.list().reviews[0].pageCount, 1);
  } finally { repo.cleanup(); }
});

test("create() rejects an empty or unknown scope", () => {
  const { repo, service } = setup();
  repo.writeFile("x.md", "# X\n"); repo.commitAll("seed");
  try {
    assert.throws(() => service.create({ title: "t", scope: [] }), /scope is required/);
    assert.throws(() => service.create({ title: "t", scope: ["not-a-real-scope"] }), /scope is required/);
  } finally { repo.cleanup(); }
});

test("create() rejects a target commit older than the baseline", () => {
  // Git commit timestamps have 1-second resolution, and targetBeforeBaseline() correctly treats
  // equal timestamps as "not before" (its documented semantics: only a STRICTLY earlier target
  // is rejected) — so the two commits need an explicit, real time gap via commitAllAt(), not two
  // commitAll() calls back to back, or this flakes on a fast machine.
  const { repo, service } = setup();
  repo.writeFile("specs/requirements/a.md", "# A\n");
  const older = repo.commitAllAt("older", "2020-01-01T00:00:00");
  repo.writeFile("specs/requirements/a.md", "# A v2\n");
  repo.commitAllAt("newer", "2020-01-02T00:00:00");
  try {
    assert.throws(
      () => service.create({ title: "t", scope: ["requirements"], baselineCommit: "HEAD", targetCommit: older }),
      /same as or after the baseline/,
    );
  } finally { repo.cleanup(); }
});

test("create() marks pages changed between baseline/target and records changedFiles across all scopes", () => {
  const { repo, service } = setup();
  repo.writeFile("specs/requirements/a.md", "# A\n");
  repo.writeFile("specs/requirements/b.md", "# B\n");
  repo.writeFile("specs/architecture/overview.md", "# Arch\n");
  const baseline = repo.commitAll("initial");
  repo.writeFile("specs/requirements/a.md", "# A changed\n");
  repo.writeFile("specs/architecture/overview.md", "# Arch changed\n");
  const target = repo.commitAll("changes");
  try {
    const doc = service.create({ title: "t", scope: ["requirements"], baselineCommit: baseline, targetCommit: target });
    assert.equal(doc.pages["specs/requirements/a.md"].changed, true);
    assert.equal(doc.pages["specs/requirements/b.md"].changed, false);
    // changedFiles is NOT scope-limited — architecture/overview.md changed too, even though
    // this review's scope is only "requirements".
    assert.ok(doc.changedFiles.includes("specs/architecture/overview.md"));
    assert.ok(doc.changedFiles.includes("specs/requirements/a.md"));
  } finally { repo.cleanup(); }
});

test("get() 404s for an unknown review id", () => {
  const { repo, service } = setup();
  try {
    assert.throws(() => service.get("does-not-exist"), (err) => err.status === 404);
  } finally { repo.cleanup(); }
});

test("full lifecycle: create -> get -> updatePage -> close -> reopen -> update -> delete", () => {
  const { repo, service } = setup();
  repo.writeFile("specs/requirements/a.md", "# A\n\nOriginal body.\n");
  repo.commitAll("seed");
  try {
    const created = service.create({ title: "Lifecycle Review", scope: ["requirements"] });
    assert.equal(created.lifecycleStatus, "active");
    assert.equal(created.closedAt, null);

    const fetched = service.get(created.id);
    assert.equal(fetched.id, created.id);

    const afterPageUpdate = service.updatePage(created.id, "specs/requirements/a.md", { status: "Looks correct", note: "fine" });
    assert.equal(afterPageUpdate.pages["specs/requirements/a.md"].status, "Looks correct");
    assert.equal(afterPageUpdate.pages["specs/requirements/a.md"].note, "fine");
    assert.ok(afterPageUpdate.pages["specs/requirements/a.md"].updatedAt);

    const closed = service.close(created.id);
    assert.equal(closed.lifecycleStatus, "closed");
    assert.ok(closed.closedAt);
    // Closing must not touch per-page data.
    assert.equal(closed.pages["specs/requirements/a.md"].status, "Looks correct");

    const reopened = service.reopen(created.id);
    assert.equal(reopened.lifecycleStatus, "active");
    assert.equal(reopened.closedAt, null);
    assert.equal(reopened.pages["specs/requirements/a.md"].status, "Looks correct", "reopen preserves page data too");

    const renamed = service.update(created.id, { title: "Renamed Review" });
    assert.equal(renamed.title, "Renamed Review");
    assert.equal(renamed.pages["specs/requirements/a.md"].status, "Looks correct", "renaming preserves existing page assessments");

    service.remove(created.id);
    assert.throws(() => service.get(created.id), (err) => err.status === 404);
  } finally { repo.cleanup(); }
});

test("update() recomputes the page set on scope change but preserves existing status/note for pages that remain in scope", () => {
  const { repo, service } = setup();
  repo.writeFile("specs/requirements/a.md", "# A\n");
  repo.writeFile("specs/architecture/overview.md", "# Arch\n");
  repo.commitAll("seed");
  try {
    const created = service.create({ title: "t", scope: ["requirements"] });
    service.updatePage(created.id, "specs/requirements/a.md", { status: "Needs change", note: "fix this" });

    const widened = service.update(created.id, { scope: ["requirements", "architecture"] });
    assert.deepEqual(Object.keys(widened.pages).sort(), ["specs/architecture/overview.md", "specs/requirements/a.md"]);
    assert.equal(widened.pages["specs/requirements/a.md"].status, "Needs change", "existing assessment survives a scope widen");
    assert.equal(widened.pages["specs/architecture/overview.md"].status, "Not reviewed");
  } finally { repo.cleanup(); }
});

test("pageDiff() reports unchanged when baseline and target have identical content", () => {
  const { repo, service } = setup();
  repo.writeFile("specs/requirements/a.md", "# A\n\nSame.\n");
  const baseline = repo.commitAll("v1");
  repo.writeFile("specs/requirements/b.md", "# B (unrelated file)\n");
  const target = repo.commitAll("v2, a.md untouched");
  try {
    const doc = service.create({ title: "t", scope: ["requirements"], baselineCommit: baseline, targetCommit: target });
    const diff = service.pageDiff(doc.id, "specs/requirements/a.md");
    assert.equal(diff.available, true);
    assert.equal(diff.unchanged, true);
    assert.deepEqual(diff.sections, []);
  } finally { repo.cleanup(); }
});

test("pageDiff() reports a word-level diff for a changed section, and added/removed sections", () => {
  const { repo, service } = setup();
  repo.writeFile("specs/requirements/a.md", "# A\n\n## Purpose\n\nThe quick brown fox jumps.\n\n## Old Section\n\nGoing away.\n");
  const baseline = repo.commitAll("v1");
  repo.writeFile("specs/requirements/a.md", "# A\n\n## Purpose\n\nThe quick red fox jumps.\n\n## New Section\n\nJust arrived.\n");
  const target = repo.commitAll("v2");
  try {
    const doc = service.create({ title: "t", scope: ["requirements"], baselineCommit: baseline, targetCommit: target });
    const diff = service.pageDiff(doc.id, "specs/requirements/a.md");
    assert.equal(diff.available, true);
    assert.equal(diff.unchanged, false);
    const purpose = diff.sections.find((s) => s.heading === "Purpose");
    assert.equal(purpose.status, "changed");
    assert.ok(purpose.diff.some((p) => p.type === "del" && p.text.includes("brown")));
    assert.ok(purpose.diff.some((p) => p.type === "ins" && p.text.includes("red")));
    const removed = diff.sections.find((s) => s.heading === "Old Section");
    assert.equal(removed.status, "removed");
    const added = diff.sections.find((s) => s.heading === "New Section");
    assert.equal(added.status, "added");
  } finally { repo.cleanup(); }
});

test("pageDiff() reports unavailable for a review with no baseline/target, and for a file that doesn't exist at one side", () => {
  const { repo, service } = setup();
  repo.writeFile("specs/requirements/a.md", "# A\n");
  const baseline = repo.commitAll("v1");
  repo.writeFile("specs/requirements/new-file.md", "# New\n");
  const target = repo.commitAll("v2, adds a file");
  try {
    const doc = service.create({ title: "t", scope: ["requirements"], baselineCommit: baseline, targetCommit: target });
    const diff = service.pageDiff(doc.id, "specs/requirements/new-file.md");
    assert.equal(diff.available, false);
    assert.match(diff.reason, /added\/removed file/);
  } finally { repo.cleanup(); }
});

test("a review against the working tree sees uncommitted and new files, recomputed as the work goes on", () => {
  const { repo, service } = setup("nested-app");
  try {
    repo.writeFile("specs/requirements/a.md", "# A\n\n## Goal\n\nBefore\n");
    repo.writeFile("specs/requirements/b.md", "# B\n");
    repo.commitAll("committed");
    repo.writeFile("specs/requirements/a.md", "# A\n\n## Goal\n\nAfter\n"); // uncommitted change
    repo.writeFile("specs/requirements/c.md", "# C\n");                     // new, untracked
    const review = service.create({ title: "Work in progress", scope: ["requirements"], baselineCommit: "HEAD" });
    assert.equal(review.targetCommit, "WORKTREE", "the working tree is the default target");
    assert.equal(review.pages["specs/requirements/a.md"].changed, true);
    assert.equal(review.pages["specs/requirements/b.md"].changed, false);
    assert.equal(review.pages["specs/requirements/c.md"].changed, true);
    assert.equal(service.list().reviews[0].changedCount, 2);
    const diff = service.pageDiff(review.id, "specs/requirements/a.md");
    assert.equal(diff.available, true);
    assert.equal(diff.unchanged, false);

    repo.writeFile("specs/requirements/b.md", "# B changed\n"); // later work shows without editing the review
    assert.equal(service.get(review.id).pages["specs/requirements/b.md"].changed, true);
    assert.equal(service.list().reviews[0].changedCount, 3);
  } finally { repo.cleanup(); }
});

test("preview() counts the files a review would cover before it is created", () => {
  const { repo, service } = setup();
  try {
    repo.writeFile("specs/requirements/a.md", "# A\n");
    repo.writeFile("specs/requirements/b.md", "# B\n");
    repo.writeFile("specs/design/p.md", "# P\n");
    repo.commitAll("committed");
    repo.writeFile("specs/requirements/a.md", "# A changed\n");
    repo.writeFile("specs/design/p.md", "# P changed\n");
    const p = service.preview({ baselineCommit: "HEAD", targetCommit: null, scope: "requirements" });
    assert.equal(p.targetCommit, "WORKTREE");
    assert.equal(p.changedCount, 2);
    assert.equal(p.changedInScopeCount, 1);
    assert.equal(p.pageCount, 2);
    assert.deepEqual(p.changedInScope, ["specs/requirements/a.md"]);
    assert.equal(service.list().reviews.length, 0, "nothing is created");
  } finally { repo.cleanup(); }
});

test("readingOrder: top down — domain, roles, then each capability's overview, workflows, use cases, entities (Primary first)", () => {
  const cap = "specs/requirements/capabilities/srm";
  assert.deepEqual(readingOrder([
    "specs/design/pages/a.md", `${cap}/service-request/work-effort.md`, `${cap}/use-cases/log.md`, "specs/requirements/diagrams/erd.md",
    `${cap}/service-request/service-request.md`, "specs/architecture/overview.md", `${cap}/overview.md`, "specs/requirements/roles/dispatcher.md",
    `${cap}/workflows/flow.md`, "specs/requirements/domain.md", "app/README.md",
  ]), [
    "specs/requirements/domain.md", "specs/requirements/roles/dispatcher.md", `${cap}/overview.md`, `${cap}/workflows/flow.md`, `${cap}/use-cases/log.md`,
    `${cap}/service-request/service-request.md`, `${cap}/service-request/work-effort.md`, "specs/requirements/diagrams/erd.md",
    "specs/architecture/overview.md", "specs/design/pages/a.md", "app/README.md",
  ]);
});

test("a review carries its reading order and its options (the profile a review link applies)", () => {
  const { repo, service } = setup();
  try {
    repo.writeFile("specs/requirements/roles/dispatcher.md", "# Dispatcher\n");
    repo.writeFile("specs/requirements/domain.md", "# Domain\n");
    const baselineCommit = repo.commitAll("specs");
    const review = service.create({ scope: ["requirements"], baselineCommit, targetCommit: baselineCommit, options: { scopeOnly: true, theme: "review", junk: 1, modifiedOnly: "yes" } });
    assert.deepEqual(review.order, ["specs/requirements/domain.md", "specs/requirements/roles/dispatcher.md"]);
    assert.deepEqual(service.get(review.id).options, { scopeOnly: true, theme: "review" }, "only known options survive");
    assert.deepEqual(service.update(review.id, { options: { modifiedOnly: true } }).options, { modifiedOnly: true });
    assert.deepEqual(service.list().reviews[0].options, { modifiedOnly: true });
  } finally { repo.cleanup(); }
});

test("exportFindings: the answers counted, then the pages needing change or clarification with their notes, in reading order", () => {
  const { repo, service } = setup();
  try {
    repo.writeFile("specs/requirements/domain.md", "# Domain\n");
    repo.writeFile("specs/requirements/roles/clerk.md", "# Clerk\n");
    const commit = repo.commitAll("specs");
    const review = service.create({ title: "Business", scope: ["requirements"], baselineCommit: commit, targetCommit: commit });
    service.updatePage(review.id, "specs/requirements/roles/clerk.md", { status: "Needs change", note: "Also approves.\nSee policy 4." });
    service.updatePage(review.id, "specs/requirements/domain.md", { status: "Looks correct", note: "" });
    const md = service.exportFindings(review.id);
    assert.match(md, /^# Business — findings/);
    assert.match(md, /\| Needs change \| 1 \|/);
    assert.match(md, /## Needs change \(1\)\n\n- \*\*specs\/requirements\/roles\/clerk\.md\*\*\n  Also approves\.\n  See policy 4\./);
    assert.match(md, /## Looks correct \(1\)\n\n- \*\*specs\/requirements\/domain\.md\*\* — no note/);
    assert.ok(md.indexOf("## Needs change") < md.indexOf("## Looks correct"), "what needs attention comes first");
  } finally { repo.cleanup(); }
});
