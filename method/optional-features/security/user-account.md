---
type: feature
kind: optional
id: user-account
name: User Account
description: "The entity's records are people who log in: each record is linked to a user, whose roles follow from it."
scope: [entity]
appliedIn: [requirements, design]
aliases: [login-account, users.mapping]
---

# User Account

The entity's records are people who log in: each record is linked to a user, whose roles follow from it.

## Meaning

A user is the profile of a person who logs in, kept beside the business records. An entity applying this Feature (an Employee, a Client Contact) gives each of its records a user, found by the record's email or created: the record's change and its user's change are one transaction. One email is one person: a person who is both an Employee and a Client Contact is one user, linked to both records, holding both records' roles. A user may also hold roles of its own, given by the user administrator. Authentication turns a login into that user; everything after it (authorization, history, `createdBy`, "my work") sees the principal: the user, every role it holds, and the records it is.

## Parameters

| Parameter | Type | Default | Meaning |
|---|---|---|---|
| `email` | string | — | The attribute holding the person's login: their email. Required. |
| `name` | string | — | The attribute the user's name is taken from; none: the entity's label. |
| `roles` | list | — | The Authorization roles (`specs/design/authorization.json` `roles`) every user linked to this entity holds. |
| `active` | object | — | When the link counts (none: always), as a rule's `when` (`{ "endDate": { "condition": "absent" } }`); a soft-deleted record is never active. |
| `required` | boolean | `false` | A record with no email is refused, rather than having no user. |

## Realizations

- **mde-auth**: `@omnibuilder/auth`: on the MDE runtime, the runtime realizes it from the design (`user-account` in the entity's `features`); on a Node backend (NestJS, Express), the services that change the entity call its `UserProvisioner` in the same transaction, with a `UserStore` over the application's tables.

An application chooses one, or its own, and records it in its catalog (`specs/design/catalog.json`).

## Constraints

- Atomic: the record and its user are stored in the same transaction; a refusal leaves neither changed.
- Kept: a deleted or inactive record's link is kept, inactive, so its history still names the user; the user is never deleted with it.
- Roles: every role it names is one of the Authorization's roles.

## Promises

Each is proven, on every object that applies this Feature, by a passing scenario tagged `@feature:user-account/<promise>`.

- `linked` A record created with an email is linked to the user with that email, created if there is none, holding the Feature's roles.
- `one-person-one-user` Two records with the same email, of the same entity or of two, are linked to one user, which holds both records' roles.
- `email-moves` A record whose email changes is linked to the user with the new email, and no longer to the old one.
- `inactive-loses-roles` A record deleted, soft-deleted or no longer `active` keeps its link, inactive: its roles no longer count, and a user with no role left cannot log in.
