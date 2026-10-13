# MDE Architecture Principles

> Background reference from earlier MDE/MDEX work. Historical paths and workflow terminology may differ from the current product. See the [documentation index](../README.md) for current guidance.

This document records architectural principles discovered while developing MDE. These are framework-level concepts rather than application specifications.

## Repository scope

The current Git repository physically contains three logical repositories:

1. **Method** — the reusable MDE framework: commands, meta-model, rules, and supporting framework behavior.
2. **Specs** — the application's durable business, architecture, and design knowledge, including maintained diagrams and other persistent specification representations.
3. **App** — the executable application: source code, executable tests, migrations, runtime configuration, build assets, and implementation-specific files.

They are intentionally colocated while the framework is being discovered through experimentation. Their boundaries should nevertheless be maintained as if they could become independent repositories later.

The framework must not accidentally treat sample-application knowledge as framework knowledge, and specifications must not become a container for implementation-only material.

## Project-level configuration

Some configuration belongs to none of the three logical repositories because it governs how they interact within a project. For example, AI elaboration policy controls whether the method may freely elaborate, must request approval, or must preserve established knowledge in business, architecture, design, technology, and integration areas.

Such workspace/project policy belongs at the workspace boundary. The current repository uses `project.yaml` for this purpose.

Runtime configuration required by the executable application belongs under `/app`.

## Lifecycle independence

MDE application engineering is independent of the Software Development Life Cycle (SDLC) workflow used around it.

The framework maintains application knowledge and implementation. It does not prescribe when development phases begin or end, when releases are created, when work is committed, when reviews occur, or when deployment happens.

These are separate axes.

### Application engineering axis

MDE is concerned with:

- business knowledge;
- architecture knowledge;
- design knowledge;
- implementation;
- maintained diagrams and other derived representations;
- consistency between these forms of knowledge;
- changes made to them;
- consequences or additional work implied by those changes.

### SDLC/workflow axis

An external workflow may decide:

- when to begin or stop tracking work;
- how changes are grouped into plans, releases, branches, or other units;
- when reviews and approvals are required;
- when verification, tests, validations, reports, or diagram regeneration are required;
- when to commit, merge, tag, publish, release, or deploy.

Those lifecycle decisions are not part of the application knowledge model.

## Change contract

MDE should expose changes without imposing lifecycle meaning on them.

Changes are classified according to the three logical repositories:

- Method changes
- Specification changes
- Application changes

When work changes one of these areas, the framework should be able to communicate:

- what changed;
- which logical area changed;
- what knowledge or implementation was added, changed, or removed;
- what related artifacts or knowledge may be affected;
- what reconciliation, generation, validation, or testing may now be required.

A change in one logical area may therefore produce consequences in another without implying that the dependent work has already been performed.

A workflow may begin observing these changes at any time and may decide what to do with them.

MDE should not require a release, plan, workflow state, or other lifecycle container in order for a change to exist.

## Verification and reporting

Verification, validation, testing, diagram generation, and reporting are capabilities that can be invoked when needed. The framework may know how to perform them and what they operate on, but it should not prescribe the lifecycle point at which they must run.

For example, an SDLC workflow may choose to run affected tests after every change, broader verification before review, and full validation and reporting before release. Another workflow may use different gates without changing the underlying application method.

## Git and release management

MDE may identify changed repository content, but branch strategy, commit timing, release boundaries, tagging, merging, and deployment sequencing belong to the SDLC/workflow layer unless explicitly invoked as an external operation.

## Architectural principle

> MDE defines and maintains method knowledge, application specifications, and application implementation as separate logical areas; tracks their changes and consequences; and exposes capabilities that workflows may invoke. It does not prescribe the SDLC workflow that decides when and why those capabilities are used.
