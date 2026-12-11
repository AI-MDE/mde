---
type: feature
kind: build
id: business-requirements-entity
title: Entity
origin: mde
impacts:
  - business-requirements
---

# Entity

## Purpose

The "Entity" rules of the business-requirements Target that no other Feature supplies.

## Impact on business-requirements

- Preserve meaningful relationship labels, roles, cardinalities, temporal meaning, and ownership: each relationship is a row of the Relationships table with its Role, Cardinality, Kind, and Cascade ([Entity](../../metamodel/requirements/model/entity.md)), never a bare link. Use business identifiers when the business uses them; do not fabricate identifiers to suit a database design.
- Every entity has a **Display label** ([Entity](../../metamodel/requirements/model/entity.md)): the attribute or attributes people recognize a record by, in lists, lookups, and related records. It is the business-facing identity, never the technical id; a code or number only when people really know the record by it. When an entity has no attribute people would recognize it by, the model is missing one (a name, a title); add it rather than label the record by its id.
- **Every entity has a business name and a plural** in its front matter, `name` and `plural` (`Settlement decision`, `Settlement decisions`), in the business's words, beside its identifier, `title` (`SettlementDecision`). They are the labels people see on every page, menu and button; the runtime shows them as written and derives none. Each operation's business name is its bold name in Operations.
- **Every attribute has a business name.** The attributes table's Name column says what people call it, in their words (`Full name`, `Start date`, `Hours per week`), never the identifier respelled with spaces when the business says it otherwise. It is the label people see everywhere; the runtime shows it as written and derives none.
- **Nothing invented.** Every entity, attribute, and rule traces to what the user gave (the brief, the inputs, their answers) or to the industry pattern chosen for the domain. **What the brief names traces to it, with what its words plainly need:** "assignment of employees to client projects" names an employee, a client, a project and the assignment between them, each with the attributes and states its meaning needs (an assignment's project, employee and dates), so they are written in, from the industry pattern when one is available, else from the plain business meaning of the brief's words. A detail beyond that, one that only seems likely (an identifier code such as an employee number, a field such applications usually have, a policy no word names), isn't written in: record a [Question](../../metamodel/work/progress/questions.md) proposing it, with the reason, and leave it out until the user says yes; that default is *not added*.
- **A short brief is never a reason to stop.** Write the smallest model the brief's words need (its entities, the roles that act on them, the use cases that reach its outcomes, their rules and diagrams), and ask about the rest. A Question about what the brief names (which roles, which steps of a review) takes as its default the plain reading you propose, so the requirements are written and the user corrects them; *not added* is the default only for what goes beyond the brief. Requirements with no entity, role or use case are never the result of a Goal: if the brief names nothing at all, ask the user what the application is for.
- Review durable objects that are referenced repeatedly for entities that are missing.
- Operations are explicit: the applicable Create, Read, Update, and Delete, stating when one is prohibited, then domain operations such as Submit or Approve, each saying what it requires and its lifecycle effect. Its inputs and realization are design, in its capability's [Capability Design](../../metamodel/design/model/capability-design.md); who may run it is derived from the use cases that invoke it ([Authorization](../../metamodel/design/model/authorization.md)). The entity spec holds neither, so the requirements stay the business meaning only. Operations remain subject to rules, authorization, and lifecycle constraints. An internal or system operation needs no user-facing use case, but its trigger and verification must still be explicit.
- Use cases invoke entity operations; they do not duplicate entity rules. Storage mapping belongs in Design (the design catalog's naming convention and the capability design's overrides); declaring an entity does not implement it.

## Verify

- `entity-model` [business-requirements · check] Does every entity have a business name and plural in its front matter, an attributes table with types of the Method, a business Name for every attribute, and a key, a Display label naming its attributes (not the bare id), its relationships as the table (Related, Role, Cardinality, Kind, Cascade) with valid values linking real entities, transitions only between its declared states, and an enum attribute holding those states spelled exactly as the States are, case included (`mde verify`, Entity model row)?
  ```check
  Given the application has requirements
  Then every `entity` must have typed attributes, each with a business name, a key, a `display-label` naming its attributes, its relationships as the table, and its states held by an enum attribute
  ```
- `operations-used` [business-requirements · check] Is every operation that changes something invoked by some use case (`mde verify`, Operations used row)?
  ```check
  Given the application has requirements
  Then every `operation` that changes something must be invoked by some `use-case`
  ```

## Audit

- **Entity:** Are required entities and relationships present and semantically complete? Is every entity's `name` and `plural`, every operation's bold name, and every attribute's Name what the business calls it (not the identifier with spaces)? Does every entity declare a Display label naming the attributes people recognize a record by, never the technical id, and a code only when people really know the record by it? Are scoped operations explicit, including prohibited behavior and domain operations? Does every operation a role needs have a use case that invokes it with that role as actor, without invented roles? Is the spec free of design (no Authorization table, Design Semantics, or Storage View)? Does every entity, attribute, and rule trace to the user's brief, inputs or answers, or the chosen industry pattern, with anything else proposed as a Question rather than written in? Do operations, rules, and access refer to concepts that are actually declared?
