# Activities and Strategy

MDE does not impose one universal workflow. The AI chooses appropriate engineering Activities from the Goal and current state, guided by the Strategy selected in Work.

Read [Goals, Work, and Strategies](goals-and-strategies.md), then follow the [Method bootstrap](../method/bootstrap.md). The Strategy ([Prototype](../method/strategy/prototype.md), [Guided](../method/strategy/guided.md), or [Controlled](../method/strategy/controlled.md)) lives in Method; Work links the chosen one.

Method [commands](../method/commands) express user intent, such as `/start`, `/build`, `/verify`, `/review`, and `/release`. They are AI-facing intents, distinct from the executable CLI commands `mde init` and `mde workbench`.
