# Specification Structure

An application's root normally contains `app/`, `configuration/`, `specs/`, and `work/`,
and optionally `verification/`:

```text
verification/
├── scenarios/   # representative data and scenarios exercising rules and use cases
├── results/     # outcomes of verification runs
└── reports/     # verification reports (e.g. requirements/design readiness)
```

`specs/` states what the application should be; `verification/` holds the evidence that it
is complete and correct (see `verification.md`); `work/` records how the work was done.
`verification/` may hold specification-verification artifacts when the selected Strategy or requested scope calls for them; it does not depend on a separate generation Strategy.
This file defines the structure of `specs/`; `work/` (the active work state) is
defined in `mde/method/metamodel/goals.md`'s "Work state" section, not here, since it is
process record-keeping rather than modeled application knowledge.

```text
specs/
├── requirements/
│   ├── domain.md
│   ├── diagrams.md
│   ├── capabilities/
│   ├── entities/
│   ├── use-cases/
│   ├── workflows/
│   ├── rules/
│   └── roles/
├── architecture/
│   ├── overview.md
│   └── ... additional architecture topics as needed
└── design/
    ├── pages/
    ├── api/
    ├── data/
    └── integrations/
```

## Structural rules

- `requirements/domain.md` is a single overview file, not a per-instance concept — it does not get a subfolder.
- `requirements/diagrams.md` contains the Use-Case Diagram, Logical Data Model, and business State-Transition Diagrams where meaningful entity or workflow lifecycles exist. These views reference the owning requirements concepts.
- `architecture/diagrams.md` contains system component/dependency views; `design/diagrams.md` contains physical data and presentation/interaction realization views. Technical lifecycle diagrams belong with their owning architecture or design concern; do not duplicate business lifecycle diagrams there.
- Each entity, use case, workflow, business rule, role, page, API contract, and integration with independent identity should normally have its own file.
- Capability folders may group related concepts, but grouping does not replace explicit relationships.
- Architecture may use topic documents because architecture decisions are often cross-cutting rather than object-per-file.
- New folders should correspond to a stable knowledge type, not a temporary task or phase.
- Resolve applicable architecture and stack selections into the owning application Specs. Source references do not substitute for the adopted decisions; see [Architecture](architecture.md#resolve-selections-into-specs).
