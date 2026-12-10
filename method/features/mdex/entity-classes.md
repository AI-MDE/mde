---
type: feature
kind: build
id: mdex-entity-classes
title: Entity Classes, only for what the design can't say
origin: mde
impacts:
  - mdex
default: n/a
---

# Entity Classes, only for what the design can't say

## Purpose

An Entity Class is the application's only backend code on the MDE runtime. It holds what a design can't express as
data; everything else is the design's.

## Applicability

Applies to an application on the `mde-runtime` stack, to each entity that needs code
([Entity Class](../../metamodel/design/model/entity-class.md)).

## Impact on mdex

- **Write a class only for an entity that needs one,** subclassing the runtime's `EntityClass`, named in the
  application's `entityClasses` (`app/backend/app.ts`).
- **It holds only:**
  - a `code` rule's method (the design's `method`): true, or refuse with the reason;
  - a custom operation, named as in the design (neither CRUD nor a transition);
  - a hook (`beforeCreate`, `afterUpdate`, …), which calls `super`.
- **It changes records only through `ctx.tx.run`:** each step authorized, checked and audited, in the one
  transaction. Never open a transaction, skip authorization, or write a record another way.
- **A rule a condition can say is a design rule** (`constraint`, `precondition`, `unique`), not a method.
- A record-scope rule beyond the Features (who sees which records) is an `Authorizer` given in `configure(c)`: ask
  before writing one.

## Verify

- `entity-class-scope` [mdex · ask] Does each Entity Class hold only code rules' methods, custom operations and
  hooks, each named in the design, changing records only through `ctx.tx.run`?

## Audit

- Is each method of each Entity Class a code rule, a custom operation or a hook of the design? Would any be a design
  rule (a condition the design can say)?
- Does any change records other than through `ctx.tx.run`, open a transaction, or skip authorization?
