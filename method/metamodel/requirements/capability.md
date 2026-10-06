---
type: concept-type
title: Capability
description: A meaningful business ability or area of responsibility supported by the application.
icon: 🧩
---

# Capability

A Capability is a meaningful business ability or area of responsibility supported by the application. Its rules and checks are in the [business-requirements](../../targets/requirements/business-requirements.md) Target.

## Location

One folder per capability, `specs/requirements/capabilities/<capability>/`, holding:

```text
overview.md          the capability's own spec
use-cases/           its use cases
business-rules/      its rules that belong to no single ABE
events/              its business events that no entity owns
<abe>/               each ABE whose home is this capability (any other folder is an ABE)
```

## Structure

- Purpose
- Scope
- Actors / Roles
- ABEs: the [ABEs](abe.md) it uses, each linking its Primary Entity's spec, its own ABEs (its folders) first, then those it uses from other capabilities
- Use Cases
- Rules
- Relationships to other Capabilities
