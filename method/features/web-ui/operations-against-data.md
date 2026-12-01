---
type: feature
kind: build
id: operations-against-data
title: Operations against data (not canned swaps)
origin: mde
impacts:
  - web-ui
default: n/a
---

# Operations against data (not canned swaps)

## Purpose

A filter/sort/page operation performs over the actual result set and re-renders — replacing
the table with a hardcoded row, or describing what *would* happen, is a fake.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on web-ui

- A persisting control (Save, Create, Submit, a lifecycle or use-case operation) performs a real operation through the API, the route, service and data store behind it, with the version where the entity is versioned; only the edit before Save is local state. A control that only changes the screen, or posts to nothing, is a placeholder.
- Each modifying control acts on the record its panel declares (the row, the selected or route record, the draft, the checked set), is disabled without it, never falls back to a first or default record, and ends only its panel's context. Bulk controls report partial success and failure.
- Filter, sort and paging work on the real result set: a matching query returns fewer but non-zero rows containing the term, a non-matching one none.

Drive the application in a browser: each change survives a reload and shows in the server log; each page's full set of operations is there; different roles see their own behavior; with a real login, protected endpoints refuse without a session and after sign-out.

## Audit

- Is every visible control wired, does every persisting control call a real route with a payload backed by the data path, and does every modifying control act on its panel's declared object, disabled without its selection, never on a default record?
- Do filter, sort, and paging operate on the real result set?
- Driven in a browser: does every mutating control persist across reload with a matching server request, does each page offer all its intended operations, and does identity reach the server and change role-scoped behavior?

Judge whether each page realises **every operation it is meant to** — not just the easy
subset. A page that renders a list and detail but silently omits create, edit, transfer,
skill-management, the assignment summary, etc. looks coherent while being half-built.

Drive the running app and exercise the page's full set of operations: type in the filter and
watch the count change; sort and confirm order changes; open create/edit and complete it;
run each declared action. For each: does it operate on the **real data** (a filter that
actually narrows, not a canned result), and is the operation **present at all**? A control or
whole operation that is simply absent — no button, no path — is an incompleteness the presence
checks miss.

Report the page as **complete** (every intended operation is present and operates on real
data) or **partial** (name the missing/decorative operations). "The main list works" is not a
pass if half the page's operations are absent.
