# Targets

A Target is a contract for a kind of output. It identifies applicable inputs, required results, contributing Features, acceptance checks, and evidence. A Goal or Activity that produces or changes that kind of output applies the contract directly in current Work.

## Apply a contract

1. Determine requested and affected output kinds from the Goal, Specs, Architecture, current changes, and user intent.
2. Select relevant Targets and Features. Follow dependencies as output obligations, not mandatory activity sequencing. Record exclusions with reasons.
3. Resolve each applicable output to its actual owning artifact through the manifest and current Meta-model. Suggested imported paths do not prescribe a second project structure.
4. Record a scoped output and check inventory in Work. Include each relevant source instance; do not derive the denominator only from artifacts that already exist.
5. Produce results and obtain evidence for the applicable feature checks.
6. Reconcile results with the inventory at the Strategy's verification gate. Record pass, failure, missing/unsupported evidence, exclusions, and explicit user waivers.

## Verification trigger and enforcement

The user must be able to request verification explicitly from MDE or the Workbench. Completion and release actions must trigger the same verification gate automatically. The trigger belongs to executable MDE control, independent of whether AI remembers to verify. The selected Strategy defines rigor and waiver policy; applicable contracts define what is checked.

A verification result is valid only for the inspected artifact state. Relevant changes invalidate affected checks. Missing checks and stale evidence cannot count as passed. Record the gate decision and findings in Work; Git owns release history.

**Implementation status:** this branch restores and adapts contract definitions. It does not implement a CLI verification runner, Workbench trigger, collector, or protected release action. The proposed `mde verify` command is not advertised as an available command. Until those controls are implemented, a documented gate remains an instruction rather than independent executable enforcement.

## Catalog maintenance

The [index](index.md) and catalogue.json list output contracts; verification/ contains views that link to owning Feature checks. They are not additional output Targets. The earlier compiler and audit model are not imported. When Features or Targets change, update their indexes and verification references together.

Contract predicates are retained as plain-text specifications. A new verifier must define and collect their scope fields, distinguish automatic checks from review, and reject unsupported checks rather than assuming the earlier engine exists.
