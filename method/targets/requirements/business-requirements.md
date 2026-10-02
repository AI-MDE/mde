---
type: target
id: business-requirements
title: Business requirements
---

# Business requirements

What good requirements look like, and how to check them. Requirements describe what the business needs and how the application supports it at a business level, clearly enough to drive design, pages, prototypes, building, and tests. Their shape is defined by the [Requirements](../../metamodel/requirements/README.md) concepts.

## Applies when

- the work performs business analysis, or defines or refines requirements;
- the work defines or changes capabilities, entities, use cases, business rules, roles, business events, workflows, or the glossary;
- the work imports or reconciles upstream business specifications.

## Governs

[Domain](../../metamodel/requirements/domain.md), [Capability](../../metamodel/requirements/capability.md), [Entity](../../metamodel/requirements/entity.md), [Use Case](../../metamodel/requirements/use-case.md), [Business Rule](../../metamodel/requirements/business-rule.md), [Role](../../metamodel/requirements/role.md), [Workflow](../../metamodel/requirements/workflow.md), [Business Event](../../metamodel/requirements/business-event.md), [Glossary](../../metamodel/requirements/glossary.md), the [Aspects](../../metamodel/aspect.md) declared on them, and the requirements diagrams: [Use-Case Diagram](../../metamodel/requirements/use-case-diagram.md), [Use-Case Behavior Diagram](../../metamodel/requirements/use-case-behavior-diagram.md), [Logical Data Model Diagram](../../metamodel/requirements/logical-data-model-diagram.md), [State-Transition Diagram](../../metamodel/requirements/state-transition-diagram.md).

## Outputs

Each where its concept's *Location* says.

| Output | Per | When |
|---|---|---|
| Domain overview | application | always |
| Capability | capability | when the application is organized by capability |
| Entity | entity | always |
| Use Case | use case | always |
| Business Rule | business rule | always |
| Role | role | always |
| Business Event | business event | when events are in scope |
| Workflow | workflow | when a process spans several use cases |
| Glossary | application | always |
| Use-case diagram, logical data model diagram | application | always |
| Use-case behavior diagram | use case | always |
| State-transition diagram | entity or workflow with states | when it has states |

Open questions go to `work/current/questions.md`, not into the requirements. Before claiming requirements are complete, review material ambiguity in actors, entity boundaries, cardinality, quantities, lifecycle, exceptions, concurrency, and scope, and make sure no unresolved policy has silently become implementation behavior.

## Rules

### Domain

The Domain overview identifies the business problem or opportunity, the business goals, what is in and out of scope, assumptions, constraints, and stakeholders. Missing or deferred items are marked explicitly rather than presented as complete.

### Capability

- It states its purpose, primary actors, business outcomes, its primary entity when that helps define the boundary, and links to its entities, rules, use cases, and pages.
- It says something real and specific about this business: concrete operations, constraints, and decisions a builder could implement without guessing. A template with every section present but vague content ("manages records") is not a requirement. Its purpose is reflected in its operations and rules, and capabilities do not read as copies of one another.

### Entity

- Preserve meaningful relationship labels, roles, cardinalities, temporal meaning, and ownership. Use business identifiers when the business uses them; do not fabricate identifiers to suit a database design.
- Review durable objects that are referenced repeatedly for entities that are missing.
- Operations are explicit: the applicable Create, Read, Update, and Delete, stating when one is prohibited, then domain operations such as Submit or Approve, each with its inputs, results, constraints, lifecycle effects, and permitted roles or context. Operations remain subject to rules, authorization, and lifecycle constraints. An internal or system operation needs no user-facing use case, but its trigger and verification must still be explicit.
- Use cases invoke entity operations; they do not duplicate entity rules. Storage mapping belongs in Design (Data Model); declaring an entity does not implement it.

### Use Case

- Steps express business interactions and system responsibilities, not only pages or internal function calls: who acts, what is requested, the relevant context, the operation actually invoked, and its outcome.
- Distinguish the initiating trigger from later decisions. Record alternate, rejected, cancelled, and waiting outcomes where they matter; do not collapse a durable handoff or wait into an immediate function call.
- Invoke declared entity operations and preserve their authorization, rule, and lifecycle meaning. Do not duplicate business rules or invent permissions.
- Connect successive interactions through compatible postconditions and preconditions. State acceptance conditions as business situations with expected results.
- Every actor named participates explicitly: the primary actor initiates and has authority to pursue the goal; a supporting actor supplies information, decides, approves, confirms, receives, or is notified. When the outcome needs another actor's approval, state the handoff and the resulting intermediate state; do not call the outcome complete before that actor acts.

**Business transaction.** A use case expresses a real business objective, not a generic record operation. A structurally complete use case is still defective when its trigger disappears from the flow, or its outcome only says a record was created. For every non-trivial use case, work out:

- **Business condition** — the real situation that causes the transaction.
- **Objects involved, by role** — not a flat noun list:

  | Role | Meaning |
  |---|---|
  | Driving | Carries the business need and anchors the transaction |
  | Result | Created or changed to achieve the goal |
  | Supporting | Selected, consulted, or validated |
  | Impacted | Materially changed as a consequence (records, balances, totals, availability, lifecycle states) |

- **State change** — before, change, and after, for the driving, result, and impacted objects.
- **Outcome reconciliation** — how the business condition ends: resolved, partially resolved, deferred, rejected, or still open.

Trigger, preconditions, flow, alternatives, objects, and outcome tell one causally connected story.

- **Goal states a business result.** "Fulfil all or part of an approved staffing demand", not "Create a project assignment". Record creation and status changes belong in the result.
- **Find the missing driving object.** When a trigger, rule, step, quantity, or outcome refers to something with identity, state, history, quantities, or lifecycle (a demand, request, application, case, order, claim, reservation), check whether the entity model is missing it. Do not force it into a result entity because that one is convenient to persist.
- **One trigger per use case.** Different triggers needing a different driving object, decision, goal, or outcome are separate use cases. Alternate flows vary the same transaction; they do not add a later lifecycle goal.
- **Quantified fulfilment.** Where a need is measured (staffing, orders, payments, capacity, inventory, budget, quotas), define the requested amount and unit, fulfilled and remaining amounts, whether fulfilment is partial or additive, whether several results may fulfil one need or one result several needs, the over-fulfilment policy, and reconciliation after cancellation or reversal.
- **Situations become test conditions.** State the important situations (completion, partial fulfilment, exceptions, cancellation, insufficient capacity, unauthorized participation) as conditions with one expected business result each: "the candidate has only 40% available against a 60% demand" → "a 40% assignment is created and the demand stays open for 20%". Concrete values, state tables, and API or UI mechanics belong to the use-case realization in Design.

### Business Rule

- Define business meaning precisely enough to implement and test, without prescribing an algorithm; enforcement mechanisms belong in Design.
- Identify rules governing operations, events, lifecycle transitions, relationships, and derived values. A rule is valid even without a user-facing use case.
- Associate each rule with its owning concepts and the contexts where it is enforced. Use cases invoke governed operations; they do not repeat rule logic.
- For quantified policies, state amounts, periods, aggregation, thresholds, cardinality, and remaining or fulfilled quantities precisely. Examples clarify a policy but do not settle an open business decision.
- Provide satisfying, violating, and boundary scenarios where applicable, including who may grant an exception.

### Role

Each role states its business responsibility, the goals and outcomes it owns, the capabilities and use cases it uses, the decisions, approvals, confirmations, or information it supplies, and its business-level permissions, constraints, and scope. Roles are shared at the top level, never duplicated inside a capability; the role id is the key entity operations and use cases reference.

### Business Event

A state change may produce a business event; it is not an event by itself. Select events deliberately: an occurrence qualifies only when it hands work to another actor or transaction, creates an obligation or authorization, materially affects another entity, must reach an external party, carries contractual, regulatory, or reporting weight, marks a business milestone, or flags an exception needing separate handling. Do not derive events mechanically from entity transitions, saves, or endpoint calls. Recording events at runtime is an architecture concern ([Business Event Recording](../../architecture/business-events.md)).

### Workflow

Create a workflow only when a meaningful process spans several use cases, actors, or states over time.

### Glossary

Cover domain nouns, roles, statuses, and key processes; leave out generic English and technical jargon. When a term is renamed in Specs, rename it in the glossary too.

### Aspects

Explore the [aspect catalog](../../metamodel/aspects.json) for every concept in scope; never wait to be asked. For the application, each entity, its attributes and relationships, its operations, and each use case, go through the catalog entries whose `appliesTo` includes that kind of object and decide, from the business need:

- **Declare it** when the business needs it, with the options chosen, in the concept's `## Aspects` section (or the attribute table's `Aspects` column): an entity edited concurrently needs `versioning`; one whose changes need accountability needs `audit` (with `createdBy`, `updatedBy`, `history` as required); one that must not be physically deleted needs `softDelete`; a lifecycle needs `stateMachine`; a large collection needs `pagination` and `search`; an attribute that identifies a record to people is `display`; a business key is `unique`.
- **Leave it out** when the business does not need it. Never declare an aspect to fill a checklist, or because the catalog has it.
- **Ask** when the need is genuinely unclear (should approvals notify the requester; may employees be deleted, or only deactivated): add a question with the default assumed meanwhile ([Questions](../../metamodel/work/questions.md)).

The catalog is vocabulary, not a promise of support: declaring an aspect states a requirement, and its realization is designed and checked separately ([aspect realization](../design/application-design.md#aspect-realization)).

### Governed values

Every categorical value (roles, statuses, enumerations, departments) is defined once in the requirements (entity attributes and states, roles, rules) and used from there by design, pages, and sample data; none is invented downstream.

### Diagrams

Diagrams are views; they never hold meaning the concepts lack. DOT is the source, rendered to SVG with `mde render-diagrams`; never edit an SVG by hand.

- **Use-case diagram:** create it with the first use case; update it whenever a use case or role is added, renamed, removed, or changes actor.
- **Use-case behavior diagram:** update it whenever the use case's steps, branches, or outcomes change.
- **Logical data model diagram:** create it with the first entities; update it whenever an entity or relationship changes.
- **State-transition diagram:** create it when the concept defines its states; update it whenever states, transitions, or guards change.

## Checks

- **Domain:** Are the problem, goals, scope boundaries, assumptions, constraints, and stakeholders identified, with gaps marked as such?
- **Capability:** Does each define purpose, primary actors, outcomes, and (when applicable) a primary entity, with its related concepts linked? Is each specific and coherent rather than generic boilerplate?
- **Entity:** Are required entities and relationships present and semantically complete? Are scoped operations explicit, including prohibited behavior and domain operations? Are permissions and conditional access defined without invented roles? Do operations, rules, and access refer to concepts that are actually declared?
- **Use Case:**
  - Does each have a meaningful goal, valid actors or trigger, and an observable outcome?
  - Are entry conditions, normal flow, branches, waits, and handoffs coherent?
  - Do invoked operations exist and preserve rule, authorization, and state meaning?
  - Does every named actor participate, and is the primary actor's authority (or the required handoff) explicit?
  - Are acceptance situations and expected outcomes precise enough to verify?
  - Does the flow carry the triggering business condition through, and does the outcome resolve, reduce, defer, reject, or record it?
  - Is the goal a business outcome rather than a record create, update, or status change?
  - Is the driving object identified and carried through (or its absence justified), and are result, supporting, and impacted objects identified with their resulting states?
  - Do durable concepts implied by needs, quantities, history, or lifecycle resolve to entities, or have a recorded reason not to?
  - Where fulfilment is quantified, are requested, fulfilled, remaining, multiplicity, and reversal defined?
  - Does each complex or quantified transaction state its important situations as test conditions that agree with the entities, lifecycle, and rules?
- **Business Rule:** Is the policy specific and non-circular, with a real business basis? Are inputs, conditions, results, violations, and exceptions explicit? Is each rule connected to its owning concepts and enforcement context? Do success, failure, and boundary scenarios demonstrate its meaning? Are unresolved policy and unsupported realization visible?
- **Role:** Does each define responsibility, goals, capabilities used, business-level permissions and constraints, and material approvals or decisions? Are roles shared at the top level and not duplicated inside capabilities?
- **Business Event:** Does each event meet one of the selection criteria, rather than mirroring a state change?
- **Glossary:** Is every domain term used in the Specs defined, with renames applied?
- **Aspects:** Was every in-scope concept considered against the catalog entries that apply to it? Does each declared aspect name a catalog entry valid for that kind of object, with its options chosen? Is each declaration grounded in a business need, and is each unclear need an open question with a default?
- **Governed values:** Does every categorical value used downstream resolve to one defined in the requirements?
- **Diagrams:** Does every element in a diagram exist as a concept, and does every concept in scope appear? Is each SVG rendered from its current DOT source (`mde render-diagrams --check`)?
