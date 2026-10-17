---
type: feature
kind: build
id: complete-design-json
title: Complete design in JSON
origin: mde
impacts:
  - application-design
  - persistence-design
  - ui-design
default: n/a
---

# Complete design in JSON

## Purpose

The design is the complete, concrete description of the application that the code is written from, verification reads, and the running application loads as its model: one [Capability Design](../../metamodel/design/capability-design.md) per capability, in JSON, with every entity as stored, every rule as evaluated, every operation as carried out, every use case, and every page, each linked to the requirement it realizes and carrying the meaning compiled from it. Nothing a check or the runtime needs about the application is left in prose, in the code, or to a convention applied in the reader's head.

## Applicability

Applies to every application with a design: each capability of the requirements has a `specs/design/capabilities/<capability>/design.json`, valid against [capability-design.schema.json](../../metamodel/design/capability-design.schema.json).

## Impact on application-design

- **Complete.** Every entity, attribute, relationship, operation, business rule, and use case of the capability's requirements is in its design, and nothing the requirements do not declare. A realization that follows the conventions or the defaults is still written: the design is read, not derived again.
- **Concrete.** State how: storage names and database types, keys and foreign keys, an operation's inputs, outputs, what it writes and calls, what it locks, the rules it enforces with `where` and the `refusal`, its other `failures` with status and code; each rule's condition as the runtime evaluates it, or `code` when no condition can say it; a use case's actors, operations, and pages.
- **The application's model: meaning compiled in.** The design is the only source the running application reads for its model, so it carries the meaning the application shows and enforces, compiled from the requirements: each entity's title and description, each attribute's title, business type, and values, each rule's name, statement, and message, each use case's title, goal, and steps, each page's title and a dashboard's measures, each role's title and description (in the Authorization). Each element's `realizes` is the path of the requirement it is compiled from (a page's, its page-set entry by anchor). A `why` only for a design choice that needs one.
- **Compiled, never edited by hand.** The requirements are where meaning is written and agreed; the design is regenerated from them, and the checks prove the two agree. Wording is not improved in the design: a better title or message is a change to the requirement.
- **The Authorization follows the use cases.** Each use case's `actors` and `operations` are the requirement's; `mde authorization` derives the Authorization from them.
- **One file per capability, replacing the Entity Design Markdown.** An application with Entity Design files moves their content into the `operations` and deletes them.
- **Regenerated with the requirements.** When a requirement changes (an attribute, an operation, a use case, a page), its design changes in the same piece of work, before the code. The design is never edited to match code that went its own way.

## Impact on persistence-design

- Each entity's storage is stated in full: `storage.table`; every attribute's `column`, `type`, `nullable`, and `key`; every to-one relationship's foreign-key `column`, `references`, `nullable`, `onDelete` (the requirement's cascade), and `index`; the `extra` columns its Features add. Uniqueness, indexes, and checks beyond a single column are the entity's `features`. The migrations create exactly this.
- Each entity with states has its `states`: the attribute that holds them, the values, the initial one, and each transition with the operation that makes it, as the requirement declares them.

## Impact on ui-design

- Every page of the page set is designed in the `pages` of its capability (the capability of its main entity, or the first capability when it has none), by its page-set anchor: route, kind, entity or use case, roles, the fields it shows or takes, the actions it offers, the pages it links to. The page set says which pages there are, as the user agreed; the design says what each is made of. Every operation a use case changes data with (create, update, a transition, its own operations) is an action of one of the use case's pages: an operation the actors are granted but no page offers is one they cannot carry out.

## Verify

- `design-valid` [application-design · check] Is each capability's `design.json` valid against `capability-design.schema.json`?
  ```check
  Then every `capability-design` must be valid against its schema
  ```
- `design-complete` [application-design · check] Does each capability's design hold every entity, attribute, relationship, operation, business rule, and use case its requirements declare, and nothing they do not?
  ```check
  Then every `entity` of the requirements must be designed, and nothing else
  And every `attribute` of the requirements must be designed, and nothing else
  And every `relationship` of the requirements must be designed, and nothing else
  And every `operation` of the requirements must be designed, and nothing else
  And every `rule` of the requirements must be designed, and nothing else
  And every `use-case` of the requirements must be designed, and nothing else
  ```
- `design-meaning` [application-design · check] Does the design carry the requirements' meaning: each attribute's business type and values, each rule's name, evaluated on a designed entity?
  ```check
  Then every designed `attribute` must carry its requirement's business type and values
  And every designed `rule` must carry its requirement's name, and be evaluated on a designed entity
  ```
- `design-realizes` [application-design · check] Does every `realizes` point to an existing requirement file, or an existing page-set anchor for a page, and every rule an operation `enforces` to a designed rule?
  ```check
  Then every `realizes` must point to an existing requirement
  ```
- `design-labels-states` [application-design · check] Does each entity's `label` realize the requirement's Display label, and its `states` the requirement's states and transitions?
  ```check
  Then every `entity` must realize its `display-label` as its `label`
  And every `entity` must realize its states and transitions as its `states`
  ```
- `design-use-cases` [application-design · check] Do each use case's `actors` and `operations` match the use case's actors and invoked operations, and is the Authorization the one they derive (`mde verify`, Use cases row)?
  ```check
  Then every designed `use-case` must have the actors and invoked operations of its requirement
  And the `authorization` must be the one the use cases derive
  ```
- `design-pages` [ui-design · check] Is every page of the page set designed in exactly one capability, with roles, fields, and actions that exist (roles in the requirements, fields on its entity, actions as `Entity.operation`), and does every operation a use case changes data with appear as an action of one of its pages, so its actors can carry it out?
  ```check
  Then every `page` of the page set must be designed in exactly one capability
  And every designed `page` must name only existing roles, fields, and actions
  And every operation a designed `use-case` changes data with must be an action of one of its pages
  ```
- `design-storage` [persistence-design · check] With a database: does the database have exactly the tables, columns, types, nullability, keys, and foreign keys the designs state (`mde verify`, Schema row)?
  ```check
  Given the application has a database
  Then every designed `entity` must agree with the database
  ```

## Audit

- Is the compiled meaning faithful to the requirements: descriptions, rule statements and messages, use case goals and steps saying what the requirements say, not reworded into something else; each rule's condition (or `code`) what its statement means; a `why` only where a choice needs a reason, and each operation's `failures` and `enforces` the ways it really fails?
