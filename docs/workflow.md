# Activities and Strategy

MDE does not impose one universal workflow. The AI chooses appropriate engineering Activities from the Goal and current state, guided by the Strategy selected in Work.

Read [Goals, Work, and Strategies](goals-and-strategies.md), then follow the [Method bootstrap](../method/bootstrap.md). Reusable Strategies live in [Method's Strategy catalog](../method/defaults/strategies/); Work references the selected definition.

Method [commands](../method/commands/) express user intent, such as `/start`, `/build`, `/verify`, `/review`, and `/release`. They are AI-facing intents, distinct from the executable CLI commands `mde init` and `mde workbench`.
