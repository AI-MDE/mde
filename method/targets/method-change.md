---
type: target
id: method-change
title: Method change
---

# Method change

What a good change to MDE's Method looks like, and how to check it: its Meta-model, Strategy, Targets, architecture, stacks, commands, or documentation. The Method stays internally consistent, versioned, and in agreement with its documentation.

## Applies when

- the work changes anything under `method/`, or documentation that explains it;
- the work brings an incoming file (an import, an existing modification) into the Method.

## Governs

The Method's files and the documentation that explains them.

## Outputs

| Output | Where | When |
|---|---|---|
| Version | `method/VERSION.md` | every change |
| Changelog entry | `method/CHANGELOG.md` | every change |

## Features

Compiled from the Features that impact this Target (`impacts: [method-change]`). Apply each one's *Impact on method-change* section and its Checks to the outputs in scope.

- [Commands stay target/feature-agnostic](../features/method/commands-stay-target-agnostic.md): Enforce **the applicable owning contract "Commands are target-agnostic"** with an actual check, not just prose.
- [Incoming file handling](../features/method/incoming-file-pipeline.md): Handle imported files, existing modifications, and session edits through one identify, analyze, and disposition process.
- [Method and documentation consistency](../features/method/reference-doc-reconciliation.md): Keep Method definitions and explanatory documentation consistent without introducing a second behavioral authority.
- [Method internal consistency](../features/method/method-internal-consistency.md): Keep Method concepts, Strategies, Features, Targets, and references consistent after changes.
- [Semantic references](../features/method/semantic-references.md): Connect knowledge and realization through resolvable references to actual owning concepts.

## Checks

- Does each Output above exist where the table says, for everything in scope?
- Do the outputs pass the Checks of each Feature above that applies to them?
