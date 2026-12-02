---
type: concept-type
title: Feature
description: A reusable unit of engineering knowledge, of one of two kinds. A build Feature always applies, through the Targets. An optional Feature applies where a Spec chooses it, as a business need or a technical choice.
icon: 🧩
---

# Feature

A Feature is a reusable, identifiable unit of engineering knowledge that guides, constrains, or contributes to the design, implementation, and verification of an application. One concept covers what were three: the Method's Features, the Aspects, and an application's Design Terms. What differed between them is now a property of the Feature: its **kind**, its **scope**, and, for an optional Feature, **where it is applied**.

## The two kinds

| Kind | Applies | Lives in | Compiled into Targets | Example |
|---|---|---|---|---|
| **build** | Always, wherever the Targets it impacts apply, at the rigor the Strategy sets | `method/features/<area>/<id>.md` | Yes: its *Impact on* sections, its *Verify* Checks, its *Audit* | `end-to-end-tests`, `env-contract` |
| **optional** | Only on the objects a Spec applies it to | `method/optional-features/<area>/<id>.md`, indexed in [`catalog.json`](../../optional-features/catalog.json) | Never | `optimistic-concurrency`, `bookmarks`, `soft-delete` |

An optional Feature is never active because it is in the catalog. An agent reads the catalog's index to choose, and reads a Feature's file only once a Spec applies it.

## Need or choice: where it is applied

Whether an optional Feature is a business need or a technical choice is a property of its **application**, not of the Feature:

- **Applied in the requirements** (an entity's, use case's, operation's, relation's or the Domain's `## Features` section): a business need, which the design must realize.
- **Applied in the design** (a capability design's `features`, or the design catalog's `defaults`): a technical choice the design made.

Optimistic concurrency is one Feature either way. A Feature's `appliedIn` limits where it may be applied: `bookmarks` is `[requirements]` (a business capability a design does not add on its own); `storage-naming` is `[design]`.

## Location

- Build Features: `method/features/<area>/<id>.md`, compiled into `method/targets/` by `scripts/compile-targets.mjs` ([Method Features](../../features/README.md)).
- Optional Features: `method/optional-features/<area>/<id>.md`; `scripts/compile-optional-features.mjs` writes the index ([catalog.json](../../optional-features/catalog.json), [index](../../optional-features/index.md)) and checks that none leaks into a Target.
- An application's choices: the requirement objects' `## Features` sections, the capability designs' `features`, and its catalog (`specs/design/catalog.json`: the realization chosen and the component that implements each; [Design Catalog](../design/model/design-catalog.md)).

## Structure

Front matter:

```yaml
type: feature
kind: optional                         # build | optional
id: optimistic-concurrency             # flat, lowercase, hyphenated; the file name
name: Optimistic Concurrency
description: "Two people editing the same record cannot silently overwrite each other."
scope: [entity]                        # application, capability, entity, attribute, relation, operation, use-case, page (optional); the Target's outputs (build)
appliedIn: [requirements, design]      # optional Features only; default both
aliases: [versioning, concurrency.version]   # former Aspect and Design Term names
contributes: [WorkItem, Assignment]     # optional Features only: the concepts it adds to the application (below)
uses: [comments, hierarchy]             # the optional Features it relies on, applied with it
```

A build Feature keeps its `impacts`, `title` and `origin`, and its sections (Purpose, Applicability, *Impact on <target>*, *Verify*, *Audit*).

An optional Feature's sections:

- **Meaning**: what the behavior means, in technology-neutral terms.
- **Parameters**: its options, each with a type (`boolean`, `number`, `string`, `enum (a, b)`, `list` of strings, or `object`, such as a condition), a default, and a meaning.
- **Realizations**: known ways to achieve it. The application records the one it chose.
- **Constraints**: how it must interact with an operation and with other Features: *Before*, *After*, *Atomic*, *After commit*. These are conditions, not an execution order.
- **Concepts**: for a Feature that `contributes` concepts, one `### <Concept>` each, with its attributes (as an entity's: `Attribute | Type | Required | Description`) and operations (below).
- **Events**: the business events it declares, ``- `<id>` <Title>: on <Concept>.<operation>``, compiled into the design with its concepts.
- **Glossary**: the terms it brings, which an application may rename in its own glossary.
- **Promises**: what verification proves (below).
- **Guidance**, and **Audit** where useful: how to build it (for each concern it touches), and what a second agent judges.

## A Feature that contributes concepts

Most optional Features change how an application's own objects behave. Some add **concepts** of their own, the same in every application that applies them: [`work-items`](../../optional-features/collaboration/work-items.md) adds WorkItem, Assignment and Link; [`comments`](../../optional-features/collaboration/comments.md) adds Comment. Such a Feature goes through the Method like everything else an application does, and nothing it contributes is added at run time, unseen by the requirements, the design and their checks:

1. **Defined once, in the Method:** its concepts (`contributes`, and a `### <Concept>` each under *Concepts*), their attributes, operations and fixed rules (*Constraints*), its events, glossary, parameters and promises. Versioned with the Method, so `mde update` carries a change of it to every application.
2. **Applied in the requirements**, by the capability that needs it, in its `## Features`, with its parameters as a JSON object (`- work-items: { "about": { "records": ["Employee"] } }`) and, in its requirements, the application's own: its initial lists, its rules on the concepts, its extensions, its use cases.
3. **Compiled into the design:** each concept becomes an entity of that capability's `design.json` (on a clash with one of the application's entities, the compilation is refused until the requirement gives the Feature's a prefix, and `provider.concept` names the concept), with `provider` (the Feature's id), `realizes` (the Feature's file and the requirement that applied it) and the Feature's version, and its events in the design's `events`. The checks, the Authorization, the migrations, the pages and the scenarios read them like the application's own entities. A check reports a compiled concept older than the Method's Feature.
4. **Realized** by the runtime (or the stack) the Feature's *Realizations* name, bound to the design's entities by their `provider`.

**Using a contributed concept in the requirements.** A use case invokes its operations by linking the Feature's file with the concept's name ([Use Case](../requirements/behavior/use-case.md)); a rule on it is linked from the capability's `### Extends <Concept>`, as there is no entity spec to link it from; a page may be for it and offer its operations. The checks and `mde authorization` read them like an entity's.

**Extending a contributed concept.** The application's requirements add to a contributed concept, never redefine it: an attribute (a priority on WorkItem), a rule on it (keyed on the Feature's lists: *a Complaint has a Responsible assignment before it leaves triage*), a name in its glossary ("Case"). They are written in the applying capability's requirements, under a heading naming the concept (`### Extends WorkItem`), and compiled into the concept's entity as the application's: an attribute like any attribute, a rule into a condition where a condition can say it, else into the application's Entity Class, which extends the Feature's.

**The target type.** What a contributed concept is *about* (a link's target, a comment's `about`, an assignee) is of the type `target`: a business record (its entity and key), a design element (its kind and id, as the model names it: `Employee.email`, `use-case:assign-employee`), or a passage of the specs (a file and an anchor); an assignee may also be a `user`, a `role` or an `agent`, by id. It is checked on write (the record exists; the element is in the model; its kind is allowed), labelled live, and protected from deletion only where the Feature says so; stored as columns, so finding everything about a thing is a plain query.

## Promises and Checks

A promise is one verifiable obligation, with a stable id its author writes before its text:

```markdown
- `stale-rejected` A write with a stale version is refused with a conflict, and nothing of it is stored.
```

A build Feature's *Verify* Checks are its promises, written the same way. Their full id is `<feature>/<promise>` (`end-to-end-tests/page-operations-tested`), shown in `targets/verification/<target>.md` and listed in `targets/catalogue.json`. A test that proves one is tagged with it:

```gherkin
@feature:optimistic-concurrency/stale-rejected @service-request.update
Scenario: A stale write is refused
```

**Proof is per application.** The scenario's operation tag names the object the promise is proven on. The Evidence reports each application separately, for example "optimistic-concurrency on ServiceRequest: 3 of 3 promises proven; on WorkOrder: 1 of 3". A promise proven on one entity proves nothing for another.

A build Feature's Check that `mde verify` measures with one of its rows ("(`mde verify`, Schema row)") has that row as its witness.

## Names and aliases

Ids are flat, descriptive, lowercase and hyphenated, with no hierarchy hidden in punctuation and no technology. Former names (the Aspects' `softDelete`, the Design Terms' `delete.deactivate`) are kept as `aliases` only so that `mde migrate-features` can convert an application that still uses them. Tools do not read them: a former name, a `## Aspects` section, a catalog's `terms`, an `aspect:` storage marker, and the tags `@term:<id>` and `@check:<feature>.<n>` are retired, and `mde verify` reports each one.

## Relationships

- Targets compile the build Features; the Strategy keeps Targets and sets rigor ([Strategy](../work/progress/strategy.md)).
- Requirement objects and capability designs apply optional Features; the design realizes those the requirements apply ([Capability Design](../design/model/capability-design.md)).
- The application's catalog records each optional Feature's realization and implementing component ([Design Catalog](../design/model/design-catalog.md)).
- A stack's Architecture may declare an *invocation convention*, which `mde verify` then checks ([Architecture](../architecture/README.md)).
- The [Evidence Package](../evidence/evidence-package.md) reports every Check and promise, per application.
- A Feature that `contributes` concepts is compiled into the design as entities with `provider` (above); one that `uses` another applies it with itself.
- Replaces the Aspect and the Design Term, both retired.
