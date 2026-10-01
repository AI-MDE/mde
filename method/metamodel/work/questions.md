---
type: concept-type
title: Questions
description: Open questions about the work, with the user's answers and the defaults assumed until they answer.
icon: ❓
---

# Questions

Questions record what is not yet known or decided and needs the user's input. They live in Work, in one file: `work/current/questions.md`. They are not Specs and are not scattered across notes or other files.

Specs record what is known. Questions record what is still open. Once a question is answered, the resulting knowledge moves to the owning Spec and the entry is marked resolved.

## Format

Group questions under topic headings. Each question has the question, an answer slot the user fills in, and the default the AI will assume if the user does not answer.

```markdown
## Leave management

**Q:** Which leave types are in scope?
**Answer:**
**Default:** Annual, sick, maternity, paternity, other.
```

- A question is **open** while its `**Answer:**` is blank.
- A question is **answered** once content follows `**Answer:**`.
- `**Default:**` states the assumption that will be used if the question stays open, so work can continue and the assumption stays visible.

## Use

- Add a question when work depends on information the user has not given. Do not invent the missing business policy; ask, and state the default.
- Keep open questions visible. Do not silently resolve them or delete them.
- When the user answers, or asks to proceed (see [Go](../../commands/go.md)), persist the resulting knowledge in the owning Spec, then move the entry under a `## Resolved` heading with the outcome.
- Whether open questions block further work is decided by the selected Strategy, not by this definition.

Before claiming requirements are complete, review material ambiguity in actors, entity boundaries, cardinality, quantities, lifecycle, exceptions, concurrency, and scope, and make sure no unresolved policy has silently become implementation behavior. Carry unresolved questions forward when current work is archived.
