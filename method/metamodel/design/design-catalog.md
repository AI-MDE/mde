---
type: concept-type
title: Design Catalog
description: The application's design vocabulary: every term its design uses, defined once with what it means and how the application realizes it.
icon: 📖
---

# Design Catalog

The Design Catalog is the application's shared semantics: the vocabulary its design is stated in. Each term is defined once: what it gives, in plain words, for the designer and the reviewer; what it means, precisely; how this application realizes it; which component implements it; and the scenarios that verify it. Every other design artifact uses the terms by name and never restates them. Its rules and checks are in the [application-design](../../targets/design/application-design.md) Target: design is stated only in catalog terms, absences are not written, and facts stay at their source.

The AI writes the catalog as it designs the application. It starts it with the first design work, adds a term the first time a design needs one, and reuses the term from then on. It is never a list fixed in advance: the terms are the ones this application needs, realized the way its architecture and stack realize them.

## Location

One file, `specs/design/catalog.json`.

## Structure

```json
{
  "type": "design-catalog",
  "terms": {
    "concurrency.version": {
      "appliesTo": "entity",
      "description": "Two people editing the same record cannot overwrite each other: the second save is refused and asked to refresh.",
      "means": "An integer version token: every command carries the version it read; the write compares and increments it; a stale version is a conflict.",
      "realization": "UPDATE … WHERE id = $1 AND version = $2; zero rows → 409.",
      "implementedBy": "app/backend/src/terms/versioned.ts",
      "adds": ["version"],
      "adopts": "versioning"
    },
    "guard": {
      "appliesTo": "operation",
      "description": "A business rule checked before the change is made; if it does not hold, nothing changes.",
      "means": "A business check that must hold before the write.",
      "options": { "rule": "the check, named as the requirements state it" },
      "realization": "Domain predicate in the transaction; failure → 422."
    }
  },
  "defaults": { "app": ["…"], "entity": ["concurrency.lastWrite"], "operation": ["transaction.aggregate"] }
}
```

- **A term's id** is short and technical, dotted by family (`concurrency.version`, `delete.deactivate`).
- **appliesTo** is `app` (holds application-wide), `entity`, `attribute`, `operation`, or `relationship`.
- **description** says what the term gives, in plain words a designer or reviewer reads without knowing the stack: one or two sentences, never how. It is what a design shows when the term is used.
- **means** is the precise contract, in technical sentences: what the implementation must do and what its verification checks. It is the only technical prose the design has, written once.
- **realization** is how this application's stack does it.
- **implementedBy** is the one component in the application that implements it, once the application is built: the reuse map. The first design that applies a term causes its implementation; every later one finds it here and reuses it, never writing a second.
- **options** are the parameters a design gives when it applies the term, each with what it takes.
- **adds** are the storage columns the term adds to an entity's table (`version`, `deactivated_at`).
- **adopts** names the Method's [aspect](../aspects.json) the term realizes, when it realizes one. The Method's aspects are the starting vocabulary: adopt one, with this application's realization, rather than inventing a synonym.
- **Verification** is by scenario: every term the application applies is proven by at least one scenario tagged `@term:<id>` (`@term:concurrency.version`) that exercises what `means` says, and passes. A structural term (`unique`, `index`, naming) is proven against the real, migrated test database. The tag is the link; the catalog does not list the scenarios.
- **defaults** are the terms that hold unless a design says otherwise: for the application, every entity, and every operation. A default is never repeated in a design.


## Relationships

- [Capability Designs](capability-design.md) apply its terms.
- Its storage terms (`naming`, a term's `adds`) give each entity's storage, the [Data Model](data-model.md).
- Its terms' `implementedBy` name the application's components, and scenarios tagged `@term:<id>` verify them; `mde verify` checks that each applied term is described, implemented once, and verified by passing scenarios (Terms row).
- The [Test Vocabulary](test-vocabulary.md) is its counterpart for tests.
- It adopts the Method's [aspects](../aspects.json).
