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

## Illustration

A workflow may embed an illustration of itself: an SVG beside it (`workflows/<workflow>.svg`) showing the roles as lanes, the steps in order with the states they reach, and what stays outside the application. Every item in it links to the spec it shows, as an SVG `<a href>` relative to the SVG's folder:
- a lane links to its Role;
- a step links to its Use Case;
- a state links to the lifecycle;
- a check links to its rule or entity;
- an out-of-scope item links to the Domain's scope.

The Workbench shows a linked SVG inline, so each item opens its spec. The illustration depicts the workflow; the specs stay authoritative.
