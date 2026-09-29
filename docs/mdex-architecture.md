# MDEX Overview

> Background reference from earlier MDE/MDEX work. Historical paths and workflow terminology may differ from the current product. See the [documentation index](README.md) for current guidance.

## In a nutshell

> **MDEX is a method-driven, knowledge-based application framework that enables people and AI to define applications as structured knowledge, work with that knowledge through a dynamic Workbench, and execute it through a generic Runtime.**

The central principle is:

> **AI manages knowledge. The MDEX Runtime executes knowledge.**

MDEX is not primarily a source-code generator. Application knowledge remains durable and executable. Code is used where needed as an extension mechanism.

## The four architectural views

MDEX is described by four primary architecture documents:

1. **MDEX Overview** — what the product is and how its major parts fit together.
2. **Runtime Architecture** — how application knowledge becomes an executing application.
3. **Workbench Architecture** — how people and AI explore, modify, review, approve, verify, and experience knowledge.
4. **Method Architecture** — how knowledge is structured and how AI-guided work is conducted and verified.

## Product structure

```text
                         MDEX
                           |
          +----------------+----------------+
          |                |                |
        Method         Workbench          Runtime
          |                |                |
   defines & guides    works with         executes
      knowledge         knowledge          knowledge
          |                |                |
          +----------------+----------------+
                           |
                    Knowledge Base
```

### Method

The Method defines the language and working discipline of MDEX. It includes the Meta-Model, workflow, AI guidance, strategies/defaults, commands, and verification.

The Method guides rather than imposes a rigid development lifecycle. This is a deliberate contrast with Architecture: Method is soft guidance that adapts to how the team actually works, while Architecture — though also part of the Knowledge Base — is enforced by the Runtime and Workbench wherever practical (see "Knowledge levels"). Both shape how work happens, but only one of them can block an execution.

### Workbench

The Workbench (WP) is the dynamic, configurable environment in which people and AI work with the Knowledge Base. It supports navigation, viewing, editing, AI assistance, review and approval, annotations, history and diffs, work management, verification, and interactive prototyping of the resulting application.

The Workbench is also where requested change is kept distinct from knowledge, which makes it the trust boundary for everything proposing to change the Knowledge Base — human annotation, AI proposal, and Runtime diagnostic alike. Prototyping deliberately executes the author's working draft rather than only approved knowledge, so a change can be experienced before it is approved; draft execution is isolated and never promotes the draft.

### Runtime

The Runtime interprets the application Schema and executes it. It provides application semantics, entity operations, rules, authorization, state transitions, processes, features, APIs, persistence coordination, and transactions.

## Interpretation, Generation, and the Bridge

MDEX deliberately sits between two application-development models: **code generation** and **dynamic runtime interpretation**.

Pure generation can turn knowledge into conventional application code, but the generated code can become a second representation that must remain synchronized with the knowledge. Pure dynamic interpretation keeps knowledge authoritative and immediately executable, but not every specialized application behavior is practical or desirable to express declaratively.

MDEX bridges the two approaches:

> **Interpret first. Extend when necessary. Generate where it provides value. Keep knowledge authoritative.**

The Schema remains the primary application definition. The Runtime dynamically interprets as much of that Schema as practical. When specialized behavior is required, MDEX can use AI-assisted or generated TypeScript classes and other implementation artifacts as controlled extensions rather than replacements for the Schema.

```text
                    Schema
                      |
             +--------+--------+
             |                 |
     Runtime interpretation   Implementation
                              extensions
             |                 |
             +--------+--------+
                      |
                 Application
```

The bridge is not purely a Runtime concern. Producing and maintaining implementation extensions — deriving them from Schema, keeping them consistent as Schema changes — is Workbench-shaped, AI-assisted authoring work, even though the extensions themselves execute inside the Runtime. The product-structure split (Method guides, Workbench works with, Runtime executes) describes the steady state of already-authored knowledge; the bridge is the one place where authoring (Workbench) and execution (Runtime) are coupled by necessity, because an extension is only trustworthy if it is kept traceable to the Schema it extends.

AI helps maintain the bridge in both directions: deriving implementation artifacts from semantic knowledge, verifying implementation against that knowledge, and proposing durable discoveries made in code or execution back into the Knowledge Base. That third direction is feedback, not authority — see "Product loop" below for how such discoveries are treated relative to human annotations before they can change the Knowledge Base. The objective is not to eliminate code generation, but to avoid making generated code the authoritative application definition.

## Knowledge levels

MDEX distinguishes three semantic levels:

```text
M1  Data / Instances
        conforms to
M2  Schema
        conforms to
M3  Meta-Model
```

- **Data** is runtime instance data.
- **Schema** is the structured definition of an MDEX application: entities, use cases, roles, pages, rules, relationships, operations, and related definitions.
- **Meta-Model** defines the kinds of Schema concepts, their structure, relationships, constraints, and semantics.

Architecture is Schema, not a separate category alongside it: architecture constraints conform to the Meta-Model the same way entities and use cases do, and the Runtime interprets and enforces them the same way it interprets other Schema (see "Architecture is executable" in `AGENTS.md`). It sits at M2 with the rest of the application definition, not as unstructured "durable knowledge."

Requirements, project information, and verification knowledge are different in kind: they describe or justify Schema rather than conform to the Meta-Model themselves, and the Runtime does not execute them directly. The broader **Knowledge Base** contains the Schema (including architecture) plus this surrounding knowledge — the M1/M2/M3 stack describes only the executable part of the Knowledge Base, not all of it.

## Product loop

```text
Human intent
     |
     v
People + AI -- Method --> Knowledge Base
                         /              \
                        v                v
                   Workbench          Runtime
                   understand,        execute
                   change, review       |
                   and verify           v
                        \          Application
                         \             /
                          +-- feedback-+
```

The Workbench and Runtime consume the same knowledge for different purposes: the Workbench makes it understandable and workable; the Runtime makes the application executable.

The feedback arrow from Application back to the Knowledge Base is not a direct write. A discovery made during execution — an implementation detail, an edge case, an inferred rule, or a Runtime refusal to execute unsupported Schema — re-enters through the Workbench as a proposed change, exactly like a human review annotation: it describes a requested change to the knowledge, not the knowledge itself. Only an approval act promotes a proposal into knowledge, and origin confers no authority: AI-originated feedback gets no more direct a path than human annotation does.

MDEX fixes the distinction and the approval act, not the workflow around them. Who may approve what, which changes require review, and how consequential change is classified are application-level governance decisions expressed as knowledge (see the Workbench Architecture).

## Product boundary

MDEX separates four concerns deliberately:

- **Knowledge says what the application means.**
- **Method defines how that knowledge is structured, evolved, and verified.**
- **Workbench enables people and AI to work with the knowledge.**
- **Runtime interprets and executes the application knowledge.**

These boundaries are the basis for the detailed Runtime, Workbench, and Method architecture documents.
