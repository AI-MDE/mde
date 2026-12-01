---
type: feature
kind: build
id: architecture-content
title: Content
origin: mde
impacts:
  - architecture
---

# Content

## Purpose

What an application's architecture records: the decisions made for it, and how it meets the MDE application contract.

## Impact on architecture

- The overview states the stack, the structure in the stack's idiom with its dependency direction, the decisions this application needs (each with its reason, the alternative turned down, and the business need it serves), where each shared implementation of a Feature lives and how an entity's code reaches it ([Engineering for reuse](../server/engineering-for-reuse.md)), and how each item of the [MDE application contract](../../architecture/overview.md) is met.
- It records decisions, not a restatement of the contract, of general practice, of the requirements, or of the code's file layout. A small application keeps it all in the overview; a topic gets its own file only when it outgrows it.

## Verify

- `decisions-stated` [architecture · check] Is every architecture decision (each leaf section) stated, none left as an empty heading (`mde verify`, Architecture decisions row)?
  ```check
  Given the application has an architecture
  Then every architecture decision must say something
  ```
- `decisions-audited` [architecture · check] Has a second agent audited every architecture decision, its realization in the code judged with a witness (`mde verify`, Architecture audit row)?
  ```check
  Then every architecture decision must be audited
  ```

## Audit

- Is each decision made for this application, with its reason and the alternative turned down, and does the code built on it bear it out?
- Is each item of the MDE application contract met as the architecture says?
