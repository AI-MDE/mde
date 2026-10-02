---
type: feature
id: release-notes
title: Release notes
origin: mde
impacts:
  - documentation
default: n/a
---

# Release notes

## Purpose

Explain user-visible changes, migration implications, and known limitations in a release.

## Applicability

Applies to documentation and evidence relevant to the requested scope. Durable application meaning belongs in Specs; execution findings and evidence belong in Work or configured reports.

## Impact on documentation

Prepare the notes (`work/current/release-notes.md`) from the Git range since the previous release, the actual outputs, and the verification results; never from intentions or plans. Strategy controls release readiness.

- Do not repeat Git history commit by commit: group and explain what matters to a user, and give the reason behind each change.
- Disclose every known limitation the release ships with, each one accepted by the user.
- At release, the notes become the release tag's message, the lasting record. A project that keeps a `CHANGELOG.md` adds each release's notes to it, newest first; Git stays authoritative for versions.

## Checks

- Do the release notes describe the actual release scope, matching the Git range, explaining what matters rather than listing commits, with every known limitation disclosed and accepted?
- Is the released commit tagged with the notes as its message?
