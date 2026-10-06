---
type: feature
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
- Write steps only in the application's [Test Vocabulary](../../metamodel/design/test-vocabulary.md): generic phrases, each implemented once and driven by the entity model, so one implementation serves every entity. Add a phrase only when no existing one can say what a scenario needs, with its meaning and its implementation; never write a step definition for one entity.
- Share data instead of copying it: records several features need are a shared background, not a table repeated in each file.
- Tag each scenario with what it proves: the use case (`@log-service-request`), each entity operation it performs (`@service-request.submit`), and, for a guard's rejection, the rule as the design names it (`@rule:each-technician-holds-every-required-skill`).
- Prove each guard both ways: a scenario where it holds, and one where it is refused with the standard rule-violation error.

## Checks

- Is every step a phrase of the Test Vocabulary, with no undefined step and no step definition outside it (`mde verify`, Tests row)?
- Are records named by display label, never by id, and is shared data a shared background rather than copied tables?
- Does every guard the design names have a rejection scenario tagged `@rule:<rule>`, and every use case and entity operation a scenario (`mde verify`, Tests row)?
