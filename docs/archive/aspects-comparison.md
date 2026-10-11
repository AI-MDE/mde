# Aspects: current catalog compared with the earlier model

> **Historical.** Aspects are now optional Features ([catalog](../method/optional-features/index.md)), and `aspects.json` is retired (Method 0.3.84). This page records how the Aspect catalog was introduced.

## Agreed terminology

Aspects attach configurable concerns to repository/model objects. Method Features provide reusable engineering guidance. Targets define output contracts. Aspects have their own vocabulary and attachment rules, independent of Targets and Method Feature ownership.

The current `method/metamodel/features.json` is renamed to `aspects.json`, with `type: aspect-catalog` and an `aspects` collection. Existing entry names, meanings, scopes, and options are preserved while the differences are reviewed.

## Catalog structure

| Dimension | Earlier catalog | Current Aspects catalog |
| --- | --- | --- |
| Entries | 5 | 25 |
| Attachment | Single `declaredAt: entity` for all five | `appliesTo` list: application, entity, attribute, relation, operation, use-case |
| Configuration | Names and implementation-owner references; details lived elsewhere | Descriptions; audit has typed options and defaults |
| Ownership | Derived from Method Features; `implementedBy` recorded a feature name | Independently authored vocabulary; implementation is selected in Design |
| Implementation assurance | Owner reference did not prove working realization | Catalog membership likewise does not prove support |
| Target relationship | Catalog physically lived under Targets | Catalog belongs to the Meta-model; attachments belong to application concepts |

The current catalog has no Page attachment entries. Relationship scopes currently use the literal `relation`. These are comparison findings; this change does not silently broaden scopes or rename identifiers.

## Entry comparison

| Earlier aspect | Closest current aspect | Meaning and difference |
| --- | --- | --- |
| audit-trail | audit | Related. Current audit supports creation/update timestamps, actors, and none/state/full history. Required historical detail and retention still need comparison. |
| optimistic-locking | versioning | Close match for rejecting stale updates. Current “versioning” means optimistic concurrency, not a historical version archive. |
| soft-deactivation | softDelete | Related, not proven equivalent. Deactivation may preserve a usable inactive record; deletion has visibility, retention, and operation consequences. Preserve both names pending policy review. |
| credential | No direct entry | Current authorization concerns permissions, not credential storage or authentication. Do not substitute it for credential. |
| surrogate-key | No direct entry | Current generated means runtime-generated attribute values; it does not by itself define surrogate-key identity. |

Current additions without a direct old catalog entry: bookmark, saveForLater, share, inbox, outbox, messaging, assign, follow, comment, mention, notification, stateMachine, authorization, search, pagination, ordering, attachment, unique, required, generated, display, async.

## Decisions made

- Use **Aspects** for concerns attached to model objects.
- Retain **Method Features** and **Targets** for their separate engineering roles.
- Keep aspect vocabulary independent of a Method Feature compiler or Target catalog.
- Preserve current entry identifiers and configuration during this terminology change.
- Retain existing runtime class names, payload keys, and `/features` API as compatibility interfaces. The catalog loader accepts the new form and adapts it for those callers; a complete public API/UI migration is separate work.

## Review before further integration

Confirm mappings and semantics for audit/history, optimistic concurrency, deactivation/deletion, credential, and surrogate keys. Decide whether Page and additional attachment scopes are needed. Decide whether attribute constraints such as required/unique remain catalog aspects alongside direct attribute properties. Inspect actual runtime support for every selected aspect before claiming implementation.

Sources: current AI-MDE/mde Targets catalog; earlier AI-MDE/mde.dev `.mde/method/targets/aspects-catalogue.json`. Source blob SHAs: current a081cb17c8d1d900a3a750675c5f0f14ec1999cc; earlier fb47c1253a312356914f21915058b946d6f9c48b.
