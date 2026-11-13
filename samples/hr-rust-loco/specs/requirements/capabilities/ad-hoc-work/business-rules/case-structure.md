---
type: business-rule
title: Case structure
---

# Case structure

## Statement

A case is a work item of type Case at the top of its tree; a task (a work item of any other type) sits directly under a case.

## Applies To

WorkItem, as the [work-items](../../../../../method/optional-features/collaboration/work-items.md) Feature contributes it to [Ad-hoc Work](../overview.md).

## Constraint / Result

Refuse creating, moving or reclassifying a work item so that a Case has a parent, or another type has none or a parent that is not a Case. The Feature's depth limit (2) keeps a task from having tasks of its own.

## Exceptions

None.

## Scenarios

- A case created at the top level, and a task created under it, are accepted.
- A task created without a parent is refused.
- A case created under another case is refused.
- Reclassifying a task as a Case is refused.
