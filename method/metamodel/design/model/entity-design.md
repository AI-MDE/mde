---
type: concept-type
title: Entity Design
description: Retired. An entity's operations are designed in its Capability Design's JSON.
icon: 🛠️
---

# Entity Design (retired)

An entity's operations, how each is carried out, and the reason for a choice, are now in the `operations` of its [Capability Design](capability-design.md) (`specs/design/capabilities/<capability>/design.json`): inputs and outputs, what it records and calls, what it locks, the rules it enforces and where, how it fails, and a `why` where a choice needs one.

An application that has Entity Design files (`specs/design/capabilities/<capability>/<entity-folder>/<entity>.md`) moves their content into the capability's `design.json` and deletes them.
