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

The design is the complete, concrete description of the application that the code is written from, verification reads, and the running application loads as its model: one [Capability Design](../../metamodel/design/model/capability-design.md) per capability, in JSON, with every entity as stored, every rule as evaluated, every operation as carried out, every use case, and every page, each linked to the requirement it realizes and carrying the meaning compiled from it. Nothing a check or the runtime needs about the application is left in prose, in the code, or to a convention applied in the reader's head.

## Applicability

Applies to every application with a design: each capability of the requirements has a `specs/design/capabilities/<capability>/design.json`, valid against [capability-design.schema.json](../../metamodel/design/model/capability-design.schema.json).

## Impact on application-design

- **Complete and concrete.** Each capability has one `design.json`, valid against [the schema](../../metamodel/design/model/capability-design.schema.json), holding every entity, attribute, relationship, operation, business rule, use case and page its requirements declare, and nothing they do not, each as it is realized: storage names, types and keys; an operation's inputs, outputs, what it writes, calls and locks, the rules it enforces (`where`, `refusal`), and only its own `failures` (status and code; never those every operation has: signed out, not granted, not found, invalid input, stale version); each rule's condition as evaluated, or `code` when no condition can say it; a use case's actors, operations and pages. What follows a convention is still written: the design is read, not derived again.
- **Meaning compiled in.** The design is the only source the running application reads for its model, so it carries, from the requirements, each entity's title and description, each attribute's title, business type and values, each rule's name, statement and message, each use case's title, goal and steps, each page's title and a dashboard's measures, and each role's title and description (in the Authorization). Each element's `realizes` is the path of the requirement it comes from (a page's, its page-set anchor); a `why` only where a choice needs one.
- **Compiled, never edited by hand.** When a requirement changes, its design changes in the same piece of work, before the code; better wording is a change to the requirement; the design never follows code that went its own way. Entity Design Markdown files, where an application still has them, move into the `operations` and are deleted.
- **Events.** Each Business Event of the capability is in its `events` (subject, producer, `when`, facts, version), and each reaction in the reacting capability's `subscriptions`, never in the event; an event the code raises is declared `raisedBy: code` on its operation.
- **Concepts a Feature contributes** (`work-items`, `comments`): each is an entity of the capability that applies the Feature, as its *Concepts* and *Constraints* define it, with `realizes` the capability's overview, `provider` `{ "feature", "version", "options" }`, its storage named apart (`wi_work_item`), a `target` attribute stored as `target_kind`, `target_entity`, `target_meta`, `target_id`, `target_anchor`, `target_title`, its events in `events`, and the application's `### Extends` additions in the same entity; compiled again when the Feature changes ([Feature](../../metamodel/shared/feature.md#a-feature-that-contributes-concepts)).
- **The Authorization** follows the use cases' `actors` and `operations`; `mde authorization` derives it.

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
- `design-contributed` [application-design · check] Is every concept a capability's Features contribute designed in it as the Feature defines it (its attributes, operations and events; `provider` naming the Feature at the Method's version), with nothing added that neither the Feature nor the capability's `### Extends` declares, and no contributed entity a capability does not apply?
  ```check
  Then every concept a capability's Features contribute must be designed in it, as the Feature defines it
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

- Is the compiled meaning faithful to the requirements: descriptions, rule statements and messages, use case goals and steps saying what the requirements say, not reworded into something else; each rule's condition (or `code`) what its statement means; a `why` only where a choice needs a reason, and each operation's `failures` and `enforces` the ways it really fails, its `failures` only its own, none of the standard ones every operation has?
