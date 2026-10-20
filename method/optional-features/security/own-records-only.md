---
type: feature
kind: optional
id: own-records-only
name: Own Records Only
description: "A person sees and works on only their own records, such as a technician's profile and the requests assigned to them."
scope: [entity]
appliedIn: [requirements, design]
aliases: [scope.own]
---

# Own Records Only

A person sees and works on only their own records, such as a technician's profile and the requests assigned to them.

## Meaning

For the roles it applies to, reads and writes are limited to the records the principal owns or is assigned to.

A record is the principal's own when it is the principal's record (the Employee who is me: an entity applying [User Account](user-account.md)), or refers to it (an assignment whose `assigns` is me). The records a user is, are its User Account links. A principal holding any role the Feature does not limit (an administrator) is not limited.

## Parameters

| Parameter | Type | Default | Meaning |
|---|---|---|---|
| `roles` | list | — | The roles limited to their own records; none: every role. A principal holding any other role is not limited. |
| `owner` | list | — | What makes a record someone's own: its reference attributes to an entity applying User Account, or `$self` for the entity that applies User Account itself; none: `$self` when the entity applies User Account, else every reference to one that does. An entity with nothing to own it by does not load. |

## Realizations

- **authorizer-scope**: The authorizer's read restriction, applied before any filter, count or page, and its check on every change: the MDE runtime's `GrantAuthorizer`.

An application chooses one, or its own, and records it in its catalog (`specs/design/catalog.json`).

## Constraints

- Before: the scope applies before filtering, counting or paging.

## Promises

Each is proven, on every object that applies this Feature, by a passing scenario tagged `@feature:own-records-only/<promise>`.

- `own-visible` The user sees their own records.
- `others-hidden` Others' records are neither listed nor readable by id (by id, as if absent: not found).
- `others-unchangeable` Changing another's record is refused.
