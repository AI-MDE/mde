// A real, throwaway git repository under the OS temp dir — used by every test that exercises
// ReviewsService/VcsService, since both shell out to real `git` and their behavior (commit
// resolution, diffing, path reprojection) is not meaningfully fakeable without one.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

// Creates <tmp>/<prefix>-<random>/, inits git, sets a throwaway local identity (so commits don't
// depend on the machine's global git config), and optionally nests the "app" under a subfolder to
// exercise the root-vs-appConfigDir distinction (a real scenario: an app living inside a larger
// monorepo checkout, which is exactly the bug this distinction was introduced to fix).
export function makeTempGitRepo({ prefix = "mdex-test-repo", nestedAppDir = null } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix + "-"));
  git(root, ["init", "-q"]);
  git(root, ["config", "user.email", "test@example.com"]);
  git(root, ["config", "user.name", "Test"]);
  git(root, ["config", "commit.gpgsign", "false"]);
  const appDir = nestedAppDir ? path.join(root, nestedAppDir) : root;
  if (nestedAppDir) fs.mkdirSync(appDir, { recursive: true });
  return {
    root,
    appDir,
    git: (args) => git(root, args),
    writeFile(relPath, content) {
      const full = path.join(appDir, relPath);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content);
      return full;
    },
    commitAll(message) {
      git(root, ["add", "-A"]);
      git(root, ["commit", "-q", "-m", message]);
      return git(root, ["rev-parse", "HEAD"]).trim();
    },
    // Like commitAll, but pins the commit's author/committer date explicitly — git's own
    // timestamps have 1-second resolution, and code that compares two commits' times (e.g.
    // ReviewsService's targetBeforeBaseline) needs a real, deterministic gap between them, not
    // whatever wall-clock instant two commitAll() calls happen to land on.
    commitAllAt(message, isoDate) {
      git(root, ["add", "-A"]);
      execFileSync("git", ["commit", "-q", "-m", message], {
        cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, GIT_AUTHOR_DATE: isoDate, GIT_COMMITTER_DATE: isoDate },
      });
      return git(root, ["rev-parse", "HEAD"]).trim();
    },
    headHash() { return git(root, ["rev-parse", "HEAD"]).trim(); },
    cleanup() { fs.rmSync(root, { recursive: true, force: true }); },
  };
}
