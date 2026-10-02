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

## Rules

### Each layer keeps its job

- **Meta-model**: shape only (definition, location, structure, relationships); the contract test enforces it ([Shape, not judgment](../metamodel/README.md#shape-not-judgment)).
- **Targets**: judgment (rules and checks) for one kind of output, technology-neutral.
- **Strategy**: when Targets apply and how strictly; it holds neither shape nor judgment of its own.
- **Architecture and stacks**: the chosen architecture's rules, and technology choices; a stack-specific rule belongs to its stack.
- **Commands** express intent and stay Target-agnostic: a command never names a specific Target, concept, or required artifact, or hard-codes a check. A new required artifact or check is added to the Target that owns it, and the command defers to the Targets in scope.

Never introduce a second authority for the same thing: one fact, one home.

### Consistency

- References resolve to their owning documents, using the Meta-model's names and paths, keeping relationship labels and distinct roles visible; missing or ambiguous references are reported, and referencing a concept does not imply it is implemented.
- Indexes (the Meta-model index, the Targets index, stage tables, area READMEs) change together with the definitions they list.
- Documentation explaining a changed definition is updated in the same change. It never adds a control the Strategy does not have, or describes a capability as implemented when it is not.

### Versions

Every change to the Method increments `method/VERSION.md` and adds a `method/CHANGELOG.md` entry (`YYYY-MM-DD — x.y.z — headline`, then what changed and why), so an application's `mde update-app` sees it. A change to the tools does the same in `tools/package.json` and `tools/CHANGELOG.md`.

### Incoming files

An imported file or an existing modification is identified (its source and affected scope recorded in Work), analyzed against the existing Specs and Method, and given a disposition: accepted, rejected, or partly used, with its resulting changes traced. Unrelated existing modifications are never claimed as newly produced work.

## Checks

- Does every type definition stay shape only (the contract test passes), and does each rule live in exactly one layer?
- Is every changed command free of Target-, concept-, or artifact-specific logic?
- Do all references resolve, and were the indexes and documentation updated with the definitions?
- Were the Method's version and changelog (and the tools', if changed) incremented for this change?
- Does each incoming file have a recorded source, assessment, disposition, and trace to its results?
