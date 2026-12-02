# Architecture

The stack, the architecture proposed for this application, and the Targets in scope, confirmed by the user before anything is built on them. A step of the [Guided](../guided.md) Strategy.

**Targets:** [architecture](../../targets/design/architecture.md).

## Propose

Read the requirements, the Goal, the [MDE application contract](../../architecture/overview.md), and the [stacks](../../stacks/README.md) MDE supports. Then propose, in `specs/architecture/overview.md`, as the contract's *The proposal* says: the stack (the user's choice, or one you recommend and say why), the structure in the stack's idiom, the decisions this application needs with their reasons and the alternatives turned down, where the shared implementations live, how each item of the contract is met, the Targets in scope (the stack's, less what the application does not use), and the architecture diagram. Record decisions made for this application, never a restatement of the contract or of general practice.

## Confirm

**The user confirms the architecture and the stack** before the skeleton is built on them: a proposal is not a decision until they do. [`mde go`](../../commands/go.md) waits for it, as for the Strategy. A consequential choice (a persistence technology, a public API shape, a framework the rest depends on) is never made silently, and never replaced silently later.

Then bring the Goal in step: propose its Targets, those in scope that the Goal's scope keeps, and record them once the user agrees, in [`work/targets.json`](../../metamodel/work/progress/targets.md) (each Target taken, `{ "*": {} }`; each left out, `leftOut` with the reason) and in `work/goal.md`'s *Targets* section. Do the same whenever the architecture changes later.

The architecture is audited with the first capability built on it, where each decision can be judged against working code ([Verifying and auditing](../guided.md#verifying-and-auditing)).
