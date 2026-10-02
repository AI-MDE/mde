---
type: concept-type
title: Workflow
description: A durable end-to-end business process spanning multiple interactions, actors, or states.
icon: 🔁
---

# Workflow

A Workflow is a durable end-to-end business process or lifecycle that sequences several Use Cases, actors, and states over time. It is business knowledge, not an MDE process controller. Its rules and checks are in the [business-requirements](../../targets/requirements/business-requirements.md) Target.

## Location

One file per workflow: `specs/requirements/workflows/<workflow>.md`.

## Structure

- Purpose
- Trigger
- Participants / Roles
- Steps
- Resulting States / Transitions
- Exceptions / Alternate Paths
- Related Use Cases
- Related Rules
