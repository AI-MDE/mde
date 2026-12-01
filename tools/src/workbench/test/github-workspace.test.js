// Opening a workspace from GitHub (src/services/GitHubWorkspace.ts, POST /picker/github). Offline:
// no test reaches GitHub. Clones are set up in place (by hand, or from a local origin repository)
// and the cloner opens or refreshes them.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { CloneOutcome, GitHubCloner, GitHubProtocol, GitHubReference } from "../src/services/GitHubWorkspace.ts";

const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "init.defaultBranch=main", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

// A read-only clone as the cloner makes one, but from a local origin (so no test reaches GitHub):
// origin/ with one commit, and <root>/AI-MDE/mde a --depth 1 clone of it with the marker.
function readOnlyCloneOfLocalOrigin(root) {
  const origin = path.join(root, "origin");
  fs.mkdirSync(origin);
  git(origin, "init", "--quiet");
  fs.writeFileSync(path.join(origin, "a.txt"), "1\n");
  git(origin, "add", "a.txt");
  git(origin, "commit", "--quiet", "-m", "one");
  const clone = path.join(root, "clones", "AI-MDE", "mde");
  fs.mkdirSync(path.dirname(clone), { recursive: true });
  git(root, "clone", "--quiet", "--depth", "1", pathToFileURL(origin).href, clone);
  fs.writeFileSync(path.join(clone, ".git", GitHubCloner.READ_ONLY_MARKER), "{}\n");
  return { origin, clone, cloner: new GitHubCloner(path.join(root, "clones")) };
}

test("GitHub references read as owner, repository, branch and folder", () => {
  const table = [
    ["AI-MDE/mde", "AI-MDE", "mde", null, "", GitHubProtocol.Https],
    ["https://github.com/AI-MDE/mde", "AI-MDE", "mde", null, "", GitHubProtocol.Https],
    ["https://github.com/AI-MDE/mde.git", "AI-MDE", "mde", null, "", GitHubProtocol.Https],
    ["github.com/AI-MDE/mde/", "AI-MDE", "mde", null, "", GitHubProtocol.Https],
    ["https://www.github.com/AI-MDE/mde", "AI-MDE", "mde", null, "", GitHubProtocol.Https],
    ["https://github.com/AI-MDE/mde/tree/main", "AI-MDE", "mde", "main", "", GitHubProtocol.Https],
    ["https://github.com/AI-MDE/mde/tree/dev/samples/hr", "AI-MDE", "mde", "dev", "samples/hr", GitHubProtocol.Https],
    ["git@github.com:AI-MDE/mde.git", "AI-MDE", "mde", null, "", GitHubProtocol.Ssh],
  ];
  for (const [input, owner, repo, branch, folder, protocol] of table) {
    const reference = GitHubReference.parse(input);
    assert.deepEqual({ owner: reference.owner, repo: reference.repo, branch: reference.branch, folder: reference.folder, protocol: reference.protocol }, { owner, repo, branch, folder, protocol }, input);
  }
});

test("what is cloned, and where", () => {
  assert.equal(GitHubReference.parse("AI-MDE/mde").cloneUrl, "https://github.com/AI-MDE/mde.git");
  assert.equal(GitHubReference.parse("git@github.com:AI-MDE/mde.git").cloneUrl, "git@github.com:AI-MDE/mde.git");
  assert.equal(GitHubReference.parse("AI-MDE/mde").cloneFolder, path.join("AI-MDE", "mde"));
  assert.equal(GitHubReference.parse("https://github.com/AI-MDE/mde/tree/feature/x").cloneFolder, path.join("AI-MDE", "mde@feature"), "the first segment after /tree/ is the branch");
  assert.equal(GitHubCloner.rootFor("/srv/apps"), path.join("/srv/apps", "github"), "inside the access root, so the clone is allowed");
});

test("anything that is not a github.com repository is refused, before git runs", () => {
  const refused = [
    "",
    "mde",
    "https://gitlab.com/AI-MDE/mde",
    "file:///C:/repos/mde",
    "https://github.com/AI-MDE",
    "https://github.com/AI-MDE/mde/blob/main/README.md",
    "-oProxyCommand=x/mde",
    "AI-MDE/--upload-pack=x",
    "https://github.com/AI-MDE/mde/tree/-x",
    "https://github.com/AI-MDE/mde/tree/main/../../etc",
    "https://github.com/AI-MDE/mde/tree/a..b",
    "https://github.com/AI-MDE/..",
    "https://github.com/AI-MDE/mde/tree/main/%2e%2e",
    "https://github.com/AI-MDE/mde/tree/main/%E0%A4%A",
  ];
  for (const input of refused) {
    assert.throws(() => GitHubReference.parse(input), (error) => error.status === 400, JSON.stringify(input));
  }
});

test("a read-only clone is marked in its .git folder; a project anywhere in it is read-only", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-clones-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const marked = path.join(root, "marked");
  fs.mkdirSync(path.join(marked, ".git"), { recursive: true });
  fs.mkdirSync(path.join(marked, "samples", "hr"), { recursive: true });
  fs.writeFileSync(path.join(marked, ".git", GitHubCloner.READ_ONLY_MARKER), "{}\n");
  const own = path.join(root, "own");
  fs.mkdirSync(path.join(own, ".git"), { recursive: true });
  assert.equal(GitHubCloner.isReadOnly(marked), true);
  assert.equal(GitHubCloner.isReadOnly(path.join(marked, "samples", "hr")), true, "a folder in the clone");
  assert.equal(GitHubCloner.isReadOnly(own), false, "someone's own clone stays editable");
});

test("opening a read-only clone again refreshes it to the latest commit, keeping untracked files", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-clones-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const { origin, clone, cloner } = readOnlyCloneOfLocalOrigin(root);
  fs.writeFileSync(path.join(origin, "a.txt"), "2\n");
  git(origin, "commit", "--quiet", "-am", "two");
  fs.writeFileSync(path.join(clone, "a.txt"), "edited here\n");
  fs.writeFileSync(path.join(clone, "feedback.jsonl"), "{}\n");
  const opened = await cloner.open(GitHubReference.parse("AI-MDE/mde"));
  assert.deepEqual({ outcome: opened.outcome, readOnly: opened.readOnly, warning: opened.warning }, { outcome: CloneOutcome.Refreshed, readOnly: true, warning: undefined });
  assert.equal(fs.readFileSync(path.join(clone, "a.txt"), "utf8").replace(/\r\n/g, "\n"), "2\n", "tracked files are as on the branch");
  assert.ok(fs.existsSync(path.join(clone, "feedback.jsonl")), "untracked files are kept");
  assert.equal(git(clone, "rev-list", "--count", "HEAD").trim(), "1", "still shallow");
});

test("a read-only clone that cannot be refreshed opens as it was, with a warning", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-clones-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const { origin, cloner } = readOnlyCloneOfLocalOrigin(root);
  fs.rmSync(origin, { recursive: true, force: true });
  const opened = await cloner.open(GitHubReference.parse("AI-MDE/mde"));
  assert.equal(opened.outcome, CloneOutcome.Stale);
  assert.match(opened.warning, /Could not refresh AI-MDE\/mde \(git fetch failed/);
});

test("a repository already cloned by hand is opened as it is; a folder in it is the project", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-clones-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const clone = path.join(root, "AI-MDE", "mde");
  fs.mkdirSync(path.join(clone, ".git"), { recursive: true });
  const branchClone = path.join(root, "AI-MDE", "mde@main");
  fs.mkdirSync(path.join(branchClone, ".git"), { recursive: true });
  fs.mkdirSync(path.join(branchClone, "samples", "hr"), { recursive: true });
  const cloner = new GitHubCloner(root);

  const top = await cloner.open(GitHubReference.parse("AI-MDE/mde"));
  assert.deepEqual({ clone: top.clone, project: top.project, outcome: top.outcome }, { clone, project: clone, outcome: CloneOutcome.Reused });

  const sample = await cloner.open(GitHubReference.parse("https://github.com/AI-MDE/mde/tree/main/samples/hr"));
  assert.deepEqual({ clone: sample.clone, project: sample.project, outcome: sample.outcome },
    { clone: branchClone, project: path.join(branchClone, "samples", "hr"), outcome: CloneOutcome.Reused }, "a named branch is its own clone");
});

test("a clone folder that is not a git clone, or a folder the repository lacks, is an error", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mde-clones-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "AI-MDE", "plain"), { recursive: true });
  fs.mkdirSync(path.join(root, "AI-MDE", "mde@main", ".git"), { recursive: true });
  const cloner = new GitHubCloner(root);
  await assert.rejects(cloner.open(GitHubReference.parse("AI-MDE/plain")), (error) => error.status === 409);
  await assert.rejects(cloner.open(GitHubReference.parse("https://github.com/AI-MDE/mde/tree/main/nowhere")), (error) => error.status === 404);
});
