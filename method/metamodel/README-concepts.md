# MDEX Runtime-facing Concept Types

JSON-Schema-style authoring contracts for the concept types the MDEX runtime interprets directly (Entity, Use Case, Role, Page) — complementary to `type-catalog.json`'s icon/description metadata and the broader OKF meta-model defined by the other files in this directory (see `overview.md`, `okf.md`).

## Rules

- Markdown is the default format for knowledge artifacts.
- JSON is used only for structured runtime-facing concept types (Entity, Use Case, Role, and Page) in applications interpreted by the MDEX runtime. Under the [Verified Generation](../strategies/verified-generation.md) strategy these concepts are authored as Markdown per the [Markdown DSL](../markdown-dsl.md), and these JSON contracts do not apply. See `requirements.md` (Entity).
- Each atomic concept is stored in its own file unless its meta-model type is explicitly a collection artifact.
- Every concept declares its `type` using the representation appropriate to that concept type.
- Concepts not currently defined as JSON meta-model artifacts remain Markdown.
- AI must not invent business policy to satisfy a structure. Missing knowledge remains unresolved until discovered.
- Application concepts are instances of these meta-model types.

## Runtime-facing concepts

Requirement-level types:

- Entity
- Use Case
- Role

Design-level types:

- Page

Rules, operations, states, attributes, and relationships are currently owned elements of their primary Entity, consistent with the runtime vocabulary.

See the JSON definitions in this directory for the authoring contract of each type.
