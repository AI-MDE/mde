---
type: design
title: The project switcher — opening a folder, a new one, or a repository from GitHub
status: built (tools 0.4.91)
---

# The project switcher

Beside the Workbench's title (the `title-tools` block, [page blocks](page-blocks.md)): the current project's name; a
click drops down the projects this machine has opened, then three actions. A read-only Workbench (the site preset)
offers none of them; with an access root it lists only the projects under it.

## Open folder… and New folder…

A browser can't choose an absolute folder path, so the path is typed, or **found by browsing** below the field
(`components/project-switcher.js`, from `GET /picker/folders`; `src/services/FolderBrowser.ts`):

- it starts beside the current project (its parent folder), or at the configuration's access root when there is one;
- each folder shows its subfolders, an MDE project (a folder with an `mde.json`) marked ◆; hidden folders and
  `node_modules` are left out;
- a click goes into a folder and puts its path in the field; `⬑ ..` goes up; on Windows the drives are offered too;
- never above the access root (`403`), when the configuration sets one;
- **Go** opens the folder in the field (Open: an existing project, `POST /picker/open`; New: `/new?folder=`, the
  setup wizard).

## From GitHub…

Takes `owner/repo` or a github.com URL (a `/tree/<branch>/<folder>` URL names a branch and the project's folder in a
repository holding more than one). The repository is cloned **shallow and read-only** (`src/services/GitHubWorkspace.ts`):

- **where:** `<accessRoot>/github/<owner>/<repo>` when the configuration has an access root, else
  `~/.mdex/clones/<owner>/<repo>` (`MDEX_CLONES_DIR` overrides it); `<repo>@<branch>` for a named branch;
- **refreshing:** opening it again from GitHub brings it to the branch's latest commit (`fetch --depth 1`, `reset
  --hard`); there is no separate refresh. Changes to tracked files are lost then; untracked files (notes, annotations,
  reviews) survive. Offline, it opens the copy as it was, with a warning;
- read-only: the edit plugin is off for that project; a clone made by hand in that folder is opened as it is, editable,
  never refreshed.

## Not yet

- A refresh action on an open read-only clone, and its last refresh time shown.
