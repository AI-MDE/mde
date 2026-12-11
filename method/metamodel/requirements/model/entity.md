---
type: concept-type
title: Entity
description: A durable business concept with identity, information, behavior, relationships, or lifecycle.
icon: 📦
---

# Entity

An Entity is a durable business concept with identity, information, behavior, relationships, or lifecycle relevant to the application. Its rules and checks are in the [business-requirements](../../../targets/requirements/business-requirements.md) Target.

## Location

One file per entity, in the MDE Markdown DSL, under its home [Capability](capability.md): `specs/requirements/capabilities/<capability>/<entity>.md`. The capability is what groups entities; there is no other grouping concept.

- **Parts are compositions.** That an entity is part of another (a Resource's Availability) is said by the parent's Relationships row, Kind `composition`, with its Cascade. Deleting the parent deletes its parts, and a part has no page of its own: it is edited inside its parent's profile page.
- **An entity's folder.** An entity with parts may have a folder of its own, named after it, holding its spec and its parts' specs: `capabilities/<capability>/<entity>/<entity>.md`, `.../<entity>/<part>.md`. A part with parts of its own may have its folder inside. The folder only keeps the files together; what makes an entity a part is its composition row, not where its file sits. The owning entity's spec also states the rules across its parts and its `## Levels`.
- **Entity names are unique** across the application, wherever the file sits; an entity is named, not addressed by its path. Each entity has one home capability; another capability that uses it links to it.

Earlier layouts read the same way, with no migration: an ABE folder (`<capability>/<abe>/`, before Method 0.7.0) is an entity's folder, and `specs/requirements/entities/<entity>.md` is still read.

## Names

Its front matter names it three ways, each written by the author, none derived:

```yaml
title: SettlementDecision          # the identifier: the design, the code, the API and links use it
name: Settlement decision          # what people call one: the label on every page, menu and button
plural: Settlement decisions       # what people call several: lists and menus
```

**States** are spelled exactly alike wherever they appear: the States list, the Transitions, and the values of the enum attribute that holds them (`Under assessment` in all three, never `under assessment` in one); the runtime and the pages compare them as written.

Each operation's business name is its bold name in **Operations** (`**Request further investigation**`): shown as
written, on its button. Each attribute's is its Name column.

## Structure

- Purpose
- Attributes, and the Display label
- Relationships
- Operations
- States
- Transitions
- Rules
- Features
- Notes

An entity spec holds the business meaning only. How the entity is realized is design, in its capability's [Capability Design](../../design/model/capability-design.md), in the [Design Catalog](../../design/model/design-catalog.md)'s terms; who may run its operations is the [Authorization](../../design/model/authorization.md) the use cases derive. Neither is repeated here, so reading the requirements does not load them.

Attributes use `Attribute | Name | Type | Required | Description`, optionally followed by Features (the optional Features applied to that attribute, such as `attachments`). **Attribute** is the identifier the design and the code use (`fullName`); **Name** is what people call it, in the business's words (`Full name`): the label on every screen, list and message. The author writes it; nothing derives it from the identifier.

**Display label.** Every entity says how people recognize one of its records, in lists, lookups, and wherever a related record is shown: a line under the Attributes table, `**Display label:** fullName`, naming the attribute, or several in order when the label is made of them (`**Display label:** firstName lastName`), optionally followed by a note after a dash. It is the record's business-facing identity, how people know it, not what the database keys on: never the technical id, and a code or number only when people really know the record by it (an order number quoted on the phone). An entity everyone knows by a name says so (`**Display label:** name`).

**Features** lists the [optional Features](../../shared/feature.md) the business needs on this entity, by id, with the options chosen: `- optimistic-concurrency`, `- audit-trail: createdBy, updatedBy`. Each is a business need the design must realize; one the business does not need is left out. The retired `## Aspects` section is not read; `mde migrate-features` converts an application that still uses it. Operations list the applicable Create, Read, Update, and Delete and the domain operations (such as Submit or Approve).

The MDE runtime runs an entity from this spec as written (so a prototype, and the Workbench's live data, need no other definition of it), once sample data exists for it: a spec alone has no records to show. It reads:

- **Display label**: the attributes it names label each record, in lists and in the records that refer to it; without one, the runtime guesses (an attribute called `name` or `title`, else first and last name, else the first required text).
- **Attributes**: a Type of `uuid`, `string`, `text`, `number`, `integer`, `decimal`, `boolean`, `date`, or `datetime`; `enum`, with its values listed in the Description (`Full-time, Part-time, Contractor`) or as `enum(A, B)`; when the values are codes, each with what people call it, `enum(Adpt = Adopted, Ref = Referred)` (the code is kept and sent, the name shown); another entity's name, for a reference (also written `Client ref`); or `target`, what a contributed concept is about: a record, a design element or a passage ([Feature](../../shared/feature.md#a-feature-that-contributes-concepts)). `id` (or the first `uuid` attribute) is the key.
- **Relationships**: a table, one row per related entity:

  ```markdown
  | Related | Role | Cardinality | Kind | Cascade | Description |
  |---|---|---|---|---|---|
  | [Customer](../../customer/customer.md) | belongs to | 1 | reference | delete: restrict | The customer who owns the equipment. |
  | [Availability](../availability.md) | has availability | 0..* | composition | delete: cascade | When the resource can be booked. |
  ```

  - **Related** links the related entity's spec.
  - **Role** is the business meaning, read from this entity to the related one ("belongs to", "assigned to"); diagrams label the line with it.
  - **Cardinality** is how many related records one of these has: `1`, `0..1`, `0..*`, or `1..*`. A `1` or `0..1` becomes a reference on this entity (required for `1`); a `0..*` or `1..*` needs nothing here, since the related entity's reference implies it.
  - **Kind** is `association`, `composition`, or `reference`. A composition's related records belong to this one and have no life of their own; a reference or association's have their own lifecycle.
  - **Cascade** is what an `update` or `delete` of this record does to the related records: `cascade`, `restrict`, `detach`, or `none` (`delete: cascade; update: none`). It is business behavior the built application implements; the runtime does not apply it.

  Older specs list relationships as bullets (a link, then "the one …" or "zero or more …"); the runtime still reads them, guessing the cardinality from the words.
- **Operations**: `- **Create** — …`, one line each, saying what it requires (the state or condition) and what it does. Read gives listing and viewing; an operation described as not permitted is left out. Its inputs and how it is carried out are design, in the entity's [Entity Design](../../design/model/entity-design.md).
- **States**: `- **Active** — …`, the first being the initial state, held by the `enum` attribute whose values are the states.
- **Transitions**: `- Active → Inactive: Deactivate`, from one or several states (`Draft, Submitted → Cancelled: Cancel`); the named operation performs it.

**Rules** holds the [Business Rules](../behavior/business-rule.md) about this entity (and, in an entity with parts, those across its parts), one entry each: `- **Team membership** — …`, its name in bold (which gives its id), then when it applies and what happens when it does not hold. A rule that spans entities that are not one's parts has its own file, linked here. Who may run an operation (the Authorization) and what an input must be (the attributes) are not rules. Rules stay prose; the runtime does not execute them.

## Relationships

- Use cases invoke its operations.
- Business rules govern its operations, states, and transitions.
- Roles may run its operations as the [Authorization](../../design/model/authorization.md) says, derived from the use cases that invoke them.
- Its realization is in its capability's [Capability Design](../../design/model/capability-design.md): the catalog terms it and its operations apply, and its storage names where they differ from the convention (the [Data Model](../../design/model/data-model.md)).

Applications from before keep an `## Authorization` table, `## Design Semantics`, and `## Storage View` in the entity's own file; the runtime and `mde verify` still read them there until they move.
