# Capabilities

Building the application one capability at a time: the skeleton first, then each capability of the Goal designed, built and tested together, as one piece. A step of the [Guided](../guided.md) Strategy.

**Targets:** [application design](../../targets/design/application-design.md), [API design](../../targets/design/api-design.md), [UI design](../../targets/design/ui-design.md), [persistence design](../../targets/design/persistence-design.md), [dev setup](../../targets/app/dev-setup.md), [run app](../../targets/app/run-app.md), [API](../../targets/app/api.md), [persistence](../../targets/app/persistence.md), [server](../../targets/app/server.md), [integration](../../targets/app/integration.md), [web UI](../../targets/app/web-ui.md), [testing](../../targets/app/testing.md), [evidence](../../targets/app/evidence.md): those in scope whose *Applies when* matches the piece.

## The skeleton

**On the MDE runtime, the skeleton is the starter, and `mde prepare` readies it** ([the `mdex` Target](../../targets/app/mdex.md)): run `mde prepare` once the architecture is confirmed and the first capability's design is complete, and again when the stack or the design's persistence, logins or roles change. It installs, writes `.env`, checks persistence and the port, runs the framework's smoke test and a dry run of the application, and records *Prepared* in Status. Don't do any of that yourself. On another stack, the skeleton is built as below.

Before the first capability, the application's runnable shell on the confirmed architecture and stack: its layout, its scripts, its configuration, and its database, meeting the [MDE application contract](../../architecture/overview.md) (items 3–5). It runs from a fresh clone: `mde:install`, `mde:start` (the database created when missing, migrated, seeded, every tier started), `mde:health`; `mde:build` and `mde:test` are declared so `mde verify` can run them. Run it yourself, and fix what fails.

## Each capability

In an order where what a capability depends on comes first:

1. **The shared implementations it needs first.** Each Feature the capability applies that the stack does not provide is built once, where the architecture says, and proven on its implementation before an entity relies on it ([Engineering for reuse](../../features/server/engineering-for-reuse.md)). Only what this capability needs; a later capability brings its own.
2. **Its design**, as its Targets say ([Capability Design](../../metamodel/design/model/capability-design.md)), from its requirements. Missing business policy is a [Question](../guided.md#questions), never a design choice.
3. **Its tests from the Specs, then its code.** The behavior scenarios come from the requirements, never from the code: each use case's flow, alternatives and outcomes; each business rule where it holds and where it is refused; each rule unit-tested on the domain type that holds it, at its boundaries. Then the server and the pages that make them pass. The pages are generated from the requirements by the [UI conventions](../../architecture/ui.md#ui-conventions-the-pages-are-generated-not-designed); each action performs a declared operation.
4. **Done when proven**: its [testing baseline](../../targets/app/testing.md#baseline) passes, through the API and in the browser, and `mde verify --current` passes on it.

The first capability is audited before the next is begun ([Verifying and auditing](../guided.md#verifying-and-auditing)).

When a material decision would otherwise be made implicitly in code, surface it to the user. When a page or a use case changes, the user guide sections that describe it change with it.
