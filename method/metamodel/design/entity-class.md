---
type: concept-type
title: Entity Class
description: Code the application writes for a business rule too complex for a condition in the design: the design names the function, and the runtime calls it to decide whether a change is allowed.
icon: 🧩
---

# Entity Class

Most business rules fit in the [Capability Design](capability-design.md) as a condition ("the end date must not be before the start date"), and the runtime enforces them with no code. Some do not: "an employee's assignments may not add up to more than 100% on any day" needs to go through records and add them up. For those, the application writes a function, and an Entity Class is the file that holds an entity's functions. A `code` rule names the function that decides it (`method`), and the runtime calls it whenever an operation enforces the rule. Everything else about the rule is still in the design: its statement, the entity it is evaluated on, its message, and the refusal each operation gives it.

An Entity Class is code, so it is kept small: one function per rule, deciding and nothing else. It does not change records, and it does not repeat a condition the design could have said.

## Location

`app/classes/<Entity>.ts` (or `.js`), by the entity's name as designed (`app/classes/ProjectAssignment.ts`). The runtime loads it with the model. A rule naming a function its entity's Entity Class does not export is a problem in the model, and the model does not load.

## Structure

Each function the design names is exported by that name:

```ts
// app/classes/ProjectAssignment.ts
export async function withinCapacity(record, input, context) {
  const others = (await context.records("ProjectAssignment")).filter((a) => a.assigns === record.assigns && a.id !== record.id);
  // ... decide
  return { passed: total <= 100, message: `This would commit the employee to ${total}% on ${day}.` };
}
```

- `record`: the record as it would be written (for an operation of another entity, that entity's record);
- `input`: what the caller sent;
- `context`:
  - `entity` and `operation`: the operation that is running, which may be another entity's (an employee's new dates must not strand their assignments);
  - `current`: the stored record, on an update;
  - `records(entity)`: an entity's records;
  - `get(entity, id)`: one record.
- It returns `true` or `{ passed: true }` when the rule holds. Otherwise it returns `false`, which refuses with the rule's `message`, or `{ passed: false, message }`, which refuses with its own message. It may be `async`.

The refusal is the one the operation's design gives the rule, naming it.

## Relationships

- Its functions are named by the `code` rules of the [Capability Design](capability-design.md), on its entity.
- It is the application's code on the [MDE runtime](../../stacks/mde-runtime.yaml). On a stack with its own backend, the same rule is carried out in the backend's code, and the Entity Class is not needed.
