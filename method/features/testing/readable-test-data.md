---
type: feature
kind: build
id: readable-test-data
title: Readable test data
origin: mde
impacts:
  - testing
default: n/a
---

# Readable test data

## Purpose

Tests are the part users and developers read, so they are data in business language: Gherkin scenarios with tables, written in a small step vocabulary that is defined once and implemented once, never step code repeated per entity.

## Applicability

Applies to the application's behavioral tests and test data, alongside [Gherkin traceability](gherkin-traceability.md).

## Impact on testing

- Write scenarios and their data as Gherkin with tables. Records are created and checked through tables (`Given these Customers exist:`, a column per attribute), and named by their display labels ("Apex Cranes", "LT-1001"), never by ids; a reference to another record is its label.
- Write steps only in the application's [Test Vocabulary](../../metamodel/design/test-vocabulary.md): generic phrases, each implemented once and driven by the entity model, so one implementation serves every entity. Start from the Method's standard phrases (`metamodel/test-vocabulary.json`, API and UI) and extend the vocabulary as the scenarios need: a new phrase is generic, states its meaning, and has one implementation; never a synonym of an existing phrase, and never a step definition for one entity or one page.
- Share data instead of copying it: records several features need are a shared background, not a table repeated in each file.
- Tag each scenario with what it proves: the use case (`@log-service-request`), each entity operation it performs (`@service-request.submit`), for a guard's rejection, the rule as the design names it (`@rule:each-technician-holds-every-required-skill`), each Feature promise it proves, with the operation it proves it on (`@feature:optimistic-concurrency/stale-rejected`), and each build Feature Check it proves that no `mde verify` row measures, by the id `targets/verification/<target>.md` shows (`@feature:end-to-end-tests/use-cases-walked`). The retired tags (`@term:<id>`, `@check:<feature>.<n>`) prove nothing; `mde migrate-features` converts an application that still uses it.
- Prove each guard both ways: a scenario where it holds, and one where it is refused with the standard rule-violation error.
- **Check every write in the database itself.** When the application has a database, every entity's create, update, and delete is followed, in a passing scenario, by a check of what was stored, read from the database (a vocabulary phrase marked `"checks": "storage"`), not only from the API's answer. An entity whose writes no scenario reads back from the database is not proven stored; `mde verify` fails the Schema row when none is, and keeps it partial until every entity is.

## Verify

- `vocabulary-steps` Is every step a phrase of the Test Vocabulary, with no undefined step and no step definition outside it (`mde verify`, Tests row)?
- `guards-refused` Does every guard the design names have a rejection scenario tagged `@rule:<rule>`, and every use case and entity operation a scenario (`mde verify`, Tests row)?
- `terms-verified` Does every promise of every Feature the application applies have a passing scenario tagged `@feature:<id>/<promise>` on each object that applies it (`mde verify`, Features row)?
- `storage-checked` With a database: is every entity's storage checked against the migrated database by a passing scenario (`mde verify`, Schema row: every entity, not some)?

## Audit

- Are records named by display label, never by id, and is shared data a shared background rather than copied tables?
