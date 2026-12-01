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

Tests are the part users and developers read, so they are data in business language: Gherkin scenarios with tables, written in common phrases, each implemented once for every entity, never step code repeated per entity. A test is the agent's claim that the behavior it names works: it counts as Evidence, and the Audit judges how honest it is.

## Applicability

Applies to the application's behavioral tests and test data, alongside [Gherkin traceability](gherkin-traceability.md).

## Impact on testing

- **Gherkin with tables, in business language.** Records are created and checked through tables and named by their display labels, never ids. Steps are a few generic phrases, each implemented once over the entity model, never per entity or page; shared records are a shared background.
- **Tagged with what they prove**, which is all `mde verify` and Coverage read: the use case (`@log-service-request`), each entity operation (`@service-request.submit`, with `@refusal` when refused), each business rule (`@rule:<id>`), each Feature promise it proves (`@feature:<id>/<promise>`, once per Feature, on any object that applies it), a build Feature Check no row measures (`@feature:<feature>/<check>`), `@storage` for a read-back from the database, `@e2e` and `@page:<page>` in the browser.
- **Each business rule both ways**: where it holds, and where it is refused naming its id (`error.rule`), at its boundaries.
- **Each entity's writes checked in the database itself**, by a passing `@storage` scenario.

## Verify

- `rules-proven` [testing · check] Does every business rule have scenarios tagged `@rule:<id>`, where it holds and where it is refused, and every use case and entity operation a scenario (`mde verify`, Scenarios row)?
  ```check
  Then every `use-case` and every business rule must be proven by a scenario
  ```
- `terms-verified` [testing · check] Does every promise of every Feature the application applies have a passing scenario tagged `@feature:<id>/<promise>`, on an object that applies it (`mde verify`, Features row)?
  ```check
  Given the application has a backend
  Then every promise of every applied Feature must be proven by a passing scenario
  ```
- `storage-checked` [testing · check] With a database: is every entity's storage checked against the migrated database by a passing scenario (`mde verify`, Storage tested row: every entity, not some)?
  ```check
  Given the application declares a database
  Then every `entity`'s writes must be read back from the database by a passing test
  ```

## Audit

- Are records named by display label, never by id, and is shared data a shared background rather than copied tables?
- Tests are claims; are they honest? Does each scenario do what its name and tags say: perform the tagged operation through the real API or browser, against the real database, as the tagged role?
- Do its assertions check the outcome it claims (the stored value, the refusal and its code, the screen after a reload), not a condition that is always true, a mocked answer, or only that a control is present?
- Does a `@storage` scenario read the migrated database itself, and a `@refusal` scenario assert the refusal and that nothing was stored?
- Are there no hollow steps: an empty or skipped step definition, a caught and ignored error, a step that passes whatever happens?
