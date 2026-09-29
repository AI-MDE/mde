# Authored concepts and runtime representations

## Authoring contract

Author application concept knowledge in Markdown using the [Markdown DSL](../markdown-dsl.md), [OKF profile](okf.md), and the owning [Requirements](requirements.md), [Architecture](architecture.md), or [Design](design.md) definition. Representation does not depend on choosing a particular Strategy or on whether an application is generated or interpreted.

- Store each independently identified concept in its own file unless its meta-model explicitly defines a collection artifact.
- Declare its concept type and follow the owning definition's sections and relationships.
- Preserve business meaning in the owning concept. Use cases orchestrate declared operations rather than duplicating entity rules.
- Keep missing policy and uncertainty visible in Work instead of inventing business behavior to fill a structure.

## Runtime contracts

The JSON definitions for [Use Case](use-case.json), [Role](role.json), and [Page](page.json) describe structured representations consumed by runtime tooling. Their `fileFormat: json` describes that representation; it does not direct AI to maintain a second authoritative JSON specification beside authored Markdown. Entity authoring is defined in [Requirements](requirements.md#entity).

A runtime or build tool may derive the representation it needs from authored Specs. Inspect actual tool support before relying on that path; a contract is not evidence that a converter or loader is implemented. Record missing support in Work and address the realization through Design.

This distinction concerns application concept authoring. Method catalogs, schemas, tool configuration, and instance/sample data may use JSON where appropriate.

## Strategy selection

Work references either a selected [Strong](../defaults/strategies/strong.md) or [Soft](../defaults/strategies/soft.md) Strategy, or another explicitly selected Method-owned definition. Strategy controls the approach and rigor of Activities; it does not select competing sources of application truth.
