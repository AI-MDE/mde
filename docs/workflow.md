# Stages and Strategy

Work moves through a default sequence of stages (Requirements, Architecture, Design, App skeleton and tooling, Backend, Frontend, Testing, Docs), taking those the Goal needs. The selected Strategy decides how strictly, and when, each stage is verified; moving to the next stage is the user's decision.

Read [Goals, Work, and Strategies](goals-and-strategies.md) for the flow, then follow the [Method bootstrap](../method/bootstrap.md). The Strategy ([Prototype](../method/strategy/prototype.md), [Guided](../method/strategy/guided.md), or [Controlled](../method/strategy/controlled.md)) lives in Method; Work links the chosen one.

Method [commands](../method/commands) express user intent, `/proceed` (start, continue, or move to the next stage), `/verify`, `/review`, and `/release`. They are AI-facing intents, distinct from the executable CLI commands `mde init` and `mde workbench`.
