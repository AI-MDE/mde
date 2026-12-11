---
type: concept-type
title: Capability Design
description: The complete, concrete design of one capability, in JSON: its entities as stored, their operations, its use cases, and its pages, each linked to the requirement it realizes.
icon: ⚙️
---

# Capability Design

A Capability Design is the **complete, concrete design** of one [Capability](../../requirements/model/capability.md), in JSON: its entities as they are stored, their operations as they are carried out, its use cases as they run, and its pages as they are built. It is what the code is written from and what verification reads: everything a check needs about the design is here, so no check has to read prose or code. Its rules and checks are in the [application-design](../../../targets/design/application-design.md), [persistence-design](../../../targets/design/persistence-design.md), and [UI design](../../../targets/design/ui-design.md) Targets. Its shape is [capability-design.schema.json](capability-design.schema.json).

**Complete and concrete.** Every entity, attribute, relationship, operation, use case, and page of the capability is in it, with its realization stated even where it follows the conventions and the catalog's defaults: a column whose name follows the convention is still written. That is what lets verification compare the design with the requirements on one side and with the database and the application on the other.

**The application's model.** The capability designs, with the catalog and the Authorization, are the only source the running application reads for its model: the MDE runtime and `/meta` load them and nothing else. So the design carries what the application shows and enforces, not only how it is built: titles and descriptions, business types and their values, each rule's wording with its condition, each use case's goal and steps, each dashboard's measures.

**Compiled in, never edited by hand.** Each element names the requirement it realizes (`realizes`), and its meaning is compiled from that requirement when the design is generated: the requirement is where it is written and agreed, the design is where it is read. A requirement's change reaches the application by regenerating its design, never by editing the design to match. The checks prove the two agree. The design adds how: storage names and types, keys, operation inputs and failures, which rule is enforced where and how it is evaluated, which page shows what.

## Location

One file per capability: `specs/design/capabilities/<capability>/design.json`. An entity's design is in the design of its home capability. The application-wide design stays in the [Design Catalog](design-catalog.md) (`specs/design/catalog.json`) and the [Authorization](authorization.md) (`specs/design/authorization.json`).

## Structure

```json
{
  "type": "capability-design",
  "capability": "project-assignments",
  "realizes": "specs/requirements/capabilities/project-assignments/overview.md",
  "entities": {
    "ProjectAssignment": {
      "realizes": "specs/requirements/capabilities/project-assignments/project/project-assignment.md",
      "title": "Project assignment",
      "plural": "Project assignments",
      "description": "An employee's commitment to a project, for a period and a share of their time.",
      "storage": { "table": "project_assignments" },
      "attributes": {
        "id": { "title": "Id", "businessType": "uuid", "column": "id", "type": "uuid", "nullable": false, "key": "primary" },
        "responsibility": { "title": "Responsibility", "description": "What the employee does on the project.", "businessType": "string", "column": "responsibility", "type": "text", "nullable": false },
        "startDate": { "title": "Start date", "businessType": "date", "column": "start_date", "type": "date", "nullable": false },
        "allocationPercent": { "title": "Allocation", "description": "Share of the employee's time, in percent.", "businessType": "decimal", "column": "allocation_percent", "type": "numeric(5,2)", "nullable": false, "check": "allocation_percent > 0 AND allocation_percent <= 100" },
        "status": { "title": "Status", "businessType": "enum", "values": ["Planned", "Active", "Ended"], "column": "status", "type": "text", "nullable": false, "default": "Planned" }
      },
      "relationships": {
        "project": { "title": "Project", "column": "project_id", "references": "Project", "nullable": false, "onDelete": "restrict", "index": true },
        "employee": { "title": "Employee", "column": "employee_id", "references": "Employee", "nullable": false, "onDelete": "restrict", "index": true }
      },
      "label": ["responsibility"],
      "states": null,
      "features": { "unique": { "columns": [["project_id", "employee_id", "start_date"]] } },
      "operations": {
        "create": {
          "title": "Assign",
          "inputs": ["project", "employee", "responsibility", "startDate", "endDate", "allocationPercent"],
          "outputs": "record",
          "locks": { "entities": ["Employee"] },
          "enforces": [
            { "rule": "assignment-commitment", "where": "service", "refusal": { "status": 422, "code": "business-rule" } },
            { "rule": "assignment-interval", "where": "service", "refusal": { "status": 422, "code": "business-rule" } }
          ],
          "failures": [
            { "when": "the project or employee does not exist", "status": 404, "code": "not-found" },
            { "when": "the same assignment already exists", "status": 409, "code": "duplicate" }
          ],
          "why": "The employee is locked so two concurrent assignments cannot both pass the 100% total."
        }
      }
    }
  },
  "rules": {
    "assignment-commitment": {
      "realizes": "specs/requirements/rules/assignment-commitment.md",
      "title": "Assignment commitment",
      "text": "An employee's active assignments may not total more than 100% at any time.",
      "entity": "ProjectAssignment",
      "kind": "code",
      "message": "The employee would be committed to more than 100%."
    },
    "assignment-interval": {
      "realizes": "specs/requirements/capabilities/project-assignments/project/project-assignment.md",
      "title": "Assignment interval",
      "text": "An ended assignment must have an end date.",
      "entity": "ProjectAssignment",
      "kind": "constraint",
      "when": { "status": "Ended" },
      "forbid": { "endDate": "absent" },
      "message": "An ended assignment needs an end date."
    }
  },
  "useCases": {
    "assign-employee-to-project": {
      "realizes": "specs/requirements/capabilities/project-assignments/use-cases/assign-employee-to-project.md",
      "title": "Assign an employee to a project",
      "goal": "Commit an employee to a project for a period and a share of their time.",
      "steps": [
        "The coordinator opens the project and chooses Assign.",
        "The coordinator picks the employee and enters the responsibility, dates, and allocation.",
        "The application checks the employee's total commitment and records the assignment."
      ],
      "alternatives": ["The employee would be over 100%: the assignment is refused, with the reason."],
      "actors": ["projectCoordinator"],
      "operations": ["Project.read", "Employee.read", "ProjectAssignment.read", "ProjectAssignment.create"],
      "pages": ["assign"]
    }
  },
  "pages": {
    "assign": {
      "realizes": "specs/design/page-set.md#assign",
      "title": "Assign to project",
      "route": "/projects/:id/assign",
      "kind": "wizard",
      "entity": "ProjectAssignment",
      "useCase": "assign-employee-to-project",
      "roles": ["projectCoordinator"],
      "fields": ["project", "employee", "responsibility", "startDate", "endDate", "allocationPercent"],
      "actions": ["ProjectAssignment.create"],
      "links": ["project"]
    }
  }
}
```

### Entities

- **realizes**: the entity's requirement file.
- **title**, **plural**, **description**: how the application names it, in the singular and the plural, and what it is, compiled from the requirement (its title and Purpose). `plural` is optional; the application adds an "s" without it.
- **storage**: `table`, always.
- **attributes**: one entry per attribute the requirement declares, by its name:
  - its meaning, compiled from the requirement's row: `title` (the label a user sees), `description` (when the row has one), `businessType` (the requirement's Type: `uuid`, `string`, `text`, `number`, `integer`, `decimal`, `boolean`, `date`, `datetime`, or `enum`), and for an `enum` its `values`, in order, and, when the requirement names its codes (`enum(Adpt = Adopted)`), its `valueNames` (`{ "Adpt": "Adopted" }`: each key one of the `values`; the name is what every page shows, the code what is stored and sent);
  - its storage: `column`, `type` (the database type), `nullable`, and where they apply `key` (`primary`), `default`, `check`.

  Every attribute of the requirement is here, and no other: a column no attribute gives (a version, an audit column a Feature adds) is in `extra`.
- **extra**: columns no attribute gives, each with its `type` and the Feature that adds it (`{ "version": { "type": "integer", "feature": "optimistic-concurrency" } }`).
- **relationships**: one entry per to-one relationship the entity holds, by the relationship's name in the requirement: `title` and `description` (optional, from the requirement's row), `column`, `references` (the entity), `nullable`, `onDelete` (`restrict`, `cascade`, `set-null`, as the requirement's cascade says), `index`, and `kind`: the requirement's Kind, from the Relationships row of the entity it references. `composition` says this record belongs to that one and has no life of its own: it is listed and edited inside its parent's profile page, and deleting the parent deletes it (`onDelete: cascade`). `association` (the default when absent) and `reference` link two records that each have their own life.
- **label**: the attributes that label a record in lists, lookups, and references, realizing the requirement's Display label.
- **states**: `null` when the entity has no lifecycle; otherwise `{ "attribute": "status", "values": [...], "initial": "...", "transitions": [{ "from": "...", "to": "...", "operation": "..." }] }`, realizing the requirement's states and transitions. **One transition per state it leaves**: a requirement's `Planned, Active → Ended: End` is two transitions, from `Planned` and from `Active`, each with the operation `end`; `"from": "Planned, Active"` would be a state of that name, never reached, and the runtime refuses it.
- **features**: the optional Features and model properties the entity applies (`unique`, `index`, `check`), each with its options, as before; the catalog's defaults are listed in the catalog, not repeated.
- **operations**: one entry per operation the requirement declares, by its name in camelCase (`create`, `update`, `assignSkill`), as in `Entity.operation` references:
  - `title`, `description`: optional, how the application names the action (`Assign`) where the operation's name will not do;
  - `inputs`: the attributes and relationships it takes; `outputs`: `record`, `list`, or `none`;
  - `writes`, `calls`: what it writes besides its own record, and the operations it calls;
  - `locks`, `delegates`, and the other verbs of the design vocabulary (`sets`, `records`, `decision`, `default`, `internal`), in the vocabulary's own form: `"locks": { "entities": ["Employee"] }`;
  - `enforces`: each business rule the operation must respect, by its id in `rules`, `where` it is enforced (`database`, `service`, or both), and the `refusal` the caller gets;
  - `failures`: each other way this operation fails, `when` (a short phrase), with its `status` and `code` from the [standard errors](../../../optional-features/behavior/standard-errors.md). Only its own: the ways every operation fails (no one signed in, 401; the role not granted, 403; the record it addresses not found, 404; invalid input, 400; a stale version where the entity applies optimistic concurrency, 409) are stated once, by the standard errors and the architecture, and never listed per operation. An operation with no failure of its own has no `failures`;
  - `why`: one line, only where a choice needs a reason;
  - `features`: the optional Features it applies, each with its options, as before.

### Rules

One entry per [Business Rule](../../requirements/behavior/business-rule.md) of the capability, by the rule's id: the rules of its entities' `## Rules`, and a rule of its own file in the capability of the entity it is evaluated on (its `entity`). Each rule is designed once in the application.

- **realizes**: the rule's file, or the entity file whose `## Rules` holds it.
- **title**, **text**: the rule's name and its statement, compiled from the requirement.
- **entity**: the entity whose records it is evaluated on.
- **kind** and what it takes, as the runtime evaluates it:
  - `precondition`: `when`, which must hold for an operation that enforces it to go ahead;
  - `constraint`: `forbid`, and optionally `when`. On every change, when `when` holds (always, without one), no condition of `forbid` may;
  - `unique`: `attributes`. On every change, no two records have the same values of them (a set with a blank value is not compared);
  - `code`: a rule no condition can say (a total across records, a call to another system). Its `method` names the [Entity Class](entity-class.md) function that decides, for the operations that enforce it. Without a `method`, it is carried out by the application's own code and not by the runtime; `text` and `message` are still here.

  A condition maps attributes to either a value the attribute must equal, or a named condition:
  - `present`, `absent` and `filled` (present and not only spaces) may be written alone;
  - `equals`, `notEquals`, `in`, `notIn` take a `value` (`{ "condition": "in", "value": ["Active", "Planned"] }`);
  - `less`, `atMost`, `greater`, `atLeast` compare with a `value`, or with another attribute of the record (`field`). The rule that an optional end date may not precede the start date is `"forbid": { "endDate": { "condition": "less", "field": "startDate" } }`. A comparison holds only when both sides are present, and numbers compare as numbers, dates and text as text.

  Write the condition when one can say the rule; `code` is for what none can.
- **message**: what the user is told when the rule refuses.

The operations that must respect a rule name it in their `enforces`, with the refusal: a broken rule is refused with that status and code, naming the rule (`rule`). A constraint or uniqueness rule holds on every change; an operation that names it gives the refusal for its own changes, and any other change is refused 422 `business-rule` (409 `duplicate` for uniqueness). An operation may enforce a rule evaluated on another entity: a `code` rule's function is told which entity's operation is running.

### Events

One entry per [Business Event](../../requirements/behavior/business-event.md) the capability produces, by its id (its file name), unique in the application: what happened, never who reacts. Recorded by the runtime in the transaction that produced it, into its outbox ([architecture](../../../architecture/overview.md#10-business-events-are-recorded)).

- **realizes**, **title** (the fact, in the past tense: "Assignment Made"), **means**: compiled from the requirement.
- **subject**: the entity it is about; its record is the occurrence's subject.
- **on**: what produces it: an entity's operation (`ProjectAssignment.create`, a transition, a custom operation), or a use case (`use-case:<id>`), when its transaction commits.
- **when**: whether it happened, a condition on the subject record as written (as a rule's): an Employee update is *Employee Left* only `{ "endDate": { "condition": "present" } }`. **changed**, on an update: only when one of these attributes changed.
- **raisedBy**: `detected` (the default) or `code`, when the operation's method raises it, by name (`ctx.events.record`), because it depends on what the code decided. Code raises only what is declared here, from the operation `on` names.
- **facts**: the attributes it carries (a reference carries its id and its label); only these, never the whole record, and never a secret.
- **version**: the contract's version: a fact removed or changed in meaning is a new version. **source**: `external` for an event another system reports.

### Subscriptions

What happens next: one entry per reaction the capability has to an event, its own or another capability's, by a stable id (its delivery state is kept by it). The producer never changes when a reaction is added.

- **on**: the events, by id. **when**: whether this reaction applies, a condition on the occurrence's facts (not whether the event happened: that is the event's `when`).
- **do**: exactly one action: `handler` (a method of the application's `Application`, `(occurrence, subscription)`), `webhook` (a name; its URL and secret in `.env`, `EVENT_WEBHOOK_<NAME>_URL` and `_SECRET`), and, as the runtime realizes them, `notify`, `process`, `case`.
- **from**: `now` (the default: occurrences from when it is first seen) or `start` (every occurrence recorded). **active**: `false` pauses it; its occurrences wait.

Delivery is after commit, at least once (a consumer is idempotent by the occurrence's id), in order per subject, retried with a backoff, and dead after the last attempt, never undoing the fact.

### Use cases

One entry per use case of the capability, by its file name: `realizes`, `title`, `goal`, `steps` (the main flow, one sentence each), `alternatives` (optional, one sentence each), all compiled from the use case; `actors` (role ids), `operations` (`Entity.operation`, the ones the use case invokes), `pages` (the pages that carry it out). The [Authorization](authorization.md) is derived from these.

### Processes

One entry per executable workflow of the capability, by the workflow's file name: `realizes` (the workflow's path), `title`, `version` (the version deployed; a changed process is the next one, and a deployed version never changes), and `file`, the BPMN process beside the design (`processes/<key>.bpmn`). The process realizes the [workflow](../../requirements/behavior/workflow.md) element for element: a person's step a user task (its candidate group a declared role), the system's a service task naming an operation (`implementation="<Entity>.<operation>"`), a wait a message catch, a deadline a timer, an outcome an end event. It is started, advanced and woken by the capability's subscriptions (`do: { process }`).

**Workflow is OWF's** (bpmnServer4): the BPMN is its definition, and OWF runs it, owning its instances and the tasks it manages. The MDE runtime serves the definitions at `/meta/workflow` and does not execute them (MDE `specs/design/framework/runtime-schemas.md`). This section is the one built on the `bpmn-process-mode` branch, unchanged.

### Pages

**On the MDE runtime, pages are not here** (Method 0.7.1). They are the application's **UI definition**: `specs/design/ui.json` (navigation, style) and one file per page in `specs/design/pages/<page id>.json`, valid against the runtime schema `@omnibuilder/runtime/schemas/ui.schema.json` and served together at `/meta/ui` (MDE `specs/design/framework/runtime-schemas.md`). A profile page per main entity needs no file unless it overrides the conventions (`entity`, `profile`); a dashboard (its `measures`) and a page of the application's own are each a page's file (`page`). This section stays `{}`. A capability design that still has pages is read: its dashboards are merged into the UI definition. What follows describes a page as a full-stack build designs it.

One entry per page of the [page set](../README.md) (`specs/design/page-set.md`) that belongs to the capability, by its anchor in `page-set.md`: `realizes` (the page-set entry), `title`, `description` (optional), `route`, `kind` (`dashboard`, `list`, `detail`, `form`, `wizard`), `entity` or `useCase`, `roles`, `fields` (attributes and relationships shown or entered, by name), `actions` (`Entity.operation`), `links` (other pages, by anchor). A dashboard has its `measures`, each compiled from the role success factor or page-set entry it shows: `title`, `entity`, `aggregate` (`count`, `sum`, `avg`, `min`, `max`), `attribute` (for all but `count`), and optionally `where` (a condition, as a rule's) and `by` (an attribute to group by). A page that spans capabilities (the home dashboard) is in the capability of its main entity, or in the first capability when it has none.

### Roles

The roles are the application's, not a capability's: their `title` and `description` are in the [Authorization](authorization.md), compiled from the [Roles](../../requirements/model/role.md).

## Relationships

- It realizes the [Entities](../../requirements/model/entity.md), [Business Rules](../../requirements/behavior/business-rule.md), [Use Cases](../../requirements/behavior/use-case.md), and pages of one [Capability](../../requirements/model/capability.md), with their meaning compiled in.
- The MDE runtime loads it, with the catalog and the Authorization, as the application's model; it reads no requirement.
- With the [Design Catalog](design-catalog.md), it is the [Data Model](data-model.md): the storage is read from it, not derived again.
- The [Authorization](authorization.md) is derived from its use cases.
- It replaces the [Entity Design](entity-design.md) Markdown: an operation's realization, and the reason for a choice, are in its `operations`.
