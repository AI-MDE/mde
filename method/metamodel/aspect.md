---
type: concept-type
title: Aspect
description: A configurable concern attached to a repository or model object.
icon: 🧷
---

# Aspect

> **Superseded by the [optional Feature](feature.md).** Every Aspect is now an optional Feature in the [optional Feature catalog](../optional-features/index.md), its name an alias of the Feature's id (`softDelete` → `soft-delete`, `versioning` → `optimistic-concurrency`). Declare new needs in a `## Features` section. This page and [aspects.json](aspects.json) stay while applications migrate; the MDE runtime still reads `aspects.json` for the prototype.

An Aspect is a reusable concern attached to a model object (the application, an entity, attribute, relationship, operation, use case, or page) when its definition allows that attachment: auditing, versioning, soft delete, authorization, notification, search, and the like. Which aspects a concept needs is decided by exploring the catalog, as the [business-requirements](../features/business-requirements/aspects.md) Target says; how each is realized, by the [application-design](../features/application-design/aspect-realization.md) Target.

## Location

- The vocabulary: the [Aspect catalog](aspects.json), one entry per aspect.
- A declaration: in the owning concept, in its `## Aspects` section, or in the `Aspects` column of an entity's attribute table. The application's own aspects go in the Domain overview.

## Structure

Each catalog entry has:

- **name** — the id used in declarations (for example `audit`, `versioning`, `softDelete`).
- **label** — a readable name.
- **appliesTo** — the kinds of object it may attach to (`application`, `entity`, `attribute`, `relation`, `operation`, `use-case`); it attaches nowhere else.
- **description** — what it means for the business.
- **options** — its configuration, each with a type, a default, and a description (for example `audit` has `created`, `createdBy`, `updated`, `updatedBy`, `history`).

A declaration names the aspect and the options chosen, for example `audit (updatedBy, history: full)`.

## Relationships

- Declared on the concepts it attaches to; owned by them, not by any Target.
- Realized in Design semantics or a shared mechanism in the Architecture; proven by tests like any other behavior.
- Existing runtime payloads and APIs that say `features` for aspects are a compatibility representation, not a different concept.
