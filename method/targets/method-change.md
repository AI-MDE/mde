---
type: target
id: TARGET-METHOD-CHANGE
title: Method Change Target Profile
applies_when:
  - a work creates, modifies, or deletes files under method/ (rules, commands, capabilities, templates, targets, scripts)
  - a work changes the MDE method itself rather than a project's specs/source
---

# Method Change Target Profile

## Purpose

A method-change work revises MDE itself — its rules, commands, capabilities, templates, targets,
or scripts. The method package must stay internally consistent (capabilities ↔ compiled targets)
and aligned with its canonical reference docs. This target carries the checks that hold before
such a work finalizes.

## Path resolution

Output paths above are suggested locations, not a replacement for the initiative manifest, current Meta-model structure, resolved Architecture, or existing project conventions. Resolve each applicable output to its actual owning artifact in Work. Evidence belongs in work/current/verification/ or the project’s configured reports location.

## Contributing Features

- [commands-stay-target-agnostic](../features/method/commands-stay-target-agnostic.md)
- [incoming-file-pipeline](../features/method/incoming-file-pipeline.md)
- [method-internal-consistency](../features/method/method-internal-consistency.md)
- [reference-doc-reconciliation](../features/method/reference-doc-reconciliation.md)
- [semantic-references](../features/method/semantic-references.md)

## Verification contract

Apply the Checks sections of the contributing Features to applicable outputs. Account for each required output and check in the scoped verification inventory. Missing outputs, failed checks, missing evidence, and unsupported checks remain visible. The selected Strategy governs readiness, rigor, blocking decisions, and explicit waivers.

