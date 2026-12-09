---
type: current-work
title: Workbench separation and customization
---

# Current Work: Workbench separation and customization

**What is being worked on:** isolating the Workbench's components (annotations, running app,
review, AI Assist, entity data, custom views, method documents) so that none is wired into the
core or another, and the customizer built on that separation. Top priority since 2026-12-08.

**Expected output:** each component in its own folder, reaching the core only through extension
points; the customizer's releases; each step a tools version with its specs and tests.

**Strategy:** [Guided](../../method/strategy/guided.md): the user runs the tests and the build,
and decides what comes next.

**Specs** (durable decisions are written there, with each change):
- Requirements: [Workbench extensibility](../../specs/requirements/workbench/extensibility.md), [Workbench customization](../../specs/requirements/workbench/customization.md)
- Architecture: [Workbench: core and components](../../specs/architecture/workbench.md)
- Design: [Page blocks](../../specs/design/workbench/page-blocks.md), [Event model](../../specs/design/workbench/event-model.md), [Customizer](../../specs/design/workbench/customizer.md)

**Progress:** [status](status.md). **Open questions:** [questions](questions.md).
