# Architecture review: does MDE need to prescribe an architecture?

The architecture half of the [Method modernization review](method-modernization-review.md), made by Claude Opus 5.5 on 2026-11-13. The user asked:

- Do we really need the architecture the Method prescribes?
- Or should the model review it, come up with its own, and get the same treatment as the rest of the Method?

Nothing in the Method has been changed; this is for review. The proposed replacement is in [architecture-contract-draft.md](architecture-contract-draft.md).

## The answer, short

The Method should stop prescribing **an architecture** and prescribe an **MDE application contract** instead:

- The contract is the handful of things every application must have so that MDE's tools, its Workbench, its audits and the user can work with it.
- The model proposes the rest of the architecture for the application in front of it, idiomatic for the stack. The user confirms it, as today, and the audit judges the code against what the model wrote.

The evidence is that, left alone, the model chose a better architecture than the one the Method led it to.

## What the Method prescribes today

About 5,700 words of architecture guidance, plus the stack presets and the architecture Features:

| Source | Words | What it is |
|---|---|---|
| `architecture/overview.md` (`mdex-application`, the only architecture) | 812 | Capability slices that each own their layers; the dependency direction; one request context (correlation id, principal, transaction) |
| `architecture/domain-and-access.md` | 1,015 | Transactions owned by services; concurrency; one identity context; authentication (the `@omnibuilder/auth` details); one access enforcer; the dev bypass |
| `architecture/ui.md` | 1,437 | Generic UI advice, then the **UI conventions** (pages generated from ABEs, use cases and roles) and the **page vocabulary** (patterns, Canvas, Panel, actions) |
| `architecture/business-events.md` | 598 | One shared recorder, an immutable journal, the outbox |
| `architecture/persistence.md` | 462 | A repository per capability; keys, migrations, seeds |
| `architecture/testing.md`, `governance.md`, `validation.md` | 918 | Test layers, governance dimensions, the validation report |
| `architecture/api.md`, `deployment.md`, `observability-and-identity.md` | 459 | Contracts, status codes, config and secrets, logging |
| `stacks/*.yaml` (6 presets) | — | Language, framework, database, auth, Targets |
| Architecture Features (8) | ~2,800 | Resolve the preset into Specs, the content, the two required diagrams, conformance, request context, identity, the access enforcer, cross-cutting concerns |

The Architecture stage asks the model to read the preset and resolve it into `specs/architecture/`: layers, dependency direction, constraints, technology choices and Targets in scope, with an architecture diagram and an interaction diagram, every leaf section audited as a decision. In other words, the model is told the architecture, then asked to write it back out.

## The evidence: two builds of the same HR application

Both builds use .NET 10, PostgreSQL and the same requirements, and they are about the same size (about 7,000 lines of hand-written source each).

### `samples/hr-dot-net` (through the Method)

The architecture spec is 1,187 words plus a 1,231-word technology page. Following the Method's guidance (capability slices, every Feature implemented once, a generic path for every entity, the model compiled from the design), the model built:

- **A generic pipeline.** `RecordService<T>` and `Repository<T>`: authorize, validate, run the rules, keep the lifecycle, write, then publish.
- **A model generated from the design JSON.** A 336-line `generate-model.mjs` writes 1,130 lines of `*.g.cs`.
- **Marker comments.** `// MDE: <entity>.<op>` at every route, service and repository.
- **Rules outside the domain.** Each capability passes its rules to the pipeline as `check` and `then` lambdas.
- **Untyped bodies.** `JsonObject` request bodies, until 0.3.163 added `typed-boundaries`.

In effect it is a small MDE runtime, rewritten in C# inside the application. That is what the guidance points to: "a generic path serves every entity", "every Feature implemented once", the model declared from the design. It is code a .NET developer would not recognize as idiomatic, and code the Method then had to add lint Checks against (0.3.161–0.3.163).

### `samples/hr-dot-net2` (one prompt, no architecture given)

The model chose Clean Architecture:

- **The layers:**
  - `Domain`: entities and rules, with no framework dependency.
  - `Application`: use-case services, DTOs, permissions and dashboard calculations.
  - `Infrastructure`: EF Core, mappings, migrations, seed.
  - `Api` and `Web`: two presentation layers over the same services.
- **Rules where they belong:** on the entities (`AssignmentCommitment`, `WorkItem.Assign`, `AssignmentRequest`).
- **Database safeguards for the same invariants, as defense in depth:**
  - check constraints
  - a partial unique index for "single responsible"
  - triggers for the commitment ceiling and immutable comments
  - a composite foreign key for client-project matching
- **Concurrency:** PostgreSQL `xmin` for optimistic concurrency, and `SELECT … FOR UPDATE` for concurrent confirmations.
- **API conventions:** ProblemDetails errors, and OpenAPI produced from the types.
- **A README table** mapping each requirement to its domain code and its database safeguard.

**Where hr-dot-net2 is better.** On the dimensions an architect judges (idiom, where the rules live, enforcing invariants, readability for a developer who doesn't know MDE), it is the better architecture, and it got there without being told any of the Method's architecture.

**Where hr-dot-net2 fails MDE.** It has:

- no base path
- no start contract or `/__mde/health`
- no `.env` contract
- no `@omnibuilder/auth`-style login modes
- no MDE runtime scripts

It used Razor Pages rather than the React the stack names, and it was never put through `mde verify` or an audit. So the Workbench can't start it, proxy it, log in to it or test it.

Those failures are exactly the **contract**, not the architecture: it is what the Method must keep telling the model, because no model can guess it.

## Findings

### 1. Generic architecture advice is obsolete

Most of the guidance is sound general architecture that a current model applies unprompted:

- layering and dependency direction
- thin routes
- services owning transactions
- repositories owning queries
- one access enforcer at the server boundary
- validation at the boundaries
- business-rule errors distinct from infrastructure errors
- consistent status codes
- versioned migrations
- keys and constraints at the strongest layer
- config and secrets kept out of code
- structured logging
- operational logs distinct from business audit

hr-dot-net2 shows the model doing all of it, and more (the database safeguards), unasked. As instructions these are paid for on every step for no gain. As **audit questions** they are still useful, and the audit keeps them.

Three of the files aren't architecture at all:

- `governance.md` and `validation.md` restate verification and the audit report, which `commands/verify.md`, `commands/audit.md` and the Architecture Audit concept already own.
- `testing.md` restates the Testing Target.

### 2. The one prescribed architecture obstructs

There is one architecture, `mdex-application`, and with "every Feature once", "a generic path for every entity" and "the model from the design" it steers the model toward re-implementing the MDE runtime inside every application. The steering is subtle; it comes from the combination, not from any single sentence. The changelog of 0.3.161–0.3.163 is a series of corrections to its symptoms:

- "the Specs are not a runtime input"
- "never a second MDE runtime"
- typed boundaries
- rules in the domain

A better fix is to stop prescribing the shape and let the model use the stack's own architecture idiom:

- Clean Architecture on .NET
- Loco's MVC with SeaORM entities on Rust
- modules and providers on NestJS

The capability-slice rule is a symptom of the same problem. It is right for some stacks and wrong for others. What MDE actually needs is weaker: **every capability's code can be found** (a folder, a namespace or a module named for it), so that the Workbench, the audit and a reviewer can follow a requirement into the code.

### 3. Resolving a preset into Specs is ceremony

Today the Architecture stage has the model read a preset and its guidance, then write them back out as the application's architecture.

**Why it's ceremony.** The result restates the Method rather than recording decisions, so the audit then judges a restatement. The "decisions" an audit can judge are the ones made for **this** application:

- how assignment capacity is serialized
- which invariants the database enforces
- where row scope is computed
- what is synchronous and what is an event

**What the stage should produce instead.** A short proposal:

- the stack, with anything the preset leaves open
- the structure, in the stack's idiom
- the five to ten decisions this application needs, each with its reason and the alternative turned down
- where the shared implementations live
- how it meets the MDE contract

The user confirms it. The audit judges it **against the first capability built on it**, where a decision can be seen working or not, instead of as a document.

### 4. The two required diagrams, in every Strategy

The architecture diagram is worth keeping: the Workbench shows it, and it is how a person takes in the system. The **interaction diagram**, required in every Strategy with a scenario for each boundary, is mostly a restatement of the layering, and current models produce it on request when someone needs it. Make it optional.

### 5. What is MDE's own, and must stay

Some of the architecture guidance is not general advice. It is MDE's product, and the model can't supply it:

- **The runtime contract:** base path, start and health, `.env`, scripts, seed shape. Today this is in Features, not in `architecture/`, but it is the contract's core.
- **Identity:**
  - On Node, `@omnibuilder/auth` and its modes.
  - On every stack:
    - the dev login picker and the bypass modes the Workbench and tests use;
    - the people who log in are the records that apply User Account;
    - the Authorization derived from the use cases and enforced at the server.
- **The request context fields the logs carry** (`correlationId`, `principalId`), because the Workbench and the Evidence read the logs.
- **The error body**, with the rule's id, because the tests and Evidence read it.
- **Business events:** an accepted event is recorded in an immutable journal in the same transaction as the change. Business Events are an MDE requirements concept, and the journal is how they are proven. The *mechanism* (one recorder, an outbox table, a log) is the model's choice. The *guarantee* is the contract.
- **The UI conventions and page vocabulary** in `ui.md`: pages generated from ABEs, use cases and roles; the page patterns; Canvas and Panel. These are MDE's design method, not architecture, and they belong in the UI design Target. They are the one part of `ui.md` worth keeping, and they should move out of `architecture/`.

## Disposition

| Item | Action |
|---|---|
| `architecture/overview.md` | **Replace** with the MDE application contract; the layering advice goes to the audit as questions |
| `architecture/domain-and-access.md` | **Split**: identity, authorization and the dev login go to the contract; `@omnibuilder/auth` detail to the Node stacks; transactions and concurrency are dropped (the model's own judgment, audited) |
| `architecture/ui.md` | **Move** the UI conventions and page vocabulary to the UI design Target; drop the generic UI advice (it is in the Web UI Features already) |
| `architecture/business-events.md` | **Shorten** to the guarantee (recorded, immutable, atomic with the change, delivery separate) in the contract; the recorder and outbox mechanics become an example |
| `architecture/persistence.md` | **Drop**: seed and runnable setup are in the contract; the rest is generic |
| `architecture/api.md`, `deployment.md`, `observability-and-identity.md` | **Drop**: the error body and log fields are in the contract; the rest is generic |
| `architecture/testing.md`, `governance.md`, `validation.md` | **Drop**: duplicates of the Testing Target, verify and audit |
| `stacks/*.yaml` | **Keep, as what MDE supports on each stack**: language, framework, database, the auth package, templates when they exist, the Features a package realizes, the Targets. The architecture within the stack is the model's |
| Feature `architecture-resolve-selections-into-specs` | **Rework**: propose and confirm, in place of resolve a preset |
| Feature `architecture-content` | **Rework**: decisions for this application, each with its reason and the alternative turned down; never a restatement of the Method |
| Feature `architecture-diagrams` | **Trim**: the architecture diagram required, the interaction diagram optional |
| Features `conformance`, `architecture-conformance` | **Keep**: the audit judges code against the decisions the model wrote |
| Features `context-propagation`, `user-identity`, `shared-access-enforcer`, `cross-cutting-concerns` | **Checklist** (as in the modernization review): one line each, with the log fields and identity contract kept |

The `architecture/` folder goes from about 5,700 words of guidance to a contract of about 1,000 words, and the model writes the application's architecture itself.

## How the Architecture stage would work

1. The model reads the requirements, the Goal, the [MDE application contract](architecture-contract-draft.md) and the supported stacks.
2. It proposes the architecture: the stack (or the user's choice), the structure in the stack's idiom, the decisions this application needs (each with its reason and the alternative turned down), where the shared implementations live, and how each item of the contract is met.
3. The user confirms it. As today, nothing is built before that.
4. The first capability is built on it, then audited: the architecture decisions are judged against that working code, alongside the capability. A decision that does not hold up is changed once, before the other capabilities copy it.

## Risks

- **Variety across applications.** Two MDE applications on the same stack may be structured differently.
  - That is only a problem if a tool depends on the structure. The contract is the list of what tools may depend on.
  - Anything else a tool needs is added to the contract explicitly, not prescribed through an architecture.
- **A worse proposal.** A model may propose a poor architecture. *Mitigation:* the user confirms it, and the audit judges it against working code early.
  - The benchmark in the modernization review (step 1) covers architecture too: compare the audit's verdict on the model's own architecture with one following `mdex-application`.
- **The MDE runtime.** A prototype on the runtime has no application architecture to choose. Nothing changes for it.
- **Applications already built** on `mdex-application` keep their resolved Specs: the Method's Specs govern only new decisions. Nothing needs migrating.

## Decisions for the user

1. Replace the prescribed architecture with an MDE application contract, and let the model propose the architecture?
2. Reduce "capability slices" to "each capability's code can be found"?
3. Move the UI conventions and page vocabulary from `architecture/ui.md` to the UI design Target?
4. Make the interaction diagram optional?
5. Is anything in the draft contract missing that a tool or the Workbench depends on? This is the one list that must be complete.
