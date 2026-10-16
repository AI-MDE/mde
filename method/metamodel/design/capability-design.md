---
type: concept-type
title: Capability Design
description: The complete, concrete design of one capability, in JSON: its entities as stored, their operations, its use cases, and its pages, each linked to the requirement it realizes.
icon: 🛠️
---

# Capability Design

A Capability Design is the **complete, concrete design** of one [Capability](../requirements/capability.md), in JSON: its entities as they are stored, their operations as they are carried out, its use cases as they run, and its pages as they are built. It is what the code is written from and what verification reads: everything a check needs about the design is here, so no check has to read prose or code. Its rules and checks are in the [application-design](../../targets/design/application-design.md), [persistence-design](../../targets/design/persistence-design.md), and [UI design](../../targets/design/ui-design.md) Targets. Its shape is [capability-design.schema.json](capability-design.schema.json).

**Complete and concrete.** Every entity, attribute, relationship, operation, use case, and page of the capability is in it, with its realization stated even where it follows the conventions and the catalog's defaults: a column whose name follows the convention is still written. That is what lets verification compare the design with the requirements on one side and with the database and the application on the other.

**Realizes, never redefines.** Each element names the requirement it realizes (`realizes`). Business meaning stays in the requirements and is not copied: no descriptions, no business rule wording, no reasons a requirement already gives. The design adds how: storage names and types, keys, operation inputs and failures, which rule is enforced where, which page shows what.

## Location

One file per capability: `specs/design/capabilities/<capability>/design.json`. An entity's design is in the design of the capability its ABE belongs to. The application-wide design stays in the [Design Catalog](design-catalog.md) (`specs/design/catalog.json`) and the [Authorization](authorization.md) (`specs/design/authorization.json`).

## Structure

```json
{
  "type": "capability-design",
  "capability": "project-assignments",
  "realizes": "specs/requirements/capabilities/project-assignments/overview.md",
  "entities": {
    "ProjectAssignment": {
      "realizes": "specs/requirements/capabilities/project-assignments/project/project-assignment.md",
      "storage": { "table": "project_assignments" },
      "attributes": {
        "id": { "column": "id", "type": "uuid", "nullable": false, "key": "primary" },
        "responsibility": { "column": "responsibility", "type": "text", "nullable": false },
        "startDate": { "column": "start_date", "type": "date", "nullable": false },
        "allocationPercent": { "column": "allocation_percent", "type": "numeric(5,2)", "nullable": false, "check": "allocation_percent > 0 AND allocation_percent <= 100" }
      },
      "relationships": {
        "project": { "column": "project_id", "references": "Project", "nullable": false, "onDelete": "restrict", "index": true },
        "employee": { "column": "employee_id", "references": "Employee", "nullable": false, "onDelete": "restrict", "index": true }
      },
      "label": ["responsibility"],
      "states": null,
      "features": { "unique": { "columns": [["project_id", "employee_id", "start_date"]] } },
      "operations": {
        "create": {
          "inputs": ["project", "employee", "responsibility", "startDate", "endDate", "allocationPercent"],
          "outputs": "record",
          "locks": { "entities": ["Employee"] },
          "enforces": [
            { "rule": "specs/requirements/rules/assignment-commitment.md", "where": "service", "refusal": { "status": 422, "code": "business-rule" } }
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
  "useCases": {
    "assign-employee-to-project": {
      "realizes": "specs/requirements/capabilities/project-assignments/use-cases/assign-employee-to-project.md",
      "actors": ["projectCoordinator"],
      "operations": ["Project.read", "Employee.read", "ProjectAssignment.read", "ProjectAssignment.create"],
      "pages": ["assign"]
    }
  },
  "pages": {
    "assign": {
      "realizes": "specs/design/page-set.md#assign",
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
- **storage**: `table`, always.
- **attributes**: one entry per attribute the requirement declares, by its name: `column`, `type` (the database type), `nullable`, and where they apply `key` (`primary`), `default`, `check`. Every attribute of the requirement is here, and no other: a column no attribute gives (a version, an audit column a Feature adds) is in `extra`.
- **extra**: columns no attribute gives, each with its `type` and the Feature that adds it (`{ "version": { "type": "integer", "feature": "optimistic-concurrency" } }`).
- **relationships**: one entry per to-one relationship the entity holds, by the relationship's name in the requirement: `column`, `references` (the entity), `nullable`, `onDelete` (`restrict`, `cascade`, `set-null`, as the requirement's cascade says), `index`.
- **label**: the attributes that label a record in lists, lookups, and references, realizing the requirement's Display label.
- **states**: `null` when the entity has no lifecycle; otherwise `{ "attribute": "status", "values": [...], "initial": "...", "transitions": [{ "from": "...", "to": "...", "operation": "..." }] }`, realizing the requirement's states and transitions.
- **features**: the optional Features and model properties the entity applies (`unique`, `index`, `check`), each with its options, as before; the catalog's defaults are listed in the catalog, not repeated.
- **operations**: one entry per operation the requirement declares, by its name in camelCase (`create`, `update`, `assignSkill`), as in `Entity.operation` references:
  - `inputs`: the attributes and relationships it takes; `outputs`: `record`, `list`, or `none`;
  - `writes`, `calls`: what it writes besides its own record, and the operations it calls;
  - `locks`, `delegates`, and the other verbs of the design vocabulary (`sets`, `records`, `decision`, `default`, `internal`), in the vocabulary's own form: `"locks": { "entities": ["Employee"] }`;
  - `enforces`: each business rule the operation must respect, by the rule's file, `where` it is enforced (`database`, `service`, or both), and the `refusal` the caller gets;
  - `failures`: each other way it fails, `when` (a short phrase), with its `status` and `code` from the standard errors;
  - `why`: one line, only where a choice needs a reason;
  - `features`: the optional Features it applies, each with its options, as before.

### Use cases

One entry per use case of the capability, by its file name: `realizes`, `actors` (role ids), `operations` (`Entity.operation`, the ones the use case invokes), `pages` (the pages that carry it out). The [Authorization](authorization.md) is derived from these.

### Pages

One entry per page of the [page set](README.md) (`specs/design/page-set.md`) that belongs to the capability, by its anchor in `page-set.md`: `realizes` (the page-set entry), `route`, `kind` (`dashboard`, `list`, `detail`, `form`, `wizard`), `entity` or `useCase`, `roles`, `fields` (attributes and relationships shown or entered, by name), `actions` (`Entity.operation`), `links` (other pages, by anchor). A page that spans capabilities (the home dashboard) is in the capability of its main entity, or in the first capability when it has none.

## Relationships

- It realizes the [Entities](../requirements/entity.md), [Use Cases](../requirements/use-case.md), and pages of one [Capability](../requirements/capability.md).
- With the [Design Catalog](design-catalog.md), it is the [Data Model](data-model.md): the storage is read from it, not derived again.
- The [Authorization](authorization.md) is derived from its use cases.
- It replaces the [Entity Design](entity-design.md) Markdown: an operation's realization, and the reason for a choice, are in its `operations`.
