---
type: business-rule
title: Single responsible
---

# Single responsible

## Statement

A work item has at most one active Responsible assignment: an Employee or a ClientContact. Assigning a new Responsible ends the current one, which is kept, ended.

## Applies To

Assignment, as the [work-items](../../../../../method/optional-features/collaboration/work-items.md) Feature contributes it to [Ad-hoc Work](../overview.md).

## Constraint / Result

Assigning a Responsible to a work item that has one ends the earlier assignment in the same transaction; a second active Responsible is refused. A task may have no Responsible (unassigned).

## Exceptions

Other assignment types (Candidate) are not limited.

## Scenarios

- Assigning an Employee, then a ClientContact, as Responsible leaves the contact as the only active Responsible and the Employee's assignment ended.
- Unassigning the Responsible leaves the task unassigned.
