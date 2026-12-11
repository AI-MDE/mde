---
type: concept-type
title: Entity Class
description: Code the application writes for what the design cannot say: a business rule too complex for a condition, and a custom operation (neither CRUD nor a transition). The design names them; the runtime calls them.
icon: 🧬
---

# Entity Class

Most business rules fit in the [Capability Design](capability-design.md) as a condition ("the end date must not be before the start date"), and the runtime enforces them with no code. Some do not: "an employee's assignments may not add up to more than 100% on any day" needs to go through records and add them up. For those, the application writes a function, and an Entity Class is the file that holds an entity's functions. A `code` rule names the function that decides it (`method`), and the runtime calls it whenever an operation enforces the rule. Everything else about the rule is still in the design: its statement, the entity it is evaluated on, its message, and the refusal each operation gives it.

The design's **custom operations** are the Entity Class's too: an operation that is neither create, read, update, delete nor one of the entity's transitions (`approve`, `assignSkill`, `recalculate`) has no default, so the AI generates it in the entity's Entity Class, as a method of the same name ([Custom operations](#custom-operations)).

An Entity Class is code, so it is kept small: one function per rule, deciding and nothing else, and one method per custom operation. A rule's function does not change records; an operation's method changes them only through the operations it runs. Neither repeats a condition the design could have said.

## Location

The application's own code for the runtime is one module, `app/backend/app.ts` (or `.js`). The runtime loads it with the model and takes each entity's Entity Class from its `entityClasses` export, by the entity's name as designed. Each Entity Class is kept in its own file beside it, `app/backend/<Entity>.ts`. A rule naming a function its entity's Entity Class does not export, or an `entityClasses` entry for an entity the design does not have, is a problem in the model, and the model does not load.

```ts
// app/backend/app.ts: the application's code for the MDE runtime
import * as ProjectAssignment from "./ProjectAssignment.ts";
export const entityClasses = { ProjectAssignment };
```

The module may instead export the application itself, a class extending the runtime's `Application`, when the application needs more than its Entity Classes: a component of its own or replaced (an authorizer with a decision the grants cannot say, a notifier), something to do once it has started, or a hook on every transaction:

```ts
// app/backend/app.ts
import { Application, GrantAuthorizer } from "@omnibuilder/runtime";
import { Employee } from "./Employee.ts";

export class HRPrototype extends Application {
  entityClasses = { Employee };
  configure(c) { c.provide("authorizer", async (c) => new HRAuthorizer((await c.get("model")).entities)); }
  async afterCommit(data, ctx) { /* after every committed transaction */ }
}
if (import.meta.main) Application.main(HRPrototype);
```

The App Runner runs that class (`npm start`, `mdex-app start`), as `node app/backend/app.ts` (`npm run dev`) does; a module that exports only `entityClasses` runs as a plain Application. A replaced component extends the runtime's, adding to it (an authorizer decides after the grants, never instead of them).

An application from before `app/backend/app.ts` may keep an Entity Class per file, `app/classes/<Entity>.ts`, which the runtime still loads.

## Structure

Each function the design names is exported by that name:

```ts
// app/backend/ProjectAssignment.ts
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

## Custom operations

For each operation of an entity's design that is neither CRUD nor a transition, the AI generates a method of the operation's name in the entity's Entity Class, a class extending the runtime's `EntityClass`:

```ts
// app/backend/Employee.ts
import { EntityClass } from "@omnibuilder/runtime";

export class Employee extends EntityClass {
  /** Employee.assignSkill: gives the employee a skill, at a level (design: inputs skill, level). */
  async assignSkill(record, ctx) {
    if (!ctx.input.skill) this.refuse("Choose the skill to assign.");
    await ctx.tx.run("EmployeeSkill", "create", { data: { employee: record.id, skill: ctx.input.skill, level: ctx.input.level } });
    return ctx.tx.run("Employee", "update", { id: record.id, data: { lastReviewedAt: new Date().toISOString() } });
  }
}
```

- **Called by** `POST /api/<Entity>/<operation>` with the record's `id` and the operation's inputs in the body (or by a use case's step). `record` is the stored record the `id` names, or none for an operation that makes records rather than changing one; `ctx.input` holds the inputs; `ctx.principal` is who is calling.
- **Before it runs,** the runtime authorizes the operation by its own name (`authorization.json`) and checks the rules its design enforces, on the record as it is.
- **It changes records only through `ctx.tx.run(entity, operation, args)`**, never by writing them: each change is then authorized, checked and audited as that operation, and all of them are one transaction, so a refused step undoes the whole operation. It reads through `ctx.tx.records` and `ctx.tx.get`.
- **It returns** what the operation's `outputs` say: the record, a list, or nothing.
- **It refuses** with `this.refuse(message)`; anything else it throws is a fault.
- **Required:** a custom operation whose method the Entity Class does not have, or whose entity has no Entity Class, is a problem in the model, and the model does not load. `entityClasses` in `app/backend/app.ts` gives the class (`export const entityClasses = { Employee }`).

## Relationships

- Its functions are named by the `code` rules of the [Capability Design](capability-design.md), on its entity, and its methods by the entity's custom operations.
- It is the application's code on the [MDE runtime](../../../stacks/mde-runtime.yaml). On a stack with its own backend, the same rule and operation are carried out in the backend's code (the custom operation as a service method), and the Entity Class is not needed.
