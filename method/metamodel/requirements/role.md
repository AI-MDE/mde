---
type: concept-type
title: Role
description: A business responsibility or actor classification relevant to permissions and use cases.
icon: 👤
---

# Role

A Role is a business responsibility or actor classification relevant to permissions or use cases.

## Structure

- Purpose
- Responsibilities
- Permissions / Constraints
- Related Capabilities
- Related Use Cases

## Guidance

Each role states its business responsibility, the goals and outcomes it owns, the capabilities and use cases it uses, the decisions, approvals, confirmations, or information it supplies, and its business-level permissions, constraints, and scope. Roles are shared at the top level, one file per role (`specs/requirements/roles/<role>.md`), never duplicated inside a capability; the role id is the key that entity operations and use cases reference.

## Checks

- Does each role define responsibility, goals, capabilities used, business-level permissions and constraints, and material approvals or decisions?
- Are roles shared at the top level and not duplicated inside capabilities?
