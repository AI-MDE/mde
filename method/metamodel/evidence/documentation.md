---
type: concept-type
title: Documentation
description: The guides that ship with the application, for its users, administrators, and operators.
icon: 📚
extends: evidence
---

# Documentation

The guides that ship with the application, kept in `evidence/docs/`:

- `user-guide.md` — how an end user operates the application, task by task, for each role.
- `admin-guide.md` — how an administrator configures it and manages users, roles, and reference data.
- `operations-guide.md` — how to install, configure, start, stop, back up, upgrade, and troubleshoot it.

Guides are written, so they declare `produced-by: agent` (or the author). Include a guide only when it applies: a user guide when there is a user interface, an operations guide when the application is deployed.

## Rules

- Each guide states the commit it describes. A guide older than the behavior it documents is stale and is flagged in the [Evidence Package](evidence-package.md).
- Guides describe the application as built, matching its actual pages, commands, and configuration, not the intended design.
