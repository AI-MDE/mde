# MDE for Brownfield Applications

> Background reference from earlier MDE/MDEX work. Historical paths and workflow terminology may differ from the current product. See the [documentation index](../README.md) for current guidance.

## Review Change at the Right Level

For an existing application, the hardest problem is often not changing the code.

It is understanding **what the change means, what it affects, what decisions were made, and whether it is safe to approve**.

MDE gives team leads, senior developers, architects, and product owners a higher-level view of change above the source code.

Instead of starting with:

```text
42 files changed
+1,800
-900
```

the reviewer starts with:

```text
Work Package Goal
Impact
Decisions
Architecture
Standards
Verification
Approval
```

## Project and Work Package

The Project owns the enduring context:

```text
Project
├── Objectives
├── Architecture
├── Standards
├── Knowledge / Specs
└── Work Package history
```

Each bounded change is a Work Package:

```text
Work Package
├── Goal
├── Scope
├── Strategy
├── Workflow
└── Vertical Slices
```

For maintenance, a Work Package may be one bug or a related set of bugs. For enhancement, it may be one bounded end-to-end capability. A release normally closes the Work Package.

For Brownfield work, the strategy is generally:

> Observe first. Infer carefully. Confirm important understanding.

The AI uses the existing system as evidence: code, UI, database, APIs, tests, documentation, architecture, standards, runtime behavior, and team knowledge.

## Discover Architecture Before Assuming It

Brownfield architecture is discovered rather than imposed.

```text
Observe
  -> Infer architecture
  -> Explain evidence
  -> Confirm / correct
  -> Record Project architecture
```

Discovery remains bounded by the current Work Package and likely impact area. The team should not have to reverse-engineer the whole application to fix one bounded problem.

As later Work Packages reveal additional boundaries, constraints, or historical decisions, the Project architecture becomes more complete.

## Understand the Impact

MDE analyzes the change across the application, not just across files.

```text
Change
├── Business
├── Users
├── UI
├── Requirements
├── Use Cases
├── Data
├── APIs
├── Integrations
├── Design
├── Architecture
├── Security
├── Standards
├── Tests
└── Documentation
```

For example:

```text
Contract Pricing Change

Business
- pricing rule changed
- quotes and invoices affected

UI
- Contract page changed
- Invoice page changed

Design
- PricingPolicy introduced

Data
- Contract gains pricing adjustment

Documentation
- Billing guide must be updated
```

This is the level at which a reviewer can understand the real change.

## Surface Important Decisions

Important design and architecture decisions should not remain hidden inside code.

MDE surfaces them explicitly.

Example:

```text
Architecture Decision

Introduce Pricing Service boundary

Reason
Pricing is now shared by Quotes,
Orders, and Invoices.

Impact
- new dependency
- new failure boundary
- monitoring required
```

The reviewer can approve the decision itself, not merely the resulting code.

## Check Architecture and Standards

MDE distinguishes three questions:

```text
Architecture Impact
Did the architecture change?

Architecture Conformance
Does the solution still follow the
existing architecture?

Standards Compliance
Does it follow the team's existing
engineering standards?
```

Applicable standards may include:

- API conventions
- security standards
- data standards
- logging and observability
- coding standards
- UI and accessibility standards
- testing standards
- documentation standards

Example:

```text
Architecture Conformance     PASS
API Standards                PASS
Security Standards           PASS
UI Standards                 PASS
Accessibility                PASS
Documentation Standards      PARTIAL
```

Standards become active review criteria instead of documents people are expected to remember.

## Review UI and User Impact

MDE identifies what changes for users.

```text
UI Impact

Contract Page
+ Pricing Adjustment field
+ Effective Date validation

Invoice Page
~ Pricing explanation changed
```

Product owners can review behavior and user experience without reading implementation code.

## Review Documentation Impact

Changes may affect:

- user guides
- administrator guides
- API documentation
- architecture documentation
- operations documentation
- training material
- release notes

Example:

```text
Billing User Guide       UPDATE REQUIRED
Administrator Guide      UPDATE REQUIRED
API Guide                NO CHANGE
Architecture Guide       NO CHANGE
```

Existing documentation can also be checked against the application to detect stale information.

## Verify Against a Defined Target

Verification is not simply "run the tests."

The selected Workflow's verification target defines what must be proven. Simple carries the Basic target; Enhanced carries the Standard target.

It can cover:

```text
Requirements
Business Rules
Use Cases
Tests
Code Coverage
Code Quality
Architecture
Standards
Security
Documentation
Traceability
```

The result might look like:

```text
Requirements             PASS
Use Cases                PASS
Tests                    PASS
Code Coverage            PASS
Architecture             PASS
Standards Compliance     PARTIAL
Security                 PASS
Documentation            PARTIAL
```

The team knows exactly what passed and what still requires attention.

## Review at the Right Level

Different people can view the same Work Package differently.

### Product Owner

```text
Goal
Requirements
Use Cases
UI Impact
User Impact
Documentation
```

### Senior Developer

```text
Design
Interfaces
Data
Dependencies
Tests
Code Quality
```

### Architect

```text
Architecture Decisions
Architecture Conformance
Integrations
Security
Standards
```

### Team Lead

```text
Overall Impact
Major Decisions
Compliance
Verification
Risks
Approval Items
```

Everyone reviews the same change at the level appropriate to their responsibility.

## Review by Exception

The reviewer should not be overwhelmed with everything that was checked.

MDE highlights what actually requires attention:

```text
Needs Review

Business Rule
Pricing precedence changed.

UI
Contract Page changed.

Design
PricingPolicy introduced.

Compliance
Documentation standard incomplete.
```

Everything unaffected can remain available for drill-down.

## Drill Down Only When Needed

The review path becomes:

```text
Work Package Goal
  ↓
Impact Summary
  ↓
Decisions
  ↓
Architecture & Standards
  ↓
Affected Requirements / Use Cases / UI
  ↓
Design
  ↓
Implementation
  ↓
Code Diff
```

Code remains available, but it is no longer the only way to understand the change.

# Core Value

MDE is not primarily about generating more code.

It is about making software change **understandable and reviewable at the level where decisions are made**.

It helps the team answer:

- What changed?
- Why did it change?
- What else is affected?
- What decisions were made?
- Does it still comply with our architecture and standards?
- How was it verified?
- What exactly am I approving?

That is the value of MDE for a team responsible for an existing application.
