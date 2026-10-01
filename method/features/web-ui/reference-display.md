---
type: feature
id: reference-display
title: Related-entity display (Display Label)
origin: mde
impacts:
  - web-ui
  - api
  - server
default: n/a
---

# Related-entity display (Display Label)

## Purpose

When a page shows **or captures** a **related entity** — the employee on an assignment, the
customer on an order, the reviewer on a performance review — it uses that entity's **Display
Label**, the human-readable label, not the raw technical `id` and not (by default) the Business
Key. This holds on **both** sides: **displaying** an existing reference, and **entering/choosing**
one in a create/edit form.

## Applicability

Applies to relevant pages and UI interactions. Respect the selected UI architecture/profile; presentation guidance is advisory unless explicitly adopted as a requirement.

## Impact on web-ui

**Displaying a reference.** A reference to another entity is rendered using the target entity
property marked with role **`display-label`** (a single property or a derived label such as
`firstName + " " + lastName`). Never surface the technical `id`/UUID as the way a user recognizes
the related record. A **unique property** (e.g. `email`, `orderNumber`, defined as a unique
constraint in the Storage View) is for lookup and disambiguation — show it only when it *is* the
display-label property, or alongside the label to disambiguate when the business asks for it. A list, picker, or detail field that displays a
foreign `id` (or a meaningless code) where a related entity should appear is drift — use the
display-label property.

**Entering/choosing a reference (create/edit forms).** A reference field a user *sets* is a
**selection control over the related entity's display-label options** — a dropdown / picker /
searchable combobox listing `Employee` by name, `Reviewer` by name — **not** a free-text field
where the user types a raw id or code. A form field labelled `Employee ID` / `Reviewer ID`, or a
text input expecting a value like `mgr-001`, is drift: label it by the entity (`Employee`,
`Reviewer`), present the choices by display-label, and submit the underlying `id` behind the
scenes. The user picks a **name**; the raw key is never typed or shown as the entry surface.

## Impact on api

**The API response carries the display-label, not just the foreign id.** If the UI must render
a related entity's name (impact on web-ui, above), the API response for that resource must
already include it. This holds for **every** endpoint that returns the referencing resource,
not only `list`/`read`: a `create`/`update` response is a defect if it omits the display-label
of an entity it just validated and referenced.

## Impact on server

**The repository SQL-joins the referenced table to produce the display-label column, rather
than the service/route papering over a missing one.** A repository method that selects a row
with a foreign key (`employee_id`, `project_id`, `manager_id`, …) joins the referenced table
(`LEFT JOIN employees e ON e.id = x.employee_id`) and aliases its display-label column into the
result (`e.full_name AS employee_name`) — the same query shape for `list`, `read`, `create`, and
`update`. A `create`/`update` that already fetched the related entity for validation (to confirm
it exists / is active) has the display-label in hand and must include it in the returned shape,
not `RETURNING *` the bare row and leave the name null.

## Rationale

**Why the label belongs in the response shape.** A UI that must make a second lookup to resolve
a foreign id into a name is drift — the display-label is a property of the response, not
something the client derives.

**What the create/update omission looks like in practice.** When a create/update response
returns the bare row, the caller falls back to the raw id until the next refetch — the
`row.employeeName ?? row.employeeId` pattern in the UI is the tell.

## Checks

- When a page shows a related entity (a reference/foreign field, picker, or join column), is it
  rendered by the related entity's **display-label** property rather than a raw `id`/UUID (a unique
  property shown only when it is the display-label property or explicitly for disambiguation)?
  · evidence: page rendering of reference fields vs. the entity property role `display-label`
  · when: static

- When a create/edit form **captures** a reference, is it a selection control (dropdown / picker /
  combobox) listing the related entity by **display-label** — labelled by the entity (`Employee`,
  `Reviewer`), not `Employee ID` / `Reviewer ID` — rather than a free-text field where the user
  types a raw id/code (`mgr-001`)?
  · evidence: form field for each reference vs. a display-label-populated select
  · when: static

- Does the repository's read query (`list`/`findById`) **`JOIN`** each referenced entity's table
  and alias its display-label column into the result, rather than selecting only the bare foreign
  id column?
  · evidence: repository SQL — a `JOIN` per foreign-key column, with an aliased display-label
    column in the `SELECT` list
  · when: static

- Does a `create`/`update` repository method or its calling service — when it already fetched the
  related entity for validation — **include that entity's display-label** in the returned/response
  shape, rather than returning the bare row (`RETURNING *`) with the display-label field left
  null/absent?
  · evidence: create/update method body — the fetched related entity's display-label flows into
    the returned object
  · when: static
