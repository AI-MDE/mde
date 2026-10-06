---
type: concept-type
title: Test Vocabulary
description: The application's test step phrases: each defined once, implemented once, and reused by every scenario.
icon: 🧪
---

# Test Vocabulary

The Test Vocabulary is the language the application's test scenarios are written in: a short list of generic step phrases, each with what it does and the one step implementation that runs it, for every entity. Scenarios are data in this language (Gherkin, with tables); only the vocabulary has code. Like the [Design Catalog](design-catalog.md), the AI writes it as it tests the application, adding a phrase only when no existing one can say what a scenario needs. Its rules and checks are in the [testing](../../targets/app/testing.md) Target.

## Location

One file, `specs/design/test-vocabulary.json`.

## Structure

```json
{
  "type": "test-vocabulary",
  "steps": {
    "records.exist": {
      "keyword": "Given",
      "pattern": "these {Entity} exist:",
      "means": "Creates the records of the table, one per row, resolving a reference to another record by its display label.",
      "table": "the records: a column per attribute",
      "implementedBy": "app/tests/steps/records.ts"
    },
    "operation.run": {
      "keyword": "When",
      "pattern": "{role} {who} {operation}s {Entity} {label}",
      "means": "Runs the entity operation through the API as that principal.",
      "implementedBy": "app/tests/steps/operations.ts"
    },
    "rejected": {
      "keyword": "Then",
      "pattern": "it is rejected with {code}",
      "means": "The last operation was refused with this error code.",
      "implementedBy": "app/tests/steps/outcomes.ts"
    }
  }
}
```

- **A step's id** is short and dotted by family.
- **keyword** is the Gherkin keyword it is written with (`Given`, `When`, `Then`); `And` and `But` continue the previous one.
- **pattern** is the phrase, with `{placeholders}`: `{Entity}` an entity's name as its spec titles it, `{operation}` an operation's name, `{role}` a role's id, and `{who}`, `{label}`, `{state}`, `{code}` quoted values. Records are named by their display labels, never by ids.
- **means** is one sentence: what the step does.
- **table** says what the step's data table holds, when it takes one.
- **implementedBy** is the one step implementation, shared by every entity.

## Relationships

- Scenarios in the App area's `.feature` files are written in its phrases, tagged with the [Use Cases](../requirements/use-case.md), entity operations, and guard rules they prove.
- Its steps run the entities' operations, as the [Authorization](authorization.md) allows each role.
- It is the test-side counterpart of the [Design Catalog](design-catalog.md).
