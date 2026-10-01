# Features and Targets integration

## Goal

Restore reusable Features and output Target contracts in current MDE without an execution-container dependency. Strategy governs activities and gates; Work records execution and evidence.

## Source

Imported from AI-MDE/mde.dev main, .mde/method/features and .mde/method/targets. See targets-source-map.json for the exact source blob SHAs. This fuller catalog supersedes the earlier comparison's assumption that no historical catalog could be located.

## Changes

- Restored Method Features and 18 output contracts; retained checks and source relationships.
- Removed former lifecycle/command dependencies and execution-container paths.
- Replaced bookkeeping features with current Work, Specs, Strategy, and Git ownership.
- Removed template composition sections whose supporting templates are absent.
- Removed duplicate compiled audit views; verification views reference owning Features.
- Preserved old check predicates as plain-text specifications, without claiming collector support.
- Updated Strategy gate expectations and Method/bootstrap integration.

## Implementation still required

Define an independent verification runner and its scope collector, explicit user/Workbench trigger, and guarded completion/release action. Define how evidence binds to artifact revisions and how relevant changes invalidate results. Adapt stack-specific check predicates and source-path examples before making them automatic. This import alone does not enforce verification.
