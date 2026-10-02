---
type: concept-type
title: Release Notes
description: What a release changes for its users, how to move to it, and what it knowingly leaves out.
icon: 📣
---

# Release Notes

Release Notes tell the people who use or run the application what a release changes for them. They are prepared in `work/current/release-notes.md` while the release is being readied, as part of [Current Work](current-work.md).

## Content

- **Changes** — the user-visible changes in the release, in the users' terms rather than the code's.
- **Migration** — what someone upgrading must do or should know: data migrations, configuration, changed behavior.
- **Known limitations** — gaps and accepted findings the release ships with, each one explicitly accepted by the user.
- **Verification** — a one-line summary of the evidence the release rests on, pointing to the Evidence Package.

## Guidance

- Derive the notes from the Git range since the previous release, the actual outputs, and the verification results; never from intentions or plans.
- Do not repeat Git history commit by commit. Group and explain what matters to a user.
- Give the reason behind each change, not only what changed, so a reviewer understands why.
- At release, the notes become the release tag's message, which is the lasting record (see the Strategy's release instructions). Completed Current Work, the notes with it, may then move to `work/history/`.
- A project that keeps a `CHANGELOG.md` adds each release's notes to it, newest first. Git stays authoritative for versions; the changelog is not a separate record of every work session.

## Checks

- Do the notes describe the actual release scope, matching the Git range?
- Is every known limitation disclosed, and was each one accepted by the user?
