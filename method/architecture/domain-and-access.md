---
type: architecture
---

# Domain, Application Behavior, and Access Control

## Domain and application behavior

### Business operations

Business behavior should be expressed through meaningful domain or application operations rather than spread unpredictably through transport, presentation, persistence, or event-handler code.

Business rules should be enforced in the authoritative application/domain path, not only in presentation layers.

### Transaction boundaries

Define transactions around coherent business operations. An operation that must succeed or fail atomically should execute within one transaction boundary where the chosen persistence technology supports it.

Transaction ownership should not leak into presentation code.

### Concurrency

Use an explicit concurrency strategy for mutable state when lost updates matter. Concurrency conflicts should produce a recognizable application outcome rather than silently overwriting another change.

The concrete concurrency mechanism is a project decision.

## Identity and access control

### Identity context

When identity is required, represent the acting principal through a shared application-level identity context rather than having individual features independently decode or reinterpret authentication information.

Authentication technology, credential model, identity provider, and session/token mechanism are project configuration and architecture decisions.

### Authorization enforcement

Authorization must be enforced on the authoritative application boundary. Hiding or disabling controls in the UI is a usability measure, not a security boundary.

Use a shared access-enforcement mechanism so permission logic is applied consistently.

### Business authorization

When authorization depends on business state or relationships, model it as durable business/application knowledge and enforce it through the same authoritative operation path as the business action.

### Development and test access

Any development/test-only identity bypass must be explicit, isolated from production, and modeled as intentional behavior when it materially affects how the application is exercised.
