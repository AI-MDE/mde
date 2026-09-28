# Specifications

Specifications are first-class assets in MDE. They preserve business intent, requirements, architecture, design decisions, and domain knowledge so applications can be generated, reviewed, changed, and evolved safely.

Specs are not temporary analysis notes. They are durable project knowledge.

## Core Principle

Business truth belongs in `specs/`. Plan folders manage the work trail.

```text
specs/business/        durable business specs
specs/design/          durable application/design specs
plans/<plan-id>/       plan control, discussion, decisions, evidence, status
```

The plan records how the work was produced. Specs preserve the result that future plans depend on.

## Why Specs Matter

MDE treats specifications as equal in value to code because they capture the intent behind the code.

Good specs:

- explain what the business needs;
- preserve decisions;
- guide generation;
- reduce reinvention;
- support review;
- enable future change;
- help AI continue work without starting from scratch.

Generated code without durable intent is fragile. Specs keep the application understandable and evolvable.

## Two Kinds of Specs

| Kind | Examples | Typical Creator |
|---|---|---|
| Business Specs | capabilities, roles, business rules, workflows, entities, use cases | discovery, import, or business-analysis plans |
| Design Specs | tech stack, architecture, UI catalog, page specs, API/data/security decisions | design or implementation plans |

Both feed downstream generation. Neither should be casually regenerated over curated human decisions.

## Business Specs

Business Specs describe the problem domain and business intent.

Typical files:

```text
specs/business/
  business-intent.md
  capabilities.md
  roles.md
  rules.md
  workflows.md
  use-cases.md
  entities.md
  glossary.md
  discussion.md
```

Business Specs should describe:

- what the business wants to accomplish;
- who uses the system;
- what work happens;
- what objects matter;
- what rules apply;
- what constraints exist;
- what remains unclear.

## Design Specs

Design Specs describe application and technical decisions derived from business understanding.

Typical files:

```text
specs/design/
  architecture.md
  tech-stack.md
  ui-catalog.md
  api-catalog.md
  data-model.md
  security.md
  release-policy.md
```

Design Specs should describe:

- architecture;
- target technology;
- UI structure;
- APIs;
- persistence;
- integration boundaries;
- security and access control;
- release policy;
- implementation constraints.

## Boundaries

Specifications should capture durable conclusions, not every step of the conversation.

Plan files capture discovery, discussion, imported inputs, tasks, status, and evidence.

Specs capture the stable business and design knowledge that future plans depend on.

## Specifications and Code

In MDE, code and specifications evolve together.

When requirements change, MDE should update the relevant specs and then update the generated application artifacts. This keeps the project explainable and reduces the risk of future AI work losing the original business intent.
