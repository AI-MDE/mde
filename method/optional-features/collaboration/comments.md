---
type: feature
kind: optional
id: comments
name: Comments
description: "People discuss a record, or a design element, in comments kept with it."
scope: [entity, capability]
appliedIn: [requirements]
aliases: [comment]
contributes: [Comment]
---

# Comments

People discuss a record, or a design element, in comments kept with it.

## Meaning

A comment has an author, a time and text, is about exactly one target (a record of an entity that applies the Feature, a design element, or a passage of the specs), and is shown with it to those who may see it. A comment is never edited: what changes is said in another. A remark that turns out to need action is promoted into a work item ([`work-items`](work-items.md)), which keeps it as its origin; the comment stays in its thread.

## Parameters

| Parameter | Type | Default | Meaning |
|---|---|---|---|
| `design` | list | — | Applied to a capability: the kinds of design element that may be commented (`entity`, `rule`, `use-case` …). On an entity, nothing: its records may be commented. |

## Concepts

The design compiles it into one entity, `Comment`, marked as the Feature's (`provider: comments`) ([Feature](../../metamodel/shared/feature.md#a-feature-that-contributes-concepts)).

### Comment

| Attribute | Type | Required | Description |
|---|---|---|---|
| `id` | uuid | yes | |
| `about` | target | yes | A record of an entity that applies the Feature, or a design element of a kind `design` names. Never changes. |
| `text` | text | yes | Not blank. Never changes. |
| `createdAt`, `createdBy` | datetime, string | system | |

Operations: `add`, `read` (a comment, or those about a target), and, with `work-items`, `promote`.

## Constraints

- **Immutable:** a comment is not updated; it is deleted only with what it is about.
- **Access:** a comment about a record is read by that record's read grant, and written with that read and the role's grant to comment; one about a design element, by the roles the application grants it.
- **When the target goes:** a record's comments go with it (under soft delete the record is kept, and so are they). A comment about a design element no longer in the model is kept, with the element's title when it was made.
- **Atomic:** a comment and its record's deletion are one transaction.

## Realizations

- **mde-runtime**: The runtime's Comment Entity Class, the target type, `GET /api/Comment?about=…`.

An application chooses one, or its own, and records it in its catalog (`specs/design/catalog.json`).

## Promises

Each is proven, on every object that applies this Feature, by a passing scenario tagged `@feature:comments/<promise>`.

- `kept-with-record` A comment is shown with its record, with its author and time.
- `visible-with-record` Only those who may see the record see its comments.
- `immutable` A comment cannot be changed.
- `deleted-with-record` Deleting a record deletes its comments, in the same transaction.
