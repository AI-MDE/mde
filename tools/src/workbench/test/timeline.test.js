// The Timeline's feed (src/services/TimelineService.ts): commits with their graph lanes, a release,
// a branch, the uncommitted changes, reviews, and dated work files, newest first.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { TimelineService } from "../src/services/TimelineService.ts";

function repository(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-timeline-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "init.defaultBranch=main", ...args], { cwd: dir, encoding: "utf8" });
  const commit = (file, text, message) => { fs.writeFileSync(path.join(dir, file), text); git("add", file); git("commit", "-q", "-m", message); };
  git("init", "-q");
  return { dir, git, commit };
}

test("commits, a release, a branch and its merge, uncommitted changes, reviews and work files", (t) => {
  const { dir, git, commit } = repository(t);
  commit("a.md", "a\n", "First");
  git("tag", "v1");
  git("checkout", "-q", "-b", "feature/x");
  commit("b.md", "b\n", "On the branch");
  git("checkout", "-q", "main");
  commit("c.md", "c\n", "On main");
  git("merge", "-q", "--no-ff", "-m", "Merge feature", "feature/x");
  fs.writeFileSync(path.join(dir, "a.md"), "changed\n");
  fs.mkdirSync(path.join(dir, "work", "notes"), { recursive: true });
  fs.writeFileSync(path.join(dir, "work", "notes", "2026-11-30-planning.md"), "# Planning session\n");
  fs.writeFileSync(path.join(dir, "work", "undated.md"), "# Not on the timeline\n");

  const reviews = [{ id: "r1", title: "First review", scope: ["app"], createdAt: "2026-11-29T10:00:00Z", pageCount: 4, reviewedCount: 1 }];
  const { entries } = new TimelineService({ appConfigDir: dir, reviews: () => reviews }).entries();

  assert.equal(entries[0].detail.isUncommitted, true, "the uncommitted changes lead");
  assert.match(entries[0].title, /1 file/);
  assert.deepEqual(entries[0].detail.branchTips, ["main"]);

  const commits = entries.filter((e) => e.kind === "commit" && !e.detail.isUncommitted);
  const byTitle = (title) => entries.find((e) => e.title.endsWith(title));
  assert.equal(byTitle("Merge feature").detail.parents.length, 2);
  assert.deepEqual(byTitle("Merge feature").detail.branchTips, ["main"]);
  assert.deepEqual(byTitle("On the branch").detail.branchTips, ["feature/x"], "a local branch with a slash is a branch tip");
  assert.notEqual(byTitle("On the branch").detail.lane, byTitle("On main").detail.lane, "the branch has its own lane");

  const release = entries.find((e) => e.kind === "release");
  assert.equal(release.title, "v1: First");
  assert.equal(release.detail.releaseStatus, "released");
  assert.ok(commits.every((c) => c.detail.releaseStatus === "pending"), "nothing after the release is released");

  const review = entries.find((e) => e.kind === "review");
  assert.deepEqual(review.detail, { scope: ["app"], pageCount: 4, reviewedCount: 1 });

  const work = entries.filter((e) => e.kind === "work");
  assert.deepEqual(work.map((w) => [w.title, w.at, w.detail.path]), [["Planning session", "2026-11-30", "work/notes/2026-11-30-planning.md"]]);

  const times = entries.map((e) => Date.parse(e.at));
  assert.deepEqual([...times].sort((a, b) => b - a), times, "newest first");
});

test("reviewed only in a done review's range; in review in an open one's; a working-tree review never covers later commits", (t) => {
  const { dir, git, commit } = repository(t);
  commit("a.md", "a\n", "Base");
  const base = git("rev-parse", "HEAD").trim();
  commit("b.md", "b\n", "Before the review");
  const before = Date.now();
  // Commit dates are in whole seconds: the review is created a second after "Before the review", the later commit a second after that.
  const createdAt = new Date(before + 1000).toISOString();
  git("-c", `user.name=Test`, "commit", "-q", "--allow-empty", "-m", "After the review", `--date=${new Date(before + 2000).toISOString()}`);
  const entries = (reviews) => new TimelineService({ appConfigDir: dir, reviews: () => reviews }).entries().entries;
  const statusOf = (list, title) => list.find((e) => e.title === title).detail.releaseStatus;

  const open = entries([{ id: "r", title: "R", createdAt, baselineCommit: base, targetCommit: "WORKTREE", pageCount: 3, reviewedCount: 1, lifecycleStatus: "active" }]);
  assert.equal(statusOf(open, "Before the review"), "in-review");
  assert.equal(statusOf(open, "Base"), "pending", "the baseline itself is not in the range");

  const done = entries([{ id: "r", title: "R", createdAt, baselineCommit: base, targetCommit: "WORKTREE", pageCount: 3, reviewedCount: 3, lifecycleStatus: "active" }]);
  assert.equal(statusOf(done, "Before the review"), "reviewed");
  assert.equal(statusOf(done, "After the review"), "pending", "a commit made after a working-tree review is not covered by it");
});

test("not a git repository: reviews and work files only", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mde-timeline-nogit-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "work"));
  fs.writeFileSync(path.join(dir, "work", "2026-12-01-status.md"), "# Status\n");
  const { entries } = new TimelineService({ appConfigDir: dir, reviews: () => [] }).entries();
  assert.deepEqual(entries.map((e) => e.kind), ["work"]);
});
