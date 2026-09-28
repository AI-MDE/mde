# MDEX Runtime Architecture

## Purpose

The MDEX Runtime turns application knowledge into an executable application.

> **The Runtime interprets and enforces the Schema. Persistence remains replaceable beneath it.**

The Runtime consumes the Schema and Meta-Model defined by MDEX Method, but it does not own their definitions.

Enforcement without ownership means the Runtime can find a Schema invalid, contradictory, or unsupported without owning the process that authored it. The Runtime validates what it can before execution and refuses an affected execution when it cannot safely interpret the applicable Schema; it does not guess at intent or silently weaken a constraint. The failure is reported through the Runtime's error/diagnostic boundary. A proposed correction may then be raised through the Workbench review process, but reporting a failure does not itself change Schema or create an approved proposal.

## Responsibilities

The Runtime is responsible for:

- loading and querying Schema
- querying the Meta-Model where needed to interpret Schema
- resolving Entities and Operations
- authorization
- validation and Business Rules
- state transitions
- Use Case / Process execution
- feature participation
- transaction coordination
- application APIs and resolved UI definitions
- persistence through a replaceable Repository
- custom application classes where generic behavior is insufficient

## Core execution model

```text
              Schema
                |
                v
               App   <-- optional custom code
          +-----+-----+
          |           |
        Entity      Process
          |           |
          +-----+-----+
                |
           Repository
                |
        +-------+-------+
        |               |
     Memory           RDBMS
              (Data)
```

`App` is the runtime entry point and owns the execution context. `Entity` provides generic and custom behavior for one Entity. `Process` coordinates one or more declared Entity operations. All application execution ultimately goes through these runtime semantics rather than directly to persistence. A Process owns the transaction boundary for its coordinated interaction; Entity operations execute within that boundary and do not independently commit it. A single-operation request uses the default Process boundary. Repository implements the transaction primitives but does not decide the application boundary.

Schema and custom code are not peer inputs. Schema is authoritative and drives what App resolves and how; custom code is a bounded, optional extension that App invokes only where Schema says generic interpretation is insufficient (see "Custom code"). Custom code never supplies its own Schema-independent definition of an Entity or Operation. Data is not a third input to App: instance state is reached only through Repository, beneath the runtime semantics, which is why every read and mutation is subject to those semantics rather than arriving alongside them.

## App, Entity, and Process

### App
App owns the execution environment: Schema, Repository, features, services, authorization, Entity resolution, and Process resolution.

### Entity
Entity owns semantic execution for an Entity: reads, mutations, operations, validation, rules, state transitions, authorization, feature hooks, and optional custom behavior.

A requested Entity may resolve to the generic Entity implementation or an application-specific subclass.

### Process
Process coordinates one or more operations within one Repository transaction. It begins the transaction, invokes each operation with the shared execution context, and commits once the coordinated work succeeds. An operation failure causes the Process to roll back the transaction. Entity operations return control to Process without independently committing. A single-operation request follows the same boundary:

```text
begin -> getEntity -> execute operation -> return to Process -> commit
                           |
                         failure -> Process rolls back
```

**Use Case and Process are not the same kind of thing.** A Use Case is authored application knowledge — an M2 Schema artifact with an actor, goal, preconditions, and declarative steps that invoke declared Entity operations. A Process is the Runtime's execution-time construct that carries a transaction boundary and coordinates those invocations. The relationship is one-directional:

```text
Use Case (authored knowledge)  --executes as-->  Process
single operation request       --executes as-->  default Process
custom Process (code)          --extends-------->  Process
```

Every executable Use Case executes as a Process; not every Process originates in a Use Case. The default Process wrapping a single operation was never authored as knowledge, and a custom Process is code.

The current execution scope is a bounded application interaction whose state changes fit within one Repository transaction. Executable Use Cases and custom Processes share that scope. Human waits, coordination across transactions or external systems, and compensation for external effects require additional execution semantics and are outside the current scope. Broader business use cases may still be documented as knowledge; the Runtime must refuse execution when their required semantics are unsupported.

This distinction determines which side of the interpretation/extension boundary a given orchestration sits on. Multi-step orchestration that *can* be declared belongs in a Use Case and is interpreted — it is not a reason to write a custom Process. A custom Process is the escape hatch for coordination whose control flow cannot be adequately declared, and like all custom code it is subordinate to Schema rather than an alternative place to put business behavior.

## Operation pipeline

Each Entity mutation follows a governed pipeline within its enclosing Process transaction:

```text
Resolve operation
      |
Authorize request      (identity, role, operation)
      |
Validate input
      |
Load required data
      |
Authorize instance     (ownership, state, relationship)
      |
Evaluate operation preconditions
      |
Execute generic/custom operation
      |
Transactional feature hooks
      |
Validate resulting state and invariants
      |
Return to Process      (continue orchestration or commit)
```

Any failure returns to Process for rollback. Feature changes to business state are included in resulting-state validation; later changes must also pass the applicable validation before commit. Business rules remain owned by the Entity or operation that declares them, while Process coordinates their execution.

Authorization is one concern decided at two points, because the two decisions need different information. Request authorization asks whether this identity may invoke this operation at all, and is decidable from Schema and identity alone. Instance authorization asks whether it may do so to *this* instance in *its current state* — ownership, relationship, and state-sensitive constraints — which is undecidable before the data is loaded. Both are Runtime-enforced and both must pass; App resolves and applies the request-level decision, Entity applies the instance-level one. A Schema that expresses only role-based access uses the first point and leaves the second with nothing to check.

### Reads

Reads also flow through Runtime semantics rather than bypassing Entity/App, but they are not mutations with stages omitted. A read follows:

```text
Resolve read
      |
Authorize request
      |
Load matching data
      |
Apply instance and value access policies
      |
Resolve presentation   (labels, references, derived values)
      |
Read feature hooks
      |
Return authorized result
```

Instance authorization on a collection read filters results to the caller's permitted view; a single-instance read that fails instance authorization is refused. This boundary applies to the entire response, including fields, counts, aggregates, pagination, reference labels, and derived values. Collection summaries and pagination must reflect the authorized collection. Presentation resolution and read hooks must preserve the applicable access policies, including policies for any additional data they consult or expose.

Reads do not run mutation preconditions or resulting-state validation. They do apply declared semantics relevant to the read, including calculations, eligibility determinations, and reference labels. Existing state may be inspected without requiring the reader to repair it; any requested assessment of that state is an explicit semantic operation.

## Business Rules

Business Rules are application knowledge enforced by the Runtime. Their primary representation is the business rule itself; deterministic code may implement rules that cannot be interpreted directly.

Rules may define operation preconditions, invariants of resulting state, calculations, or eligibility. Their declared role determines when they apply: preconditions are checked before a mutation, resulting-state invariants after all changes within the operation, and calculations or eligibility rules when the relevant operation or read requires them. A rule's meaning is owned by its declaring Entity or operation and is preserved when a Process invokes it.

Rule implementations access application data through Runtime context, not direct SQL or database APIs. This keeps rules independent of persistence technology.

A deterministic-code rule implementation must be traceable to the rule it implements through a reference in the rule's Schema entry. The reference establishes declared association and supports review; it does not by itself prove that the code conforms to the rule. That correspondence requires suitable verification, such as scenarios, tests, or review. Unreferenced behavior is not a declared implementation of a Business Rule.

## Features

Features are reusable design capabilities that participate in Runtime execution, for example auditing, state management, validation, ownership, or history.

Features are cross-cutting by nature: a feature modifies pipeline behavior across many Entities rather than belonging to one. Features participate only at Runtime-defined hook points and cannot introduce Schema concepts outside the Meta-Model. The hook vocabulary and ordering are part of the Runtime contract, not an application-defined sequencing mechanism; changing or extending them is a Runtime architecture change that must preserve the operation pipeline's invariants. Features cannot depend on or sequence one another unless the Runtime explicitly defines such an ordering. This keeps features within the governed pipeline rather than making them an alternative application architecture.

Transactional feature hooks participate in the enclosing Process transaction. Their Repository writes, including audit and history records, commit or roll back with that transaction. A hook may reject the operation; any business state it changes must pass the applicable validation before commit. Rollback requires writes to use the same transaction context; access through Repository alone does not establish that guarantee.

Handling a committed outcome is a separate phase after Process has successfully committed. External notifications or events belong in this phase. A failure to deliver them cannot roll back committed application state, and executing after commit does not by itself guarantee delivery. Durable delivery and coordination with external systems require additional capabilities beyond the current transaction model.

Read hooks preserve the caller's authorized view and do not mutate business state. Any recording of read activity needs an explicit persistence boundary; it cannot assume participation in a mutation transaction.

## Repository

Repository is persistence only. Its responsibility is to read and write persisted state and provide transaction primitives. Runtime semantics decide when a transaction begins, commits, or rolls back. Repository adapters may enforce storage-level constraints, but those constraints do not replace Schema-level authorization, rules, or state validation.

Conceptually:

```text
get / find / list / create / update / delete / transaction
```

Repository does not own authorization, rules, state transitions, feature semantics, custom operations, or application orchestration.

The same Runtime semantics should work with an in-memory Repository or an RDBMS Repository.

## Authentication and authorization

Authentication establishes identity and may be supplied as a supporting service.

Authorization is part of application execution semantics, not a gateway concern layered in front of the Runtime. It is decided at two points in execution — request-level by App, instance-level by Entity — as described in the operation pipeline. An API or UI may reflect those decisions, but it does not make them.

## APIs

The application API is an interface to Runtime execution, not a separate semantic layer. Generic CRUD and semantic operations route into the same App/Entity/Process pipeline.

Schema and Meta-Model access are also exposed to consumers such as WP without transferring ownership of those definitions to WP.

## Executing draft Schema

The Runtime executes the Schema it is given and does not decide whether that Schema is approved. Workbench prototyping relies on this: it runs an author's working draft so a change can be experienced before approval (see the Workbench Architecture).

Two obligations follow. The Runtime must accept a Schema state as an explicit execution input rather than assuming a single authoritative Schema, so a draft session and an approved session are distinguishable rather than implicitly the same application. And instance data written under a draft Schema must be separable from approved-state data, because a draft may define Entities, operations, or states that the approved Schema does not — mixing them would produce instance data that no approved Schema can interpret.

Executing a draft grants it no standing. The Runtime reports the same diagnostics and refuses the same unsupported semantics as it would for approved Schema; a draft that executed successfully is still a draft.

## Custom code

Generic interpretation is the default. Application-specific TypeScript classes, whether hand-written, generated, or AI-assisted, extend behavior that cannot be represented adequately by Schema and reusable Runtime capabilities. Schema remains authoritative, and the relationship between a custom implementation and its declared behavior must be explicit and verifiable.

A custom operation fills the execution stage of the Entity pipeline. The Runtime retains authorization, input validation, precondition evaluation, feature participation, and resulting-state validation around that invocation. A custom Process coordinates declared Entity operations within the same Process transaction boundary; it preserves their individual pipelines and leaves their business rules with their owners. Rule implementations remain associated with their declared Business Rules as described above.

Custom implementations are trusted application code. The extension contract defines the Runtime context and capabilities supplied to them, but the invocation structure alone cannot prevent ambient access or external side effects. Repository rollback covers only writes participating in its transaction. These limits also apply to generated code, whose association with Schema requires verification.

Schema validity and Runtime support are distinct: an artifact may be well-formed yet require semantics the Runtime cannot execute through interpretation or a declared extension. The Runtime must refuse the affected execution and report that limitation.

## Architectural boundary

Runtime owns **execution**. Method owns **definition and guidance**. WP owns the **Workbench experience**. Repository owns **persistence**.

> **Schema describes the application; Runtime executes it; Repository persists its state.**
