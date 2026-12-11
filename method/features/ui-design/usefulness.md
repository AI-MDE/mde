---
type: feature
kind: build
id: ui-design-usefulness
title: Usefulness and fit to the domain
origin: mde
impacts:
  - ui-design
---

# Usefulness and fit to the domain

## Purpose

A page set can follow every convention and still be a generic editor of records. This Feature holds the UI design to
what each role does in this business: the pages are judged by the people who will use them, for their work, in their
words. The audit asks it; no script can.

## Impact on ui-design

- **Each role starts where its work is.** A role's landing page shows what it must act on first, from its success
  factors and the use cases it starts (a claims adjuster's claims awaiting assessment, most urgent first), not a list
  of every entity it may read.
- **Pages follow the work, not the data model.** A use case a role performs often is reached in one step from its
  landing page; the records it needs together are on one page (the claim, its assessment and its decision), not one
  page per entity to visit in turn.
- **Lists show what people decide by.** A list's columns, filters and order are the ones the role chooses a record by
  (status, urgency, due date, amount), not the attributes in their declared order; a list people work through is
  sorted by what comes first.
- **The business's words, everywhere.** Every title, menu entry, column, field and button is what people in this
  business call it (the entity's `name` and `plural`, an operation's bold name, an attribute's Name), never an
  identifier, a technical name or a generic one ("Item", "Record").
- **Actions where they are needed, and only then.** A state change is offered on the record, when its state allows it,
  to the role that may make it; a page shows no action a role cannot take.
- **The domain's own way of working.** When the domain has an industry pattern, the pages follow how that business
  works (its queues, its reviews, its hand-offs); anything the pattern's users would expect and the design leaves out
  is named.

## Audit

Judged from the screens, not the files: every page as each role sees it, from the screenshots the audit takes ([`mde audit`](../../commands/audit.md), *The UI is judged from its screens*); each verdict names its screenshot.

- Does each role's landing page show what that role must act on first, from its success factors and use cases, rather than a list of entities?
- Can each role reach the use cases it performs often in one step from its landing page, with the records a step needs together on one page?
- Do lists show, filter and sort by what the role decides by, and are lists people work through ordered by what comes first?
- Is every label people see (titles, menus, columns, fields, buttons) the business's own word, never an identifier or a generic name?
- Is each action offered on the record it changes, only when its state and the role allow it?
- Would someone who works in this domain recognize their way of working in these pages (its queues, reviews and hand-offs, the industry pattern's), and is anything they would expect missing?
